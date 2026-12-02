import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  API_UNREACHABLE_MESSAGE,
  AUTH_SESSION_STORAGE_KEY,
  AuthSession,
  describeAuthError,
  loadAuthSession,
  readAuthResponse,
  revalidateSession,
  saveAuthSession,
} from "../../../../src/frontend/services/authSession";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const session: AuthSession = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  user: { id: "u1", email: "a@example.invalid", full_name: "A" },
};

describe("readAuthResponse", () => {
  it("maps a backend auth payload to a session", async () => {
    const s = await readAuthResponse(
      json(200, { access_token: "t", refresh_token: "r", token_type: "bearer", user: session.user })
    );
    expect(s).toEqual({ accessToken: "t", refreshToken: "r", user: session.user });
  });

  it("reports an unreachable API instead of a JSON parse error when the proxy returns an empty 500", async () => {
    // This is what the Vite dev proxy answers when nothing listens on the backend port
    await expect(readAuthResponse(new Response("", { status: 500 }))).rejects.toThrow(API_UNREACHABLE_MESSAGE);
  });

  it("shows the backend detail string", async () => {
    await expect(readAuthResponse(json(401, { detail: "Invalid email or password." }))).rejects.toThrow(
      "Invalid email or password."
    );
  });

  it("shows the first FastAPI validation message on 422", async () => {
    await expect(
      readAuthResponse(json(422, { detail: [{ msg: "Value error, Invalid email format", loc: ["body", "email"] }] }))
    ).rejects.toThrow("Invalid email format");
  });
});

describe("describeAuthError", () => {
  it("treats fetch network failures as an unreachable API", () => {
    expect(describeAuthError(new TypeError("Failed to fetch"))).toBe(API_UNREACHABLE_MESSAGE);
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
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ...session.user, is_guest: false }));
    const next = await revalidateSession(session, fetchMock);
    expect(next?.accessToken).toBe("access-1");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/me");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer access-1");
  });

  it("refreshes an expired access token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, { id: "guest-demo", is_guest: true }))
      .mockResolvedValueOnce(json(200, { access_token: "access-2", refresh_token: "refresh-2" }));
    const next = await revalidateSession(session, fetchMock);
    expect(next).toEqual({ ...session, accessToken: "access-2", refreshToken: "refresh-2" });
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/refresh");
  });

  it("signs out when the refresh token is rejected", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, { id: "guest-demo", is_guest: true }))
      .mockResolvedValueOnce(json(401, { detail: "Invalid or expired refresh token." }));
    expect(await revalidateSession(session, fetchMock)).toBeNull();
  });

  it("stays signed in when the API is unreachable", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await revalidateSession(session, fetchMock)).toBe(session);
  });
});
