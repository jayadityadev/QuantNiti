import { apiUrl } from "../config";
import { loadAuthSession } from "./session";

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
  method?: "GET" | "POST" | "PUT" | "DELETE";
  /** JSON-serialised request body */
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
  /** Overrides the stored session's access token (used while validating a stored session) */
  token?: string | null;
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

/**
 * Calls the backend and returns the parsed JSON body, or throws an ApiError.
 * Sends the stored session's access token when there is one.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal, token } = options;
  const accessToken = token === undefined ? loadAuthSession()?.accessToken : token;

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
