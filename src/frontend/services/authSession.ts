import { ApiError } from "../api/client";
import { getMe, login, refreshTokens, register } from "../api/endpoints";
import type { AuthResponse } from "../api/types";
import type { AuthSession } from "../api/session";

export type AuthMode = "login" | "signup";

export interface AuthCredentials {
  email: string;
  password: string;
  fullName?: string;
}

/** Turns a login/register response into a session, or throws an Error whose message can be shown as-is. */
function toSession(data: AuthResponse): AuthSession {
  if (typeof data?.access_token !== "string" || !data.user) {
    throw new Error("Sign-in failed: the server sent an incomplete response.");
  }
  return {
    accessToken: data.access_token,
    refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : null,
    user: data.user,
  };
}

/** Calls the login or register endpoint. Rejects with an Error whose message can be shown as-is. */
export async function requestAuth(mode: AuthMode, credentials: AuthCredentials): Promise<AuthSession> {
  const { email, password, fullName } = credentials;
  const data =
    mode === "login"
      ? await login({ email, password })
      : await register({ email, password, full_name: fullName?.trim() || undefined });
  return toSession(data);
}

/** Message for an error thrown by requestAuth. */
export function describeAuthError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return "An unexpected error occurred. Please try again.";
}

/**
 * Checks a stored session against the server on app start.
 * Returns the session to keep (possibly with refreshed tokens), null to sign out,
 * or the input unchanged when the server cannot be reached (stay signed in offline).
 */
export async function revalidateSession(session: AuthSession): Promise<AuthSession | null> {
  let me;
  try {
    me = await getMe(session.accessToken);
  } catch {
    return session;
  }
  if (me.is_guest === false) {
    return { ...session, user: { id: me.id, email: me.email, full_name: me.full_name } };
  }

  // /auth/me fell back to guest: the access token is expired or invalid
  if (!session.refreshToken) return null;
  try {
    const tokens = await refreshTokens(session.refreshToken);
    return {
      ...session,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? session.refreshToken,
    };
  } catch (err) {
    return err instanceof ApiError && err.status === 401 ? null : session;
  }
}
