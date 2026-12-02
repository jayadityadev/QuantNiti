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
