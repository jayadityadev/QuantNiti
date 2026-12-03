import { ApiError, renewAccessToken } from "../api/client";
import { getMe, login, register } from "../api/endpoints";
import type { AuthResponse } from "../api/types";
import { loadAuthSession, type AuthSession } from "../api/session";
import { RISK_PERSONAS, type RiskPersona } from "../store/useAppStore";

export type AuthMode = "login" | "signup";

export interface AuthCredentials {
  email: string;
  password: string;
  fullName?: string;
}

/** The persona the server holds for a user, or null when none is set (or it is not one of the four known names). */
export function personaFrom(value: unknown): RiskPersona | null {
  return RISK_PERSONAS.find((persona) => persona === value) ?? null;
}

export interface SignedInUser {
  session: AuthSession;
  /** The persona saved on the account, or null until the user has taken the quiz */
  persona: RiskPersona | null;
}

/** Turns a login/register response into a session, or throws an Error whose message can be shown as-is. */
function toSignedInUser(data: AuthResponse): SignedInUser {
  if (typeof data?.access_token !== "string" || !data.user) {
    throw new Error("Sign-in failed: the server sent an incomplete response.");
  }
  const { id, email, full_name } = data.user;
  return {
    session: {
      accessToken: data.access_token,
      refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : null,
      user: { id, email, full_name },
    },
    persona: personaFrom(data.user.risk_persona),
  };
}

/** Calls the login or register endpoint. Rejects with an Error whose message can be shown as-is. */
export async function requestAuth(mode: AuthMode, credentials: AuthCredentials): Promise<SignedInUser> {
  const { email, password, fullName } = credentials;
  const data =
    mode === "login"
      ? await login({ email, password })
      : await register({ email, password, full_name: fullName?.trim() || undefined });
  return toSignedInUser(data);
}

/** Message for an error thrown by requestAuth. */
export function describeAuthError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return "An unexpected error occurred. Please try again.";
}

export interface RevalidatedSession {
  /** The session to keep (possibly with refreshed tokens), or null to sign out */
  session: AuthSession | null;
  /** What the server holds for this account: the persona (null if unset), or undefined when it could not be asked */
  persona?: RiskPersona | null;
}

/**
 * Checks a stored session against the server on app start.
 * Returns the session to keep (possibly with refreshed tokens) and the account's saved persona, or a null session
 * to sign out. When the server cannot be reached the session is kept unchanged (stay signed in offline).
 */
export async function revalidateSession(session: AuthSession): Promise<RevalidatedSession> {
  let me;
  try {
    me = await getMe(session.accessToken);
  } catch {
    return { session };
  }
  if (me.is_guest === false) {
    // Another request may have rotated the tokens while /auth/me was answering: keep the newer pair, never the one
    // read before the call, whose refresh token is then already spent
    const stored = loadAuthSession();
    const latest = stored?.user.id === session.user.id ? stored : session;
    return {
      session: { ...latest, user: { id: me.id, email: me.email, full_name: me.full_name } },
      persona: personaFrom(me.risk_persona),
    };
  }

  // /auth/me fell back to guest: the access token is expired or invalid. The client's shared refresh rotates the
  // tokens (and signs out when the server refuses them), so a page loading its data at the same time cannot race this.
  try {
    const accessToken = await renewAccessToken(session);
    const renewed = loadAuthSession() ?? { ...session, accessToken };
    const refreshed = await getMe(renewed.accessToken);
    return { session: renewed, persona: refreshed.is_guest ? undefined : personaFrom(refreshed.risk_persona) };
  } catch (err) {
    return { session: err instanceof ApiError && err.status === 401 ? null : (loadAuthSession() ?? session) };
  }
}
