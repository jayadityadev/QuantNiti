import { describe, it, expect, beforeEach } from "vitest";
import { apiError, callsTo, jsonResponse, mockApi, mockApiOffline } from "../../support/mockApi";
import { describeAuthError, requestAuth, revalidateSession } from "../../../../src/frontend/services/authSession";
import { UNREACHABLE_MESSAGE } from "../../../../src/frontend/api/client";
import {
  AUTH_SESSION_STORAGE_KEY,
  AuthSession,
  loadAuthSession,
  saveAuthSession,
} from "../../../../src/frontend/api/session";

const session: AuthSession = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  user: { id: "u1", email: "a@example.invalid", full_name: "A" },
};

const credentials = { email: "a@example.invalid", password: "secret123" };

describe("requestAuth", () => {
  it("maps a backend auth payload to a session", async () => {
    mockApi({
      "POST /api/auth/login": { access_token: "t", refresh_token: "r", token_type: "bearer", user: session.user },
    });
    expect(await requestAuth("login", credentials)).toEqual({
      session: { accessToken: "t", refreshToken: "r", user: session.user },
      persona: null,
    });
  });

  it("carries the persona the account has saved, and only a known one", async () => {
    mockApi({
      "POST /api/auth/login": {
        access_token: "t",
        refresh_token: "r",
        token_type: "bearer",
        user: { ...session.user, risk_persona: "ESG-Conscious" },
      },
    });
    expect((await requestAuth("login", credentials)).persona).toBe("ESG-Conscious");
    mockApi({
      "POST /api/auth/login": {
        access_token: "t",
        refresh_token: "r",
        token_type: "bearer",
        user: { ...session.user, risk_persona: "Reckless" },
      },
    });
    expect((await requestAuth("login", credentials)).persona).toBeNull();
  });

  it("posts the full name on sign up", async () => {
    const fetchMock = mockApi({
      "POST /api/auth/register": { access_token: "t", refresh_token: "r", token_type: "bearer", user: session.user },
    });
    await requestAuth("signup", { ...credentials, fullName: "  A  " });
    expect(callsTo(fetchMock, "POST /api/auth/register")[0].body).toEqual({ ...credentials, full_name: "A" });
  });

  it("reports an unreachable API instead of a JSON parse error when the proxy returns an empty 500", async () => {
    // This is what the Vite dev proxy answers when nothing listens on the backend port
    mockApi({ "POST /api/auth/login": new Response("", { status: 500 }) });
    await expect(requestAuth("login", credentials)).rejects.toThrow(UNREACHABLE_MESSAGE);
  });

  it("shows the backend detail string", async () => {
    mockApi({ "POST /api/auth/login": apiError(401, "Invalid email or password.") });
    await expect(requestAuth("login", credentials)).rejects.toThrow("Invalid email or password.");
  });

  it("shows the first FastAPI validation message on 422", async () => {
    mockApi({
      "POST /api/auth/login": jsonResponse(
        { detail: [{ msg: "Value error, Invalid email format", loc: ["body", "email"] }] },
        422
      ),
    });
    await expect(requestAuth("login", credentials)).rejects.toThrow("Invalid email format");
  });

  it("rejects an incomplete success response", async () => {
    mockApi({ "POST /api/auth/login": { token_type: "bearer" } });
    await expect(requestAuth("login", credentials)).rejects.toThrow(/incomplete response/);
  });
});

describe("describeAuthError", () => {
  it("treats a failed fetch as an unreachable API", async () => {
    mockApiOffline();
    const err = await requestAuth("login", credentials).catch((e) => e);
    expect(describeAuthError(err)).toBe(UNREACHABLE_MESSAGE);
  });
});

describe("session storage", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips and clears", () => {
    saveAuthSession(session);
    expect(loadAuthSession()).toEqual(session);
    saveAuthSession(null);
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("ignores corrupt storage", () => {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, "{not json");
    expect(loadAuthSession()).toBeNull();
  });
});

describe("revalidateSession", () => {
  it("keeps a valid session and sends the bearer token", async () => {
    const fetchMock = mockApi({ "GET /api/auth/me": { ...session.user, is_guest: false, risk_persona: "Conservative" } });
    const next = await revalidateSession(session);
    expect(next.session?.accessToken).toBe("access-1");
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer access-1");
  });

  it("refreshes an expired access token and reads the account's persona with the new one", async () => {
    let asked = 0;
    mockApi({
      "GET /api/auth/me": () =>
        ++asked === 1 ? { id: "guest-demo", is_guest: true } : { ...session.user, is_guest: false, risk_persona: "Balanced" },
      "POST /api/auth/refresh": { access_token: "access-2", refresh_token: "refresh-2" },
    });
    saveAuthSession(session);
    const next = await revalidateSession(session);
    expect(next.session).toEqual({ ...session, accessToken: "access-2", refreshToken: "refresh-2" });
    expect(loadAuthSession()).toEqual(next.session);
    expect(next.persona).toBe("Balanced");
  });

  it("signs out when the refresh token is rejected", async () => {
    mockApi({
      "GET /api/auth/me": { id: "guest-demo", is_guest: true },
      "POST /api/auth/refresh": apiError(401, "Invalid or expired refresh token."),
    });
    saveAuthSession(session);
    expect((await revalidateSession(session)).session).toBeNull();
  });

  it("keeps tokens another request rotated while /auth/me was answering, not the spent pair it started with", async () => {
    saveAuthSession(session);
    mockApi({
      "GET /api/auth/me": () => {
        // Meanwhile a page's request refreshed: refresh-1 is spent and refresh-2 is the live one
        saveAuthSession({ ...session, accessToken: "access-2", refreshToken: "refresh-2" });
        return { ...session.user, is_guest: false, risk_persona: "Balanced" };
      },
    });
    const next = await revalidateSession(session);
    expect(next.session).toMatchObject({ accessToken: "access-2", refreshToken: "refresh-2" });
  });

  it("stays signed in when the API is unreachable", async () => {
    mockApiOffline();
    saveAuthSession(session);
    expect((await revalidateSession(session)).session).toEqual(session);
  });
});
