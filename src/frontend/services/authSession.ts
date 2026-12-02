import { apiUrl } from "../config";

/**
 * Signed-in session: JWT pair from /api/auth/login or /api/auth/register plus the user.
 * Kept in localStorage so a reload does not sign the user out.
 */
export interface AuthUser {
  id: string;
  email: string;
  full_name?: string | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  user: AuthUser;
}

export const AUTH_SESSION_STORAGE_KEY = "quantniti_auth_session";

export const API_UNREACHABLE_MESSAGE =
  "Can't reach the QuantNiti server. Make sure the backend is running, then try again.";

export function loadAuthSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.accessToken === "string" && typeof parsed?.user?.email === "string") {
      return parsed as AuthSession;
    }
  } catch {
    // Corrupt or unavailable storage: treat as signed out
  }
  return null;
}

export function saveAuthSession(session: AuthSession | null): void {
  try {
    if (session) {
      window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable (private mode): the session lives in memory only
  }
}

async function readJson(response: Response): Promise<any | null> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Turns a login/register response into a session, or throws an Error whose message
 * can be shown to the user as-is.
 */
export async function readAuthResponse(response: Response): Promise<AuthSession> {
  const data = await readJson(response);

  if (data === null) {
    // No JSON at all: the dev proxy or a gateway answered because the API is down.
    throw new Error(
      response.status >= 500 ? API_UNREACHABLE_MESSAGE : `Unexpected server response (HTTP ${response.status}).`
    );
  }

  if (!response.ok) {
    const detail = data.detail;
    if (typeof detail === "string" && detail) throw new Error(detail);
    if (Array.isArray(detail) && typeof detail[0]?.msg === "string") {
      // FastAPI validation error (422)
      throw new Error(detail[0].msg.replace(/^Value error, /, ""));
    }
    throw new Error(`Sign-in failed (HTTP ${response.status}).`);
  }

  if (typeof data.access_token !== "string" || !data.user) {
    throw new Error("Sign-in failed: the server sent an incomplete response.");
  }

  return {
    accessToken: data.access_token,
    refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : null,
    user: data.user as AuthUser,
  };
}

export type AuthMode = "login" | "signup";

export interface AuthCredentials {
  email: string;
  password: string;
  fullName?: string;
}

/** Calls the login or register endpoint. Rejects with an Error whose message can be shown as-is. */
export async function requestAuth(mode: AuthMode, credentials: AuthCredentials): Promise<AuthSession> {
  const { email, password, fullName } = credentials;
  const isLogin = mode === "login";
  const response = await fetch(apiUrl(isLogin ? "/api/auth/login" : "/api/auth/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(isLogin ? { email, password } : { email, password, full_name: fullName?.trim() || undefined }),
  });
  return readAuthResponse(response);
}

/** Message for an error thrown by fetch itself or by readAuthResponse. */
export function describeAuthError(err: unknown): string {
  // fetch rejects with TypeError when the server cannot be reached at all
  if (err instanceof TypeError) return API_UNREACHABLE_MESSAGE;
  if (err instanceof Error && err.message) return err.message;
  return "An unexpected error occurred. Please try again.";
}

/**
 * Checks a stored session against the server on app start.
 * Returns the session to keep (possibly with refreshed tokens), null to sign out,
 * or the input unchanged when the server cannot be reached (stay signed in offline).
 */
export async function revalidateSession(
  session: AuthSession,
  fetchImpl: typeof fetch = fetch
): Promise<AuthSession | null> {
  try {
    const me = await fetchImpl(apiUrl("/api/auth/me"), {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
    if (!me.ok) return session;
    const meData = await readJson(me);
    if (meData && meData.is_guest === false) {
      return { ...session, user: { id: meData.id, email: meData.email, full_name: meData.full_name } };
    }
    if (!meData) return session;

    // /auth/me fell back to guest: the access token is expired or invalid
    if (!session.refreshToken) return null;
    const refreshed = await fetchImpl(apiUrl("/api/auth/refresh"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    if (refreshed.status === 401) return null;
    const tokens = refreshed.ok ? await readJson(refreshed) : null;
    if (!tokens || typeof tokens.access_token !== "string") return session;
    return {
      ...session,
      accessToken: tokens.access_token,
      refreshToken: typeof tokens.refresh_token === "string" ? tokens.refresh_token : session.refreshToken,
    };
  } catch {
    return session;
  }
}
