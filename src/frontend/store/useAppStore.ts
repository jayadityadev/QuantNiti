import { create } from "zustand";
import { AuthSession, loadAuthSession, saveAuthSession } from "../api/session";
import type { BasketRecommendationResponse } from "../api/types";
import type { PortfolioData } from "../components/portfolio/demoPortfolioData";

export type TimeHorizon = "1M" | "3M" | "6M" | "12M" | string;
export type RiskPersona = "Conservative" | "Balanced" | "Aggressive" | "ESG-Conscious";

export interface AppStoreState {
  capital: number;
  horizon: TimeHorizon;
  riskPersona: RiskPersona;
  currentBasket: BasketRecommendationResponse | null;
  activePortfolioId: string | null;
  portfolios: PortfolioData[];
  nitibotSessionId: string;
  learnedConcepts: Set<string>;
  isOnboarded: boolean;
  user: any | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  activeModal: string | null;
  modalPayload: any;
  lastTickTimestamp: number | null;
  isResyncing: boolean;

  // Actions
  setCapital: (capital: number) => void;
  setHorizon: (horizon: TimeHorizon) => void;
  setRiskPersona: (persona: RiskPersona) => void;
  setIsOnboarded: (onboarded: boolean) => void;
  setSession: (session: AuthSession | null) => void;
  logout: () => void;
  setCurrentBasket: (basket: BasketRecommendationResponse | null) => void;
  setActivePortfolioId: (id: string | null) => void;
  setPortfolios: (portfolios: PortfolioData[]) => void;
  toggleLearnedConcept: (conceptKey: string) => void;
  openModal: (modal: string, payload?: any) => void;
  closeModal: () => void;
  setLastTickTimestamp: (timestamp: number | null) => void;
  setIsResyncing: (resyncing: boolean) => void;
}

const LEARNED_CONCEPTS_STORAGE_KEY = "quantniti_learned_concepts";
export const ONBOARDED_STORAGE_KEY = "quantniti_onboarded";
export const RISK_PERSONA_STORAGE_KEY = "quantniti_risk_persona";
export const PORTFOLIOS_STORAGE_KEY = "quantniti_portfolios";
export const ACTIVE_PORTFOLIO_ID_STORAGE_KEY = "quantniti_active_portfolio_id";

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

function isUsablePortfolio(record: any): record is PortfolioData {
  return (
    typeof record?.portfolio_id === "string" &&
    !LEGACY_INVENTED_PORTFOLIO_ID.test(record.portfolio_id) &&
    typeof record.name === "string" &&
    Array.isArray(record.holdings) &&
    REQUIRED_PORTFOLIO_NUMBERS.every((key) => typeof record[key] === "number" && Number.isFinite(record[key]))
  );
}

function loadPortfolios(): PortfolioData[] {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(PORTFOLIOS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed.filter(isUsablePortfolio) : [];
      }
    } catch {
      // Ignore JSON parse errors
    }
  }
  return [];
}

function loadActivePortfolioId(): string | null {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      return window.localStorage.getItem(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return null;
}

function loadLearnedConcepts(): Set<string> {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(LEARNED_CONCEPTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return new Set(Array.isArray(parsed) ? parsed : []);
      }
    } catch {
      // Ignore parse errors
    }
  }
  return new Set();
}

function persistOnboarded(onboarded: boolean) {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(ONBOARDED_STORAGE_KEY, String(onboarded));
    } catch {
      // Storage unavailable: onboarding state lives in memory only
    }
  }
}

function loadIsOnboarded(): boolean {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      return window.localStorage.getItem(ONBOARDED_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  }
  return false;
}

function loadRiskPersona(): RiskPersona {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(RISK_PERSONA_STORAGE_KEY);
      if (
        saved === "Conservative" ||
        saved === "Balanced" ||
        saved === "Aggressive" ||
        saved === "ESG-Conscious"
      ) {
        return saved as RiskPersona;
      }
    } catch {
      return "Balanced";
    }
  }
  return "Balanced";
}

