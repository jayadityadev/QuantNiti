import { create } from "zustand";
import { AuthSession, loadAuthSession, saveAuthSession } from "../services/authSession";

export type NavTab = "home" | "learn" | "explore" | "grow" | "portfolio" | "architecture";
export type TimeHorizon = "1M" | "3M" | "6M" | "12M" | string;
export type RiskPersona = "Conservative" | "Balanced" | "Aggressive" | "ESG-Conscious";

export interface AppStoreState {
  activeTab: NavTab;
  theme: "light" | "dark";
  capital: number;
  horizon: TimeHorizon;
  riskPersona: RiskPersona;
  activeRegime: any;
  currentBasket: any;
  activePortfolioId: string | null;
  activePortfolio: any;
  portfolios: any[];
  allExploreStocks: any[];
  selectedStockSymbol: string | null;
  activeBacktest: any;
  nitibotSessionId: string;
  charts: Record<string, any>;
  literacyCards: any[];
  learnedConcepts: Set<string>;
  selectedLiteracyCategory: string;
  activeConceptKey: string | null;
  activeAsyncKeys: Set<string>;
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
  setActiveTab: (tab: NavTab) => void;
  setTheme: (theme: "light" | "dark") => void;
  setCapital: (capital: number) => void;
  setHorizon: (horizon: TimeHorizon) => void;
  setRiskPersona: (persona: RiskPersona) => void;
  setIsOnboarded: (onboarded: boolean) => void;
  setUser: (user: any | null) => void;
  setToken: (token: string | null) => void;
  setSession: (session: AuthSession | null) => void;
  logout: () => void;
  setActiveRegime: (regime: any) => void;
  setCurrentBasket: (basket: any) => void;
  setActivePortfolioId: (id: string | null) => void;
  setActivePortfolio: (portfolio: any) => void;
  setPortfolios: (portfolios: any[]) => void;
  setAllExploreStocks: (stocks: any[]) => void;
  setSelectedStockSymbol: (symbol: string | null) => void;
  setActiveBacktest: (backtest: any) => void;
  setLiteracyCards: (cards: any[]) => void;
  setSelectedLiteracyCategory: (category: string) => void;
  setActiveConceptKey: (key: string | null) => void;
  toggleLearnedConcept: (conceptKey: string) => void;
  openModal: (modal: string, payload?: any) => void;
  closeModal: () => void;
  addActiveAsyncKey: (key: string) => void;
  removeActiveAsyncKey: (key: string) => void;
  clearActiveAsyncKeys: () => void;
  setLastTickTimestamp: (timestamp: number | null) => void;
  setIsResyncing: (resyncing: boolean) => void;
}

const LEARNED_CONCEPTS_STORAGE_KEY = "quantniti_learned_concepts";
export const ONBOARDED_STORAGE_KEY = "quantniti_onboarded";
export const RISK_PERSONA_STORAGE_KEY = "quantniti_risk_persona";
export const PORTFOLIOS_STORAGE_KEY = "quantniti_portfolios";
export const ACTIVE_PORTFOLIO_ID_STORAGE_KEY = "quantniti_active_portfolio_id";

function loadPortfolios(): any[] {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(PORTFOLIOS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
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

const initialSession = typeof window !== "undefined" ? loadAuthSession() : null;

export const useAppStore = create<AppStoreState>((set) => ({
  activeTab: "home",
  theme: "light",
  capital: 50000,
  horizon: "6M",
  riskPersona: loadRiskPersona(),
  isOnboarded: loadIsOnboarded(),
  user: initialSession?.user ?? null,
  token: initialSession?.accessToken ?? null,
  refreshToken: initialSession?.refreshToken ?? null,
  isAuthenticated: !!initialSession,
  activeRegime: null,
  currentBasket: null,
  activePortfolioId: loadActivePortfolioId(),
  activePortfolio: null,
  portfolios: loadPortfolios(),
  allExploreStocks: [],
  selectedStockSymbol: null,
  activeBacktest: null,
  nitibotSessionId: "session_" + Math.random().toString(36).substring(2, 10),
  charts: {},
  literacyCards: [],
  learnedConcepts: loadLearnedConcepts(),
  selectedLiteracyCategory: "all",
  activeConceptKey: null,
  activeAsyncKeys: new Set(),
  activeModal: null,
  modalPayload: null,
  lastTickTimestamp: null,
  isResyncing: false,

  setActiveTab: (tab) => set({ activeTab: tab }),
  setTheme: (theme) => set({ theme }),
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
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setToken: (token) => set({ token, isAuthenticated: !!token }),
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
  setActiveRegime: (activeRegime) => set({ activeRegime }),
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
  setActivePortfolio: (activePortfolio) => set({ activePortfolio }),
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
  setAllExploreStocks: (allExploreStocks) => set({ allExploreStocks }),
  setSelectedStockSymbol: (selectedStockSymbol) => set({ selectedStockSymbol }),
  setActiveBacktest: (activeBacktest) => set({ activeBacktest }),
  setLiteracyCards: (literacyCards) => set({ literacyCards }),
  setSelectedLiteracyCategory: (selectedLiteracyCategory) => set({ selectedLiteracyCategory }),
  setActiveConceptKey: (activeConceptKey) => set({ activeConceptKey }),

  addActiveAsyncKey: (key: string) => {
    set((state) => {
      const next = new Set(state.activeAsyncKeys);
      next.add(key);
      return { activeAsyncKeys: next };
    });
  },

  removeActiveAsyncKey: (key: string) => {
    set((state) => {
      const next = new Set(state.activeAsyncKeys);
      next.delete(key);
      return { activeAsyncKeys: next };
    });
  },

  clearActiveAsyncKeys: () => {
    set({ activeAsyncKeys: new Set() });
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
