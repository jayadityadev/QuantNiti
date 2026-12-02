import { describe, it, expect, beforeEach } from "vitest";
import { ApiError, UNREACHABLE_MESSAGE, apiPath, apiRequest } from "../../../../src/frontend/api/client";
import { getExploreStocks } from "../../../../src/frontend/api/endpoints";
import { AUTH_SESSION_STORAGE_KEY } from "../../../../src/frontend/api/session";
import { apiError, callsTo, jsonResponse, mockApi, mockApiOffline } from "../../support/mockApi";

describe("apiRequest", () => {
  beforeEach(() => localStorage.clear());

  it("uses the single /api prefix and returns the parsed body", async () => {
    const fetchMock = mockApi({ "GET /api/explore/stocks": [{ symbol: "TCS" }] });
    expect(await getExploreStocks()).toEqual([{ symbol: "TCS" }]);
    expect(String(fetchMock.mock.calls[0][0])).toBe("/api/explore/stocks");
    expect(apiPath("market/quote/^NSEI")).toBe("/api/market/quote/^NSEI");
  });

  it("sends the stored session's token as a bearer header, and none for a guest", async () => {
    const fetchMock = mockApi({ "GET /api/ping": { ok: true } });
    await apiRequest("/ping");
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).not.toHaveProperty("Authorization");

    localStorage.setItem(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({ accessToken: "tok-1", refreshToken: null, user: { id: "u", email: "a@b.co" } })
    );
    await apiRequest("/ping");
    expect((fetchMock.mock.calls[1][1] as RequestInit).headers).toMatchObject({ Authorization: "Bearer tok-1" });
  });

  it("serialises a JSON body and query parameters", async () => {
    const fetchMock = mockApi({ "POST /api/things": { ok: true } });
    await apiRequest("/things", { method: "POST", body: { a: 1 }, query: { symbol: "A B", skip: undefined } });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/things?symbol=A+B");
    expect(callsTo(fetchMock, "POST /api/things")[0].body).toEqual({ a: 1 });
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("reports an unreachable server when fetch cannot connect", async () => {
    mockApiOffline();
    const error = await apiRequest("/ping").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: "unreachable", message: UNREACHABLE_MESSAGE });
  });

  it("reports an unreachable server for an empty 500 from a dev proxy and for the service worker's offline reply", async () => {
    mockApi({ "GET /api/a": new Response("", { status: 500 }), "GET /api/b": jsonResponse({ offline: true }, 503) });
    expect(await apiRequest("/a").catch((e) => e)).toMatchObject({ kind: "unreachable" });
    expect(await apiRequest("/b").catch((e) => e)).toMatchObject({ kind: "unreachable" });
  });

  it("turns an API error into an http error with a readable message", async () => {
    mockApi({
      "GET /api/a": apiError(404, "Stock 'XYZ' not found."),
      "GET /api/b": jsonResponse({ detail: [{ msg: "Value error, Invalid horizon", loc: [] }] }, 422),
      "GET /api/c": new Response("Internal Server Error", { status: 500 }),
    });
    expect(await apiRequest("/a").catch((e) => e)).toMatchObject({
      kind: "http",
      status: 404,
      message: "Stock 'XYZ' not found.",
    });
    expect(await apiRequest("/b").catch((e) => e)).toMatchObject({ kind: "http", status: 422, message: "Invalid horizon" });
    expect(await apiRequest("/c").catch((e) => e)).toMatchObject({ kind: "http", status: 500 });
  });

  it("reports an aborted request as aborted, not as an error to show", async () => {
    mockApi({ "GET /api/slow": () => new Promise(() => {}) });
    const controller = new AbortController();
    controller.abort();
    expect(await apiRequest("/slow", { signal: controller.signal }).catch((e) => e)).toMatchObject({ kind: "aborted" });
  });
});