/** The portfolio the user has selected, or null when there is none. */
export const selectActivePortfolio = (state: AppStoreState): PortfolioData | null =>
  state.portfolios.find((p) => p.portfolio_id === state.activePortfolioId) ?? null;

const initialSession = typeof window !== "undefined" ? loadAuthSession() : null;

export const useAppStore = create<AppStoreState>((set) => ({
  capital: 50000,
  horizon: "6M",
  riskPersona: loadRiskPersona(),
  isOnboarded: loadIsOnboarded(),
  user: initialSession?.user ?? null,
  token: initialSession?.accessToken ?? null,
  refreshToken: initialSession?.refreshToken ?? null,
  isAuthenticated: !!initialSession,
  currentBasket: null,
  activePortfolioId: loadActivePortfolioId(),
  portfolios: loadPortfolios(),
  nitibotSessionId: "session_" + Math.random().toString(36).substring(2, 10),
  learnedConcepts: loadLearnedConcepts(),
  activeModal: null,
  modalPayload: null,
  lastTickTimestamp: null,
  isResyncing: false,

  setCapital: (capital) => set({ capital }),
  setHorizon: (horizon) => set({ horizon }),
  setRiskPersona: (riskPersona) => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(RISK_PERSONA_STORAGE_KEY, riskPersona);
    }
    set({ riskPersona });
  },
  setIsOnboarded: (isOnboarded) => {
    persistOnboarded(isOnboarded);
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
  // Signing out returns the visitor to the public landing page, which only shows to someone not onboarded
  logout: () => {
    saveAuthSession(null);
    persistOnboarded(false);
    set({ user: null, token: null, refreshToken: null, isAuthenticated: false, isOnboarded: false });
  },
  setCurrentBasket: (currentBasket) => set({ currentBasket }),
  setActivePortfolioId: (activePortfolioId) => {
    if (typeof window !== "undefined" && window.localStorage) {
      if (activePortfolioId) {
        window.localStorage.setItem(ACTIVE_PORTFOLIO_ID_STORAGE_KEY, activePortfolioId);
      } else {
        window.localStorage.removeItem(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
      }
    }
    set({ activePortfolioId });
  },
  setPortfolios: (portfolios) => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(PORTFOLIOS_STORAGE_KEY, JSON.stringify(portfolios));
    }
    set((state) => {
      // If current activePortfolioId is not in the new list, adjust it
      let nextActiveId = state.activePortfolioId;
      if (portfolios.length === 0) {
        nextActiveId = null;
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.removeItem(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
        }
      } else if (!portfolios.some((p) => p.portfolio_id === nextActiveId)) {
        nextActiveId = portfolios[0].portfolio_id;
        if (typeof window !== "undefined" && window.localStorage && nextActiveId) {
          window.localStorage.setItem(ACTIVE_PORTFOLIO_ID_STORAGE_KEY, nextActiveId);
        }
      }
      return { portfolios, activePortfolioId: nextActiveId };
    });
  },


  toggleLearnedConcept: (conceptKey: string) => {
    set((state) => {
      const next = new Set(state.learnedConcepts);
      if (next.has(conceptKey)) {
        next.delete(conceptKey);
      } else {
        next.add(conceptKey);
      }
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(
          LEARNED_CONCEPTS_STORAGE_KEY,
          JSON.stringify(Array.from(next))
        );
      }
      return { learnedConcepts: next };
    });
  },

  openModal: (modal: string, payload?: any) => {
    if (typeof window !== "undefined" && window.history) {
      window.history.pushState({ modalOpen: true, modal }, "");
    }
    set({ activeModal: modal, modalPayload: payload ?? null });
  },

  closeModal: () => {
    set({ activeModal: null, modalPayload: null });
  },

  setLastTickTimestamp: (lastTickTimestamp) => set({ lastTickTimestamp }),
  setIsResyncing: (isResyncing) => set({ isResyncing }),
}));
