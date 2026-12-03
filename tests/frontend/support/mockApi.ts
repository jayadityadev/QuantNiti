import { vi } from "vitest";

/** A route reply: a JSON body, a ready Response, a function of the request, or OFFLINE (the request never gets an answer). */
export const OFFLINE = Symbol("offline");

export interface MockRequest {
  url: URL;
  method: string;
  body: any;
}

export type Reply = unknown | Response | typeof OFFLINE | ((request: MockRequest) => unknown);

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** An API error the way FastAPI sends it. */
export const apiError = (status: number, detail: string) => jsonResponse({ detail }, status);

const abortError = () => new DOMException("The operation was aborted.", "AbortError");

/** Rejects with an AbortError as soon as the request's signal fires, like a real fetch. */
function abortable<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise<T>((resolve, reject) => {
    signal.addEventListener("abort", () => reject(abortError()), { once: true });
    promise.then(resolve, reject);
  });
}

async function answer(routes: Record<string, Reply>, input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(input.toString(), "http://localhost");
  const method = (init?.method ?? "GET").toUpperCase();
  const reply = routes[`${method} ${url.pathname}`];
  if (reply === undefined) return apiError(404, `Not mocked: ${method} ${url.pathname}`);
  if (reply === OFFLINE) throw new TypeError("Failed to fetch");
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
  const value = typeof reply === "function" ? await (reply as (r: MockRequest) => unknown)({ url, method, body }) : reply;
  return value instanceof Response ? value : jsonResponse(value);
}

/**
 * Replaces fetch with a router keyed by "METHOD /api/path" (query string ignored).
 * Requests nobody mocked answer 404, so a screen that calls an unexpected endpoint shows an error instead of passing by accident.
 */
export function mockApi(routes: Record<string, Reply>) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    abortable(answer(routes, input, init), init?.signal)
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Every request fails the way it does when the backend is down. */
export function mockApiOffline() {
  const fetchMock = vi.fn(async () => {
    throw new TypeError("Failed to fetch");
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** The calls that hit a route, with their parsed JSON bodies. */
export function callsTo(fetchMock: ReturnType<typeof vi.fn>, route: string): MockRequest[] {
  return (fetchMock.mock.calls as Array<[RequestInfo | URL, RequestInit | undefined]>)
    .map(([input, init]) => {
      const url = new URL(input.toString(), "http://localhost");
      const method = (init?.method ?? "GET").toUpperCase();
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      return { url, method, body };
    })
    .filter((call) => `${call.method} ${call.url.pathname}` === route);
}
