import { create } from "zustand";
import { setSessionHooks } from "../api/client";
import { AuthSession, AuthUser, loadAuthSession, saveAuthSession } from "../api/session";
import type { BasketRecommendationResponse } from "../api/types";
import type { PortfolioData } from "../api/portfolioTypes";
import { readStorage, removeStorage, writeStorage } from "./storage";

export type TimeHorizon = "1M" | "3M" | "6M" | "12M" | string;
export const RISK_PERSONAS = ["Conservative", "Balanced", "Aggressive", "ESG-Conscious"] as const;
export type RiskPersona = (typeof RISK_PERSONAS)[number];

/** Each sheet that can be opened over the app, with the payload it needs (none unless listed). */
export interface ModalPayloads {
  nitibot: undefined;
  notifications: undefined;
  competitors: undefined;
  orderSheet: { portfolio?: PortfolioData | null } | undefined;
  review: {
    targetType: "stock" | "basket" | "portfolio" | "strategy" | "platform";
    targetId?: string;
    onSuccess?: () => void;
  };
}
export type ModalName = keyof ModalPayloads;

export interface AppStoreState {
  capital: number;
  horizon: TimeHorizon;
  riskPersona: RiskPersona;
  currentBasket: BasketRecommendationResponse | null;
  activePortfolioId: string | null;
  portfolios: PortfolioData[];
  /** Bumped by every change to `portfolios` except a server load, so a load that started earlier can tell it is stale */
  portfoliosVersion: number;
  nitibotSessionId: string;
  learnedConcepts: Set<string>;
  isOnboarded: boolean;
  user: AuthUser | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  /** Why the visitor was signed out without asking (shown once on the landing page) */
  authNotice: string | null;
  activeModal: ModalName | null;
  modalPayload: ModalPayloads[ModalName] | null;
  lastTickTimestamp: number | null;
  isResyncing: boolean;

  // Actions
  setCapital: (capital: number) => void;
  setHorizon: (horizon: TimeHorizon) => void;
  setRiskPersona: (persona: RiskPersona) => void;
  setIsOnboarded: (onboarded: boolean) => void;
  /** Keeps the signed-in user but swaps in rotated tokens or a refreshed profile */
  setSession: (session: AuthSession | null) => void;
  /** Starts a session for a user who just signed in or up: drops everything left from the device's earlier visitor */
  signIn: (session: AuthSession, persona: RiskPersona | null) => void;
  /** Ends the session and clears the signed-in user's data from memory and this device */
  logout: (notice?: string) => void;
  clearAuthNotice: () => void;
  setCurrentBasket: (basket: BasketRecommendationResponse | null) => void;
  setActivePortfolioId: (id: string | null) => void;
  /** Sets the list after a change the user made (create, delete, rebalance) or a guest's device edit */
  setPortfolios: (portfolios: PortfolioData[]) => void;
  /**
   * Takes a signed-in user's list as the server sent it, unless it is stale: another user is signed in now, or the
   * list changed (a goal was made or deleted) after the request for it was sent.
   */
  applyServerPortfolios: (userId: string, portfolios: PortfolioData[], requestedAtVersion: number) => void;
  toggleLearnedConcept: (conceptKey: string) => void;
  openModal: <M extends ModalName>(modal: M, payload?: ModalPayloads[M]) => void;
  closeModal: () => void;
  setLastTickTimestamp: (timestamp: number | null) => void;
  setIsResyncing: (resyncing: boolean) => void;
}

const LEARNED_CONCEPTS_STORAGE_KEY = "quantniti_learned_concepts";
export const ONBOARDED_STORAGE_KEY = "quantniti_onboarded";
export const RISK_PERSONA_STORAGE_KEY = "quantniti_risk_persona";
export const PORTFOLIOS_STORAGE_KEY = "quantniti_portfolios";
export const ACTIVE_PORTFOLIO_ID_STORAGE_KEY = "quantniti_active_portfolio_id";
/** Written by builds that kept a signed-in user's deleted server ids on the device; removed at sign-out */
const LEGACY_DELETED_IDS_STORAGE_KEY = "quantniti_deleted_portfolio_ids";
const ONBOARDING_DRAFT_STORAGE_KEY = "quantniti_onboarding_draft";

export const SESSION_ENDED_NOTICE = "Your session ended, so you were signed out. Sign in again to pick up where you left off.";

/** Portfolios a guest makes on this device have these ids. The server's never do, so none of them is ever shown as an account's. */
export const LOCAL_PORTFOLIO_PREFIX = "local_";
export const isDeviceOnlyPortfolio = (portfolioId: string): boolean => portfolioId.startsWith(LOCAL_PORTFOLIO_PREFIX);

/**
 * Earlier builds invented portfolios on the device: a Grow fallback when activation failed and goals filled with
 * demo-priced holdings. Both used `port_<Date.now()>` ids (the server's are `port_<8 hex>`) and are dropped,
 * as is any record missing a figure the screens read.
 */
