import { describe, it, expect, beforeEach, vi } from "vitest";
import { ApiError } from "../../../../src/frontend/api/client";
import { getPortfolios, markAllAlertsRead } from "../../../../src/frontend/api/endpoints";
import { loadAuthSession } from "../../../../src/frontend/api/session";
import { SESSION_ENDED_NOTICE, useAppStore } from "../../../../src/frontend/store/useAppStore";
import { jsonResponse, apiError } from "../../support/mockApi";
import { USER_B, signInAs, signedOutGuest } from "../../support/auth";

/**
 * A server that accepts only the access tokens in `valid`, hands out "access-N"/"refresh-N" on refresh and
 * accepts each refresh token once, like the real one. Records every call with the bearer token it carried.
 */
function fakeServer(options: { valid: string[]; refreshFails?: boolean; refreshOffline?: boolean }) {
  const valid = new Set(options.valid);
  const usedRefresh = new Set<string>();
  let rotations = 0;
  const calls: Array<{ path: string; token: string | null }> = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(input.toString(), "http://localhost").pathname;
    const header = (init?.headers as Record<string, string> | undefined)?.Authorization ?? null;
    const token = header ? header.replace("Bearer ", "") : null;
    calls.push({ path, token });
    if (path === "/api/auth/refresh") {
      if (options.refreshOffline) throw new TypeError("Failed to fetch");
      const sent = JSON.parse(String(init?.body)).refresh_token as string;
      if (options.refreshFails || usedRefresh.has(sent)) return apiError(401, "Invalid or expired refresh token.");
      usedRefresh.add(sent);
      rotations += 1;
      valid.add(`access-${rotations + 1}`);
      return jsonResponse({ access_token: `access-${rotations + 1}`, refresh_token: `refresh-${rotations + 1}`, token_type: "bearer" });
    }
    if (!token || !valid.has(token)) return apiError(401, "Not authenticated");
    return jsonResponse(path.endsWith("/portfolios") ? [] : { status: "ok", updated: 0 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, refreshCalls: () => calls.filter((c) => c.path === "/api/auth/refresh").length };
}

describe("an expired access token", () => {
  beforeEach(() => {
    signedOutGuest();
    signInAs();
  });

  it("is refreshed once, the request retried once, and the rotated tokens stored", async () => {
    const server = fakeServer({ valid: [] });
    await expect(getPortfolios()).resolves.toEqual([]);

    expect(server.refreshCalls()).toBe(1);
    const portfolioCalls = server.calls.filter((c) => c.path === "/api/portfolios");
    expect(portfolioCalls.map((c) => c.token)).toEqual(["access-1", "access-2"]);
    expect(loadAuthSession()).toMatchObject({ accessToken: "access-2", refreshToken: "refresh-2" });
    expect(useAppStore.getState().token).toBe("access-2");
    expect(useAppStore.getState().refreshToken).toBe("refresh-2");
    expect(useAppStore.getState().isAuthenticated).toBe(true);
  });

  it("is refreshed once for requests that fail together: they share one refresh and each is retried", async () => {
    const server = fakeServer({ valid: [] });
    const results = await Promise.all([getPortfolios(), getPortfolios(), markAllAlertsRead(), getPortfolios()]);

    expect(results).toHaveLength(4);
    expect(server.refreshCalls()).toBe(1);
    const retried = server.calls.filter((c) => c.token === "access-2");
    expect(retried).toHaveLength(4);
    expect(useAppStore.getState().isAuthenticated).toBe(true);
  });

  it("a request refused late, after another already rotated the tokens, retries with the new token without refreshing again", async () => {
    const gates: Array<() => void> = [];
    const calls: Array<{ path: string; token: string | null }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = new URL(input.toString(), "http://localhost").pathname;
        const header = (init?.headers as Record<string, string> | undefined)?.Authorization ?? null;
        const token = header ? header.replace("Bearer ", "") : null;
        calls.push({ path, token });
        if (path === "/api/auth/refresh") {
          return jsonResponse({ access_token: "access-2", refresh_token: "refresh-2", token_type: "bearer" });
        }
        if (token === "access-2") return jsonResponse([]);
        // The old token is refused, but each answer only arrives when the test lets it
        await new Promise<void>((resolve) => gates.push(resolve));
        return apiError(401, "Not authenticated");
      })
    );
    const first = getPortfolios();
    const second = getPortfolios();
    await vi.waitFor(() => expect(gates).toHaveLength(2));

    gates[1](); // the second answer arrives first and triggers the refresh
    await second;
    gates[0](); // the first, slower one is refused afterwards
    await first;

    expect(calls.filter((c) => c.path === "/api/auth/refresh")).toHaveLength(1);
    expect(calls.filter((c) => c.token === "access-2")).toHaveLength(2);
  });

  it("signs out cleanly when the refresh token is refused, with a notice, and does not loop", async () => {
    const server = fakeServer({ valid: [], refreshFails: true });
    const error = await getPortfolios().catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(server.refreshCalls()).toBe(1);
    expect(server.calls.filter((c) => c.path === "/api/portfolios")).toHaveLength(1);
    expect(useAppStore.getState().isAuthenticated).toBe(false);
    expect(useAppStore.getState().authNotice).toBe(SESSION_ENDED_NOTICE);
    expect(loadAuthSession()).toBeNull();
  });

  it("signs out when the retry with the fresh token is refused too, and refreshes only once", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const path = new URL(input.toString(), "http://localhost").pathname;
        calls.push(path);
        if (path === "/api/auth/refresh") return jsonResponse({ access_token: "access-2", refresh_token: "refresh-2", token_type: "bearer" });
        return apiError(401, "Not authenticated");
      })
    );
    const error = await getPortfolios().catch((e) => e);
    expect(error.status).toBe(401);
    expect(calls).toEqual(["/api/portfolios", "/api/auth/refresh", "/api/portfolios"]);
    expect(useAppStore.getState().isAuthenticated).toBe(false);
    expect(useAppStore.getState().authNotice).toBe(SESSION_ENDED_NOTICE);
  });

  it("keeps the session when the refresh cannot be attempted because the server is unreachable", async () => {
    fakeServer({ valid: [], refreshOffline: true });
    const error = await getPortfolios().catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe("unreachable");
    expect(useAppStore.getState().isAuthenticated).toBe(true);
    expect(loadAuthSession()?.refreshToken).toBe("refresh-1");
  });

  it("with no refresh token stored, signs out without calling refresh", async () => {
    signInAs(undefined, { accessToken: "access-1", refreshToken: null as unknown as string });
    const server = fakeServer({ valid: [] });
    await getPortfolios().catch(() => undefined);
    expect(server.refreshCalls()).toBe(0);
    expect(useAppStore.getState().isAuthenticated).toBe(false);
  });
});

