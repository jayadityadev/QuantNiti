import { create } from "zustand";
import { AuthSession, AuthUser, loadAuthSession, saveAuthSession } from "../api/session";
import type { BasketRecommendationResponse } from "../api/types";
import type { PortfolioData } from "../components/portfolio/demoPortfolioData";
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
  nitibotSessionId: string;
  learnedConcepts: Set<string>;
  isOnboarded: boolean;
  user: AuthUser | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  activeModal: ModalName | null;
  modalPayload: ModalPayloads[ModalName] | null;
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

export const useAppStore = create<AppStoreState>((set, get) => ({
  capital: 50000,
  horizon: "6M",
  riskPersona: loadRiskPersona(),
  isOnboarded: readStorage(ONBOARDED_STORAGE_KEY) === "true",
  user: initialSession?.user ?? null,
  token: initialSession?.accessToken ?? null,
  refreshToken: initialSession?.refreshToken ?? null,
  isAuthenticated: !!initialSession,
  currentBasket: null,
  activePortfolioId: readStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY),
  portfolios: readJsonArray(PORTFOLIOS_STORAGE_KEY).filter(isUsablePortfolio),
  nitibotSessionId: "session_" + Math.random().toString(36).substring(2, 10),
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
  // Signing out returns the visitor to the public landing page, which only shows to someone not onboarded
  logout: () => {
    saveAuthSession(null);
    writeStorage(ONBOARDED_STORAGE_KEY, "false");
    set({ user: null, token: null, refreshToken: null, isAuthenticated: false, isOnboarded: false });
  },
  setCurrentBasket: (currentBasket) => set({ currentBasket }),
  setActivePortfolioId: (activePortfolioId) => {
    if (activePortfolioId) {
      writeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY, activePortfolioId);
    } else {
      removeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
    }
    set({ activePortfolioId });
  },
  setPortfolios: (portfolios) => {
    writeStorage(PORTFOLIOS_STORAGE_KEY, JSON.stringify(portfolios));
    // Keep the selection valid: fall back to the first portfolio, or none when the list is empty
    const current = get().activePortfolioId;
    const nextActiveId = portfolios.some((p) => p.portfolio_id === current) ? current : (portfolios[0]?.portfolio_id ?? null);
    if (nextActiveId !== current) {
      if (nextActiveId) {
        writeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY, nextActiveId);
      } else {
        removeStorage(ACTIVE_PORTFOLIO_ID_STORAGE_KEY);
      }
    }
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
