import { apiRequest } from "./client";
import type {
  ActivatePortfolioRequest,
  AuthResponse,
  BacktestCompareResponse,
  BacktestRequest,
  BacktestResponse,
  BasketRecommendationRequest,
  BasketRecommendationResponse,
  ChatMessageRequest,
  ChatMessageResponse,
  ChatStatusResponse,
  CompoundingRequest,
  CompoundingResponse,
  CurrentRegimeResponse,
  ExploreStockSummary,
  LiteracyListResponse,
  MeResponse,
  PortfolioState,
  RebalanceAlertResponse,
  RiskPersonaName,
  PushSubscriptionRequest,
  ReviewSubmissionRequest,
  ReviewSubmissionResponse,
  ReviewsListResponse,
  ReviewTargetType,
  ShootoutResponse,
  SmartAlertsResponse,
  StockIntelligenceProfile,
  StockQuote,
} from "./types";

/** One typed function per backend endpoint the app calls. Every function takes an optional AbortSignal. */

type Signal = AbortSignal | undefined;

// Auth
export const login = (credentials: { email: string; password: string }) =>
  apiRequest<AuthResponse>("/auth/login", { method: "POST", body: credentials, token: null });

export const register = (credentials: { email: string; password: string; full_name?: string }) =>
  apiRequest<AuthResponse>("/auth/register", { method: "POST", body: credentials, token: null });

export const getMe = (token: string) => apiRequest<MeResponse>("/auth/me", { token });

/** Saves the signed-in user's risk persona on the server. Answers with the updated profile. */
export const savePersona = (persona: RiskPersonaName, signal?: Signal) =>
  apiRequest<MeResponse>("/auth/me/persona", { method: "PUT", body: { persona }, signal });

// POST /auth/refresh is called by api/client.ts itself, which rotates the tokens when a request is refused with 401.

// Market, regime and explore
export const getQuote = (symbol: string, signal?: Signal) =>
  apiRequest<StockQuote>(`/market/quote/${encodeURIComponent(symbol)}`, { signal });

export const getCurrentRegime = (signal?: Signal) => apiRequest<CurrentRegimeResponse>("/regime/current", { signal });

export const getExploreStocks = (signal?: Signal) => apiRequest<ExploreStockSummary[]>("/explore/stocks", { signal });

export const getStockProfile = (symbol: string, signal?: Signal) =>
  apiRequest<StockIntelligenceProfile>(`/explore/profile/${encodeURIComponent(symbol)}`, { signal });

// Grow and portfolios
export const recommendBasket = (request: BasketRecommendationRequest, signal?: Signal) =>
  apiRequest<BasketRecommendationResponse>("/grow/recommend", { method: "POST", body: request, signal });

export const activatePortfolio = (request: ActivatePortfolioRequest, signal?: Signal) =>
  apiRequest<PortfolioState>("/portfolios/activate", { method: "POST", body: request, signal });

export const getPortfolios = (signal?: Signal) => apiRequest<PortfolioState[]>("/portfolios", { signal });

export const deletePortfolio = (portfolioId: string, signal?: Signal) =>
  apiRequest<{ deleted: boolean; portfolio_id: string }>(`/portfolios/${encodeURIComponent(portfolioId)}`, {
    method: "DELETE",
    signal,
  });

export const getRebalance = (portfolioId: string, signal?: Signal) =>
  apiRequest<RebalanceAlertResponse>(`/portfolio/${encodeURIComponent(portfolioId)}/rebalance`, { signal });

export const applyRebalance = (portfolioId: string, signal?: Signal) =>
  apiRequest<PortfolioState>(`/portfolio/${encodeURIComponent(portfolioId)}/rebalance/apply`, {
    method: "POST",
    signal,
  });

export const getCompounding = (request: CompoundingRequest, signal?: Signal) =>
  apiRequest<CompoundingResponse>("/portfolio/compounding", { method: "POST", body: request, signal });

// Backtesting
export const runBacktest = (request: BacktestRequest, signal?: Signal) =>
  apiRequest<BacktestResponse>("/backtest/run", { method: "POST", body: request, signal });

export const compareStrategies = (symbol: string, initialCapital: number, signal?: Signal) =>
  apiRequest<BacktestCompareResponse>("/backtest/compare", {
    query: { symbol, initial_capital: initialCapital },
    signal,
  });

export const getShootout = (symbol: string, signal?: Signal) =>
  apiRequest<ShootoutResponse>("/backtest/shootout", { query: { symbol }, signal });

// NitiBot
export const getChatStatus = (signal?: Signal) => apiRequest<ChatStatusResponse>("/chat/status", { signal });

export const sendChatMessage = (request: ChatMessageRequest, signal?: Signal) =>
  apiRequest<ChatMessageResponse>("/chat", { method: "POST", body: request, signal });

// Literacy
export const getLiteracyCards = (signal?: Signal) => apiRequest<LiteracyListResponse>("/literacy/all", { signal });

// Alerts and push
export const getAlerts = (signal?: Signal) => apiRequest<SmartAlertsResponse>("/alerts", { signal });

/** Runs the alert triggers for the signed-in user; new alerts then show in the list. */
export const evaluateAlerts = (signal?: Signal) =>
  apiRequest<{ evaluated_at: string; new_alerts_count: number }>("/alerts/evaluate", { method: "POST", signal });

export const markAlertRead = (alertId: string, signal?: Signal) =>
  apiRequest<{ status: string; alert_id: string; read: boolean }>(`/alerts/${encodeURIComponent(alertId)}/read`, {
    method: "PATCH",
    signal,
  });

export const markAllAlertsRead = (signal?: Signal) =>
  apiRequest<{ status: string; updated: number }>("/alerts/mark-all-read", { method: "POST", signal });

export const getVapidPublicKey = () => apiRequest<{ public_key: string }>("/notifications/vapid-public-key");

export const subscribePush = (request: PushSubscriptionRequest) =>
  apiRequest<{ status: string; endpoint: string }>("/notifications/subscribe", { method: "POST", body: request });

// Reviews
export const getReviews = (targetType: ReviewTargetType, targetId: string, signal?: Signal) =>
  apiRequest<ReviewsListResponse>(`/reviews/${targetType}/${encodeURIComponent(targetId)}`, { signal });

export const submitReview = (request: ReviewSubmissionRequest, signal?: Signal) =>
  apiRequest<ReviewSubmissionResponse>("/reviews/submit", { method: "POST", body: request, signal });