const LEGACY_INVENTED_PORTFOLIO_ID = /^port_\d{12,}$/;
const REQUIRED_PORTFOLIO_NUMBERS = [
  "initial_capital",
  "cash",
  "current_value",
  "total_pnl",
  "total_pnl_pct",
  "pnl_1d",
  "pnl_1d_pct",
] as const;

function isUsablePortfolio(record: unknown): record is PortfolioData {
  if (typeof record !== "object" || record === null) return false;
  const candidate = record as Record<string, unknown>;
  return (
    typeof candidate.portfolio_id === "string" &&
    !LEGACY_INVENTED_PORTFOLIO_ID.test(candidate.portfolio_id) &&
    typeof candidate.name === "string" &&
    Array.isArray(candidate.holdings) &&
    REQUIRED_PORTFOLIO_NUMBERS.every((key) => typeof candidate[key] === "number" && Number.isFinite(candidate[key]))
  );
}

/** A JSON array saved under `key`, or [] when it is missing or damaged. */
function readJsonArray(key: string): unknown[] {
  try {
    const parsed = JSON.parse(readStorage(key) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** The guest's device-local portfolios. Signed-in users' portfolios are never written to the device. */
function loadGuestPortfolios(): PortfolioData[] {
  return readJsonArray(PORTFOLIOS_STORAGE_KEY)
    .filter(isUsablePortfolio)
    .filter((p) => isDeviceOnlyPortfolio(p.portfolio_id));
}

function loadGuestActivePortfolioId(portfolios: PortfolioData[]): string | null {
  const saved = readStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
  return portfolios.some((p) => p.portfolio_id === saved) ? saved : (portfolios[0]?.portfolio_id ?? null);
}

const newChatSessionId = () => "session_" + Math.random().toString(36).substring(2, 10);

function loadRiskPersona(): RiskPersona {
  const saved = readStorage(RISK_PERSONA_STORAGE_KEY);
  return RISK_PERSONAS.find((persona) => persona === saved) ?? "Balanced";
}

/** The portfolio the user has selected, or null when there is none. */
export const selectActivePortfolio = (state: AppStoreState): PortfolioData | null =>
  state.portfolios.find((p) => p.portfolio_id === state.activePortfolioId) ?? null;

const initialSession = typeof window !== "undefined" ? loadAuthSession() : null;

/** Marks the history entry a sheet pushed, so the Android back gesture closes the sheet instead of leaving the page. */
const isModalHistoryEntry = () => typeof window !== "undefined" && window.history.state?.modalOpen === true;

// A signed-in user's portfolios come from the server on every visit, so none is read from the device
const initialGuestPortfolios = initialSession ? [] : loadGuestPortfolios();

export const useAppStore = create<AppStoreState>((set, get) => ({
  capital: 50000,
  horizon: "6M",
  riskPersona: loadRiskPersona(),
  isOnboarded: readStorage(ONBOARDED_STORAGE_KEY) === "true",
  user: initialSession?.user ?? null,
  token: initialSession?.accessToken ?? null,
  refreshToken: initialSession?.refreshToken ?? null,
  isAuthenticated: !!initialSession,
  authNotice: null,
  currentBasket: null,
  activePortfolioId: initialSession ? null : loadGuestActivePortfolioId(initialGuestPortfolios),
  portfolios: initialGuestPortfolios,
  portfoliosVersion: 0,
  nitibotSessionId: newChatSessionId(),
  learnedConcepts: new Set(readJsonArray(LEARNED_CONCEPTS_STORAGE_KEY).filter((k): k is string => typeof k === "string")),
  activeModal: null,
  modalPayload: null,
  lastTickTimestamp: null,
  isResyncing: false,

  setCapital: (capital) => set({ capital }),
  setHorizon: (horizon) => set({ horizon }),
  setRiskPersona: (riskPersona) => {
    writeStorage(RISK_PERSONA_STORAGE_KEY, riskPersona);
    set({ riskPersona });
  },
  setIsOnboarded: (isOnboarded) => {
    writeStorage(ONBOARDED_STORAGE_KEY, String(isOnboarded));
    set({ isOnboarded });
  },
  setSession: (session) => {
    saveAuthSession(session);
    set({
      user: session?.user ?? null,
      token: session?.accessToken ?? null,
      refreshToken: session?.refreshToken ?? null,
      isAuthenticated: !!session,
    });
  },
  signIn: (session, persona) => {
    saveAuthSession(session);
    // Whatever the previous visitor left in memory (a guest's goals) is not this user's
    writeStorage(RISK_PERSONA_STORAGE_KEY, persona ?? "Balanced");
    writeStorage(ONBOARDED_STORAGE_KEY, String(persona !== null));
    set({
      user: session.user,
      token: session.accessToken,
      refreshToken: session.refreshToken,
      isAuthenticated: true,
      authNotice: null,
      riskPersona: persona ?? "Balanced",
      isOnboarded: persona !== null,
      portfolios: [],
      portfoliosVersion: get().portfoliosVersion + 1,
      activePortfolioId: null,
      // The assistant's server-side memory is keyed by this id: a new user starts a new conversation
      nitibotSessionId: newChatSessionId(),
      activeModal: null,
      modalPayload: null,
    });
  },
  // Signing out returns the visitor to the public landing page, which only shows to someone not onboarded.
  // Everything of the signed-in user's goes: the next person on this browser must find none of it.
  logout: (notice) => {
    saveAuthSession(null);
    removeStorage(RISK_PERSONA_STORAGE_KEY);
    removeStorage(LEARNED_CONCEPTS_STORAGE_KEY);
    removeStorage(LEGACY_DELETED_IDS_STORAGE_KEY);
    writeStorage(ONBOARDED_STORAGE_KEY, "false");
    try {
      window.sessionStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY);
    } catch {
      // Storage unavailable: nothing was kept
    }
    // Back to signed-out state: only goals a guest made on this device (never an account's) are visible again
    const guestPortfolios = loadGuestPortfolios();
    set({
      user: null,
      token: null,
      refreshToken: null,
      isAuthenticated: false,
      isOnboarded: false,
      authNotice: notice ?? null,
      riskPersona: "Balanced",
      capital: 50000,
      horizon: "6M",
      currentBasket: null,
      learnedConcepts: new Set(),
      portfolios: guestPortfolios,
      portfoliosVersion: get().portfoliosVersion + 1,
      activePortfolioId: loadGuestActivePortfolioId(guestPortfolios),
      nitibotSessionId: newChatSessionId(),
      activeModal: null,
      modalPayload: null,
    });
  },
  clearAuthNotice: () => set({ authNotice: null }),
  setCurrentBasket: (currentBasket) => set({ currentBasket }),
  setActivePortfolioId: (activePortfolioId) => {
    if (get().isAuthenticated) {
      // The server holds a signed-in user's portfolios; the selection lives in memory only
    } else if (activePortfolioId) {
      writeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY, activePortfolioId);
    } else {
      removeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
    }
    set({ activePortfolioId });
  },
  setPortfolios: (portfolios) => {
    const signedIn = get().isAuthenticated;
    if (!signedIn) writeStorage(PORTFOLIOS_STORAGE_KEY, JSON.stringify(portfolios));
    // Keep the selection valid: fall back to the first portfolio, or none when the list is empty
    const current = get().activePortfolioId;
    const nextActiveId = portfolios.some((p) => p.portfolio_id === current) ? current : (portfolios[0]?.portfolio_id ?? null);
    if (nextActiveId !== current && !signedIn) {
      if (nextActiveId) {
        writeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY, nextActiveId);
      } else {
        removeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
      }
    }
    set({ portfolios, activePortfolioId: nextActiveId, portfoliosVersion: get().portfoliosVersion + 1 });
  },
  applyServerPortfolios: (userId, portfolios, requestedAtVersion) => {
    const state = get();
    if (!state.isAuthenticated || state.user?.id !== userId || state.portfoliosVersion !== requestedAtVersion) return;
    const nextActiveId = portfolios.some((p) => p.portfolio_id === state.activePortfolioId)
      ? state.activePortfolioId
      : (portfolios[0]?.portfolio_id ?? null);
    set({ portfolios, activePortfolioId: nextActiveId });
  },

  toggleLearnedConcept: (conceptKey) => {
    const next = new Set(get().learnedConcepts);
    if (!next.delete(conceptKey)) next.add(conceptKey);
    writeStorage(LEARNED_CONCEPTS_STORAGE_KEY, JSON.stringify(Array.from(next)));
    set({ learnedConcepts: next });
  },

  openModal: (modal, payload) => {
    // A sheet opened over another one replaces it and keeps the single history entry already pushed
    if (isModalHistoryEntry()) {
      window.history.replaceState({ modalOpen: true, modal }, "");
    } else if (typeof window !== "undefined") {
      window.history.pushState({ modalOpen: true, modal }, "");
    }
    set({ activeModal: modal, modalPayload: payload ?? null });
  },

  closeModal: () => {
    set({ activeModal: null, modalPayload: null });
    // Closing with a button leaves the entry the sheet pushed; drop it so Back does not need a second press
    if (isModalHistoryEntry()) window.history.back();
  },

  setLastTickTimestamp: (lastTickTimestamp) => set({ lastTickTimestamp }),
  setIsResyncing: (isResyncing) => set({ isResyncing }),
}));

// The API client refreshes an expired access token itself; these keep the store in step with what it does
setSessionHooks({
  onRefreshed: (session) => useAppStore.setState({ token: session.accessToken, refreshToken: session.refreshToken }),
  onExpired: () => {
    // A request that fails after the user already signed out must not put a notice on the landing page
    if (useAppStore.getState().isAuthenticated) useAppStore.getState().logout(SESSION_ENDED_NOTICE);
  },
});