describe("a guest", () => {
  it("sends no token and a 401 never triggers a refresh or a sign-out notice", async () => {
    signedOutGuest();
    const server = fakeServer({ valid: [] });
    const error = await getPortfolios().catch((e) => e);
    expect(error.status).toBe(401);
    expect(server.refreshCalls()).toBe(0);
    expect(server.calls[0].token).toBeNull();
    expect(useAppStore.getState().authNotice).toBeNull();
  });
});

describe("a request whose user is no longer the one signed in", () => {
  beforeEach(() => {
    signedOutGuest();
    signInAs();
  });

  /** fetch that holds each answer until the test releases it; records path and bearer token. */
  function gatedServer() {
    const calls: Array<{ path: string; token: string | null }> = [];
    const pending: Array<{ path: string; release: (response: Response) => void }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const path = new URL(input.toString(), "http://localhost").pathname;
        const header = (init?.headers as Record<string, string> | undefined)?.Authorization ?? null;
        calls.push({ path, token: header ? header.replace("Bearer ", "") : null });
        return new Promise<Response>((resolve) => pending.push({ path, release: resolve }));
      })
    );
    return { calls, pending };
  }

  it("is not retried with the next user's token and does not sign that user out", async () => {
    const server = gatedServer();
    const request = markAllAlertsRead().catch((e) => e);
    await vi.waitFor(() => expect(server.pending).toHaveLength(1));

    useAppStore.getState().logout();
    useAppStore.getState().signIn({ accessToken: "b-access", refreshToken: "b-refresh", user: USER_B }, "Balanced");
    server.pending[0].release(await apiError(401, "Not authenticated"));

    const error = await request;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(server.calls.map((c) => c.token)).toEqual(["access-1"]);
    expect(useAppStore.getState().user?.id).toBe(USER_B.id);
    expect(loadAuthSession()?.accessToken).toBe("b-access");
  });

  it("a refresh that answers after sign-out does not bring the session back", async () => {
    const server = gatedServer();
    const request = getPortfolios().catch((e) => e);
    await vi.waitFor(() => expect(server.pending).toHaveLength(1));
    server.pending[0].release(await apiError(401, "Not authenticated"));
    await vi.waitFor(() => expect(server.pending).toHaveLength(2));
    expect(server.pending[1].path).toBe("/api/auth/refresh");

    useAppStore.getState().logout();
    server.pending[1].release(
      await jsonResponse({ access_token: "access-2", refresh_token: "refresh-2", token_type: "bearer" })
    );

    expect((await request).status).toBe(401);
    expect(loadAuthSession()).toBeNull();
    expect(useAppStore.getState().isAuthenticated).toBe(false);
    expect(useAppStore.getState().token).toBeNull();
  });

  it("a refresh that answers after another user signed in leaves that user's session alone", async () => {
    const server = gatedServer();
    const request = getPortfolios().catch((e) => e);
    await vi.waitFor(() => expect(server.pending).toHaveLength(1));
    server.pending[0].release(await apiError(401, "Not authenticated"));
    await vi.waitFor(() => expect(server.pending).toHaveLength(2));

    useAppStore.getState().logout();
    useAppStore.getState().signIn({ accessToken: "b-access", refreshToken: "b-refresh", user: USER_B }, null);
    server.pending[1].release(await apiError(401, "Invalid or expired refresh token."));

    expect((await request).status).toBe(401);
    expect(loadAuthSession()).toMatchObject({ accessToken: "b-access", refreshToken: "b-refresh", user: USER_B });
    expect(useAppStore.getState().isAuthenticated).toBe(true);
    expect(useAppStore.getState().authNotice).toBeNull();
  });
});
