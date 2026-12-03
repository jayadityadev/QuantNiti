import { apiUrl } from "../config";
import { loadAuthSession, saveAuthSession } from "./session";
import type { AuthSession } from "./session";

/** The one API prefix. The backend also mounts /api/v1 on the same handlers; the app never uses it. */
export const API_PREFIX = "/api";

export const UNREACHABLE_MESSAGE =
  "Can't reach the QuantNiti server. Make sure the backend is running, then try again.";

/**
 * unreachable: the request never got an answer from the API (network down, server down, gateway error)
 * http:        the API answered with an error; `message` is safe to show
 * aborted:     the caller cancelled the request
 */
export type ApiErrorKind = "unreachable" | "http" | "aborted";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof ApiError && error.kind === "aborted";
}

/** Full URL of an API path such as "/regime/current". */
export function apiPath(path: string): string {
  return apiUrl(`${API_PREFIX}${path.startsWith("/") ? path : `/${path}`}`);
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** JSON-serialised request body */
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
  /**
   * Overrides the stored session's access token (used while validating a stored session).
   * A request that sets it, even to null, never refreshes or retries on a 401.
   */
  token?: string | null;
}

/** How the app reacts to the session changing underneath a request. The store registers these; see useAppStore. */
export interface SessionHooks {
  /** Tokens were rotated by a refresh: keep them in memory too */
  onRefreshed: (session: AuthSession) => void;
  /** The server no longer accepts this session: sign out */
  onExpired: () => void;
}

let sessionHooks: SessionHooks | null = null;
export function setSessionHooks(hooks: SessionHooks | null): void {
  sessionHooks = hooks;
}

export const SESSION_EXPIRED_MESSAGE = "Your session ended. Please sign in again.";

function expireSession(): ApiError {
  if (sessionHooks) sessionHooks.onExpired();
  else saveAuthSession(null);
  return new ApiError("http", SESSION_EXPIRED_MESSAGE, 401);
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = apiPath(path);
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

/** FastAPI errors carry `detail` as a string, or as a list of validation errors. */
function messageFromBody(body: unknown, status: number): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string") {
    return detail[0].msg.replace(/^Value error, /, "");
  }
  return `Request failed (HTTP ${status}).`;
}

function wasAborted(error: unknown, signal?: AbortSignal): boolean {
  return !!signal?.aborted || (error instanceof Error && error.name === "AbortError");
}

/** One HTTP exchange with an explicit access token (or none). */
async function send<T>(path: string, options: RequestOptions, accessToken: string | null | undefined): Promise<T> {
  const { method = "GET", body, query, signal } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let text: string;
  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
    text = await response.text();
  } catch (error) {
    if (wasAborted(error, signal)) throw new ApiError("aborted", "Request cancelled.");
    // fetch rejects with TypeError when the server cannot be reached at all
    throw new ApiError("unreachable", UNREACHABLE_MESSAGE);
  }

  let json: unknown;
  let isJson = false;
  if (text.trim()) {
    try {
      json = JSON.parse(text);
      isJson = true;
    } catch {
      // not JSON: handled below
    }
  }

  // A gateway or dev proxy answering for a dead backend (no JSON body), or the service worker's offline reply
  const gatewayDown =
    !isJson && response.status >= 500 && (!text.trim() || [502, 503, 504].includes(response.status));
  const offlineReply = isJson && (json as { offline?: unknown } | null)?.offline === true;
  if (gatewayDown || offlineReply) throw new ApiError("unreachable", UNREACHABLE_MESSAGE, response.status);

  if (!response.ok) throw new ApiError("http", messageFromBody(isJson ? json : null, response.status), response.status);
  if (!isJson) {
    if (!text.trim()) return undefined as T;
    throw new ApiError("http", `Unexpected server response (HTTP ${response.status}).`, response.status);
  }
  return json as T;
}

/** The one refresh in flight: callers that hit a 401 together wait on it instead of each spending the single-use refresh token. */
let refreshInFlight: Promise<string> | null = null;

/** A fresh access token for a request that was refused with `rejectedToken`. Refreshes at most once per rotation. */
export function renewAccessToken(rejectedToken: string): Promise<string> {
  const current = loadAuthSession();
  if (!current) return Promise.reject(new ApiError("http", SESSION_EXPIRED_MESSAGE, 401));
  // Another request already rotated the tokens while this one was in flight
  if (current.accessToken !== rejectedToken) return Promise.resolve(current.accessToken);
  if (!refreshInFlight) {
    refreshInFlight = refreshSession(current).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function refreshSession(current: AuthSession): Promise<string> {
  if (!current.refreshToken) throw expireSession();
  let tokens: { access_token: string; refresh_token?: string };
  try {
    tokens = await send("/auth/refresh", { method: "POST", body: { refresh_token: current.refreshToken } }, null);
  } catch (error) {
    // Only the server saying the refresh token is dead ends the session; being offline does not
    if (error instanceof ApiError && error.status === 401) throw expireSession();
    throw error;
  }
  const next: AuthSession = {
    ...current,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? current.refreshToken,
  };
  saveAuthSession(next);
  sessionHooks?.onRefreshed(next);
  return next.accessToken;
}

/**
 * Calls the backend and returns the parsed JSON body, or throws an ApiError.
 * Sends the stored session's access token when there is one. If the server answers 401 to that token, the
 * session is refreshed once (shared by every request that fails at the same time) and the request is retried
 * once; if that does not work the user is signed out.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const usesStoredSession = options.token === undefined;
  const accessToken = usesStoredSession ? loadAuthSession()?.accessToken : options.token;
  try {
    return await send<T>(path, options, accessToken);
  } catch (error) {
    if (!usesStoredSession || !accessToken || !(error instanceof ApiError) || error.status !== 401) throw error;
    const renewed = await renewAccessToken(accessToken);
    try {
      return await send<T>(path, options, renewed);
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 401) throw expireSession();
      throw retryError;
    }
  }
}
