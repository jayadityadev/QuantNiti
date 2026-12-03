import { saveAuthSession } from "../../../src/frontend/api/session";
import { useAppStore } from "../../../src/frontend/store/useAppStore";

export const USER_A = { id: "user-a", email: "a@example.com", full_name: "Asha" };
export const USER_B = { id: "user-b", email: "b@example.com", full_name: "Bala" };

/** Puts the app in the state a signed-in visit has: a stored session, the store signed in and onboarded. */
export function signInAs(user = USER_A, tokens = { accessToken: "access-1", refreshToken: "refresh-1" }) {
  saveAuthSession({ ...tokens, user });
  useAppStore.setState({
    user,
    token: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    isAuthenticated: true,
    isOnboarded: true,
    portfolios: [],
    activePortfolioId: null,
  });
}

/** A visitor with no account and nothing stored. */
export function signedOutGuest() {
  localStorage.clear();
  sessionStorage.clear();
  useAppStore.setState({
    user: null,
    token: null,
    refreshToken: null,
    isAuthenticated: false,
    authNotice: null,
    isOnboarded: false,
    portfolios: [],
    activePortfolioId: null,
    currentBasket: null,
  });
}
