/**
 * Response and request shapes of the QuantNiti API, written by hand to match the Pydantic models
 * in src/app/core/models.py. Field names and optionality follow the backend: a field is optional
 * here only when the backend declares it Optional.
 */

// Market

export interface StockQuote {
  symbol: string;
  name: string;
  sector: string;
  current_price: number;
  day_change: number;
  day_change_pct: number;
  day_high: number;
  day_low: number;
  volume: number;
  timestamp: string;
  previous_close?: number | null;
  week_52_high?: number | null;
  week_52_low?: number | null;
  is_synthetic: boolean;
  provenance?: string | null;
}

// Market regime

export type MarketRegime = "Low-Volatility Bull" | "High-Volatility Bear" | "Sideways Consolidation";

export interface RegimeProbabilities {
  bull: number;
  bear: number;
  sideways: number;
}

export interface MarkovTransitionStats {
  /** Keyed by MarketRegime, then by "bull" | "sideways" | "bear" */
  transition_matrix: Record<string, Record<string, number>>;
  expected_durations_days: Record<string, number>;
  stationary_distribution: Record<string, number>;
  hurst_exponent: number;
  market_memory: string;
  next_day_forecast: Record<string, number>;
}

export interface CurrentRegimeResponse {
  regime: MarketRegime;
  regime_id: number;
  probabilities: RegimeProbabilities;
  confidence: number;
  metrics: Record<string, number>;
  description: string;
  recommended_strategy: string;
  as_of_date: string;
  markov_analysis?: MarkovTransitionStats | null;
}

// Explore

export interface ExploreStockSummary {
  symbol: string;
  name: string;
  sector: string;
  current_price: number;
  day_change: number;
  day_change_pct: number;
  growth_6m_base_pct: number;
  growth_6m_optimistic_pct: number;
  growth_6m_pessimistic_pct: number;
  regime_suitability_score: number;
  regime_badge: string;
  volume: number;
  asset_class?: string | null;
  esg_composite?: number | null;
  esg_badge?: string | null;
}

export interface HorizonForecastCone {
  horizon: string;
  days: number;
  pessimistic_pct: number;
  base_pct: number;
  optimistic_pct: number;
  pessimistic_price: number;
  base_price: number;
  optimistic_price: number;
  conformal_coverage_pct?: number | null;
  factor_attributions?: Record<string, number> | null;
}

export interface MultiHorizonGrowthForecast {
  symbol: string;
  current_price: number;
  as_of_date: string;
  m1: HorizonForecastCone;
  m3: HorizonForecastCone;
  m6: HorizonForecastCone;
  m12: HorizonForecastCone;
}

export interface StockFactorSnapshot {
  rsi_14: number;
  macd: number;
  macd_hist: number;
  bollinger_pct_b: number;
  ema_20_50_spread: number;
  ema_50_200_spread: number;
  momentum_1m: number;
  momentum_3m: number;
  momentum_6m: number;
  momentum_12m: number;
  realized_vol_30d: number;
  realized_vol_90d: number;
  max_drawdown_1y: number;
  beta: number;
  alpha_annualized: number;
  market_correlation: number;
}

export interface RegimeSuitability {
  score: number;
  badge: string;
  primary_regime: MarketRegime;
  description: string;
}

export interface StockBenchmarkComparison {
  stock_3y_return: number;
  benchmark_3y_return: number;
  alpha: number;
  beta: number;
  correlation: number;
}

export interface StockPeerSummary {
  symbol: string;
  name: string;
  sector: string;
  current_price: number;
  day_change_pct: number;
  base_growth_6m: number;
}

export interface ESGScoreResponse {
  symbol: string;
  name: string;
  sector: string;
  esg_composite: number;
  esg_environment: number;
  esg_social: number;
  esg_governance: number;
  badge: string;
  source: string;
}

export interface StockIntelligenceProfile {
  symbol: string;
  name: string;
  sector: string;
  current_price: number;
  day_change: number;
  day_change_pct: number;
  day_high: number;
  day_low: number;
  week_52_high?: number | null;
  week_52_low?: number | null;
  volume: number;
  as_of_date: string;
  forecast: MultiHorizonGrowthForecast;
  suitability: RegimeSuitability;
  factors: StockFactorSnapshot;
  benchmark_comparison: StockBenchmarkComparison;
  peers: StockPeerSummary[];
  esg?: ESGScoreResponse | null;
}

// Grow

export type RiskPersona = "Conservative" | "Balanced" | "Aggressive" | "ESG-Conscious";

export interface BasketAllocationItem {
  symbol: string;
  name: string;
  sector: string;
  weight: number;
  target_amount: number;
  shares_approx: number;
  shares: number;
  allocated_amount: number;
  actual_weight: number;
  current_price: number;
  growth_base_pct: number;
  regime_suitability_score: number;
  asset_class?: string | null;
  esg_composite?: number | null;
}

export interface RupeeGrowthTier {
  tier: string;
  expected_return_pct: number;
  projected_value: number;
  projected_gain_rupees: number;
}

export interface BasketGrowthProjections {
  capital: number;
  horizon: string;
  optimistic: RupeeGrowthTier;
  base: RupeeGrowthTier;
  pessimistic: RupeeGrowthTier;
  max_stress_drawdown_pct: number;
  max_stress_drawdown_rupees: number;
}

export interface TrustCardPillars {
  regime_context: { regime: MarketRegime; confidence: number; summary: string };
  model_reliability: { backtested_hit_rate_pct: number; lookback_years: number; summary: string };
  drawdown_guardrail: { max_drawdown_limit_pct: number; stress_loss_rupees: number; summary: string };
  disintermediation_savings: {
    commission_fee_pct: number;
    traditional_fee_pct: number;
    estimated_annual_savings_rupees: number;
    summary: string;
  };
}

export interface BenchmarkComparisonItem {
  name: string;
  projected_return_pct: number;
  projected_value: number;
  projected_gain_rupees: number;
  drawdown_risk_label: string;
  summary: string;
}

export interface BasketRecommendationRequest {
  capital: number;
  horizon: string;
  risk_persona: RiskPersona;
}

export interface BasketRecommendationResponse {
  basket_id: string;
  capital: number;
  horizon: string;
  risk_persona: RiskPersona;
  active_regime: MarketRegime;
  created_at: string;
  allocations: BasketAllocationItem[];
  growth_projections: BasketGrowthProjections;
  trust_card: TrustCardPillars;
  benchmark_comparisons: BenchmarkComparisonItem[];
  total_invested: number;
  unallocated_cash: number;
  cash_buffer_pct: number;
  portfolio_esg_score: number;
  portfolio_esg_badge: string;
  portfolio_esg_breakdown: Record<string, number>;
  cvar_95_pct?: number | null;
  diversification_ratio?: number | null;
  cluster_dendrogram?: Record<string, unknown> | null;
}

// Backtesting

export interface BacktestRequest {
  symbol: string;
  strategy: string;
  initial_capital: number;
  cost_bps: number;
  slippage_bps: number;
}

export interface BacktestMetrics {
  initial_capital: number;
  final_equity: number;
  total_return_pct: number;
  cagr: number;
  annualized_volatility: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown_pct: number;
  calmar_ratio: number;
  win_rate_pct: number;
  profit_factor: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  avg_trade_return_pct: number;
  benchmark_total_return_pct: number;
  benchmark_cagr: number;
  benchmark_max_drawdown_pct: number;
  alpha: number;
  beta: number;
}

export interface BacktestDataPoint {
  date: string;
  close_price: number;
  signal: number;
  strategy_equity: number;
  benchmark_equity: number;
  drawdown_pct: number;
  regime?: MarketRegime | null;
}

export interface RegimePerformanceBreakdown {
  regime: MarketRegime;
  days_count: number;
  strategy_return_pct: number;
  benchmark_return_pct: number;
  sharpe_ratio: number;
  max_drawdown_pct: number;
  win_rate_pct: number;
}

export interface BacktestResponse {
  backtest_id: string;
  symbol: string;
  name: string;
  strategy: string;
  start_date: string;
  end_date: string;
  initial_capital: number;
  metrics: BacktestMetrics;
  equity_curve: BacktestDataPoint[];
  regime_breakdown: RegimePerformanceBreakdown[];
  parameters_used: Record<string, unknown>;
}

export interface StrategyComparisonRow {
  strategy: string;
  strategy_key: string;
  total_return_pct?: number | null;
  cagr?: number | null;
  sharpe_ratio?: number | null;
  max_drawdown_pct?: number | null;
  win_rate_pct?: number | null;
  profit_factor?: number | null;
  final_equity?: number | null;
  error?: string | null;
}

export interface BacktestCompareResponse {
  symbol: string;
  name: string;
  initial_capital: number;
  active_regime: string;
  recommended_strategy: string;
  recommended_strategy_key: string;
  recommendation_reason: string;
  strategies: StrategyComparisonRow[];
}

export interface ShootoutBestInClass {
  cagr: boolean;
  sharpe_ratio: boolean;
  sortino_ratio: boolean;
  max_drawdown: boolean;
  calmar_ratio: boolean;
  win_rate: boolean;
}

export interface ShootoutStrategyItem {
  id: string;
  name: string;
  strategy_type: string;
  color: string;
  cagr: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown_pct: number;
  calmar_ratio: number;
  win_rate_pct: number;
  total_return_pct: number;
  final_equity: number;
  best_in_class?: ShootoutBestInClass | null;
}

export interface ShootoutResponse {
  shootout_id: string;
  symbol: string;
  name: string;
  initial_capital: number;
  active_regime: string;
  strategies: ShootoutStrategyItem[];
  normalized_curves: Array<Record<string, unknown>>;
  best_in_class_summary?: Record<string, string> | null;
}

// Portfolios

export interface PortfolioHolding {
  symbol: string;
  name: string;
  sector: string;
  shares: number;
  buy_price: number;
  current_price: number;
  invested_amount: number;
  current_value: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number;
  weight: number;
  target_weight?: number | null;
  prev_close_price?: number | null;
  pnl_1d: number;
  pnl_1d_pct: number;
}

export interface BenchmarkComparisonLive {
  portfolio_return_pct: number;
  /** null when the portfolio has no NIFTY close to measure from yet (created today) */
  nifty_return_pct: number | null;
  bank_fd_return_pct: number;
  alpha_vs_nifty: number | null;
  alpha_vs_fd: number;
}

export interface PortfolioState {
  portfolio_id: string;
  name: string;
  initial_capital: number;
  cash: number;
  invested_capital: number;
  current_value: number;
  total_pnl: number;
  total_pnl_pct: number;
  pnl_1d: number;
  pnl_1d_pct: number;
  max_drawdown_pct: number;
  holdings: PortfolioHolding[];
  benchmark_comparison?: BenchmarkComparisonLive | null;
  initial_regime: MarketRegime;
  current_regime: MarketRegime;
  risk_persona: RiskPersona;
  horizon: string;
  created_at: string;
  as_of_date: string;
}

export interface ActivatePortfolioRequest {
  /** Omitted for a goal made from the persona alone: the server builds its basket */
  basket_id?: string;
  name: string;
  capital: number;
  horizon: string;
  risk_persona: RiskPersona;
}

export interface CompoundingRequest {
  portfolio_id?: string;
  initial_lump_sum?: number;
  monthly_sip?: number;
  tenure_years?: number;
  expected_return_pct?: number;
  step_up_pct?: number;
  annual_volatility_pct?: number;
}

export interface CompoundingSummary {
  total_invested: number;
  future_value: number;
  wealth_gain: number;
  cagr_pct: number;
}

export interface CompoundingYearlyPoint {
  year: number;
  invested_lump_sum: number;
  value_lump_sum: number;
  invested_sip: number;
  value_sip: number;
  invested_step_up: number;
  value_step_up: number;
  bank_fd_value: number;
  gbm_pessimistic_10th: number;
  gbm_base_50th: number;
  gbm_optimistic_90th: number;
}

export interface CompoundingResponse {
  initial_lump_sum: number;
  monthly_sip: number;
  tenure_years: number;
  expected_return_pct: number;
  step_up_pct: number;
  annual_volatility_pct: number;
  lump_sum_summary: CompoundingSummary;
  regular_sip_summary: CompoundingSummary;
  step_up_sip_summary: CompoundingSummary;
  tipping_point: { is_reached: boolean; month?: number | null; year?: number | null; description: string };
  yearly_trajectories: CompoundingYearlyPoint[];
  bank_fd_hurdle_value: number;
  alpha_vs_bank_fd: number;
}

// Chat

export interface ChatMessageRequest {
  message: string;
  context?: Record<string, unknown>;
  session_id?: string;
}

export interface ChatMessageResponse {
  reply: string;
  sources: string[];
  session_id: string;
}

export interface ChatStatusResponse {
  available: boolean;
  model: string;
  message?: string | null;
}

// Literacy

export type LiteracyCategory = "basics" | "regimes" | "risk" | "quant";

export interface VideoFacadeMetadata {
  video_id: string;
  video_title: string;
  video_duration: string;
  thumbnail_url?: string | null;
  embed_url?: string | null;
}

export interface LiteracyCard {
  key: string;
  title: string;
  explanation: string;
  analogy: string;
  category: LiteracyCategory;
  related_keys: string[];
  video?: VideoFacadeMetadata | null;
}

export interface LiteracyListResponse {
  total: number;
  categories: string[];
  cards: LiteracyCard[];
}

// Alerts and push

export type AlertSeverity = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type SmartAlertType =
  | "REGIME_TRANSITION"
  | "PORTFOLIO_DRIFT"
  | "RSI_EXTREME"
  | "DRAWDOWN_BREACH"
  | "WEEK_52_HIGH"
  | "FACTOR_ANOMALY";

export interface SmartAlert {
  id: string;
  type: SmartAlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: string;
  symbol?: string | null;
  portfolio_id?: string | null;
  metric_value?: number | null;
  threshold_value?: number | null;
  trust_card_context?: string | null;
  read: boolean;
}

export interface SmartAlertsResponse {
  alerts: SmartAlert[];
  total: number;
  unread_count: number;
}

export interface PushSubscriptionRequest {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

// Reviews

export type ReviewTargetType = "stock" | "basket" | "portfolio" | "strategy" | "platform";
export type ReviewStatus = "VERIFIED" | "APPROVED" | "FLAGGED" | "REJECTED";

export interface ReviewSubmissionRequest {
  target_type: ReviewTargetType;
  target_id: string;
  user_name: string;
  rating: number;
  review_text: string;
  title?: string;
  claimed_return_pct?: number;
  claimed_duration?: string;
}

export interface ReviewItem {
  id: string;
  target_type: ReviewTargetType;
  target_id: string;
  user_name: string;
  rating: number;
  review_text: string;
  title?: string | null;
  claimed_return_pct?: number | null;
  claimed_duration?: string | null;
  actual_return_pct?: number | null;
  return_discrepancy_pct?: number | null;
  status: ReviewStatus;
  verification_badge?: string | null;
  rejection_reason?: string | null;
  created_at: string;
}

export interface ReviewSummary {
  average_rating: number;
  total_reviews: number;
  verified_reviews_count: number;
  rating_distribution: Record<number, number>;
}

export interface ReviewsListResponse {
  target_type: ReviewTargetType;
  target_id: string;
  summary: ReviewSummary;
  reviews: ReviewItem[];
}

export interface ReviewSubmissionResponse {
  is_approved: boolean;
  status: ReviewStatus;
  review?: ReviewItem | null;
  verification_badge?: string | null;
  rejection_reason?: string | null;
  audit_summary?: string | null;
}

// Auth

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: {
    id: string;
    email: string;
    full_name?: string | null;
    is_active: boolean;
    is_guest: boolean;
    risk_persona?: RiskPersonaName | null;
  };
}

export interface TokenRefreshResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

/** /auth/me answers with a guest profile when the token is missing or expired. */
export interface MeResponse {
  id: string;
  email: string;
  full_name?: string | null;
  is_active: boolean;
  is_guest: boolean;
  /** The saved risk persona, or null until the user has set one */
  risk_persona?: RiskPersonaName | null;
}

export type RiskPersonaName = "Conservative" | "Balanced" | "Aggressive" | "ESG-Conscious";

export interface RebalanceItemDiff {
  symbol: string;
  name: string;
  sector: string;
  current_weight: number;
  target_weight: number;
  weight_diff: number;
  current_shares: number;
  target_shares: number;
  shares_diff: number;
  action: string;
  current_price: number;
  estimated_amount: number;
  rationale: string;
}

export interface RebalanceAlertResponse {
  portfolio_id: string;
  is_rebalance_recommended: boolean;
  previous_regime: MarketRegime;
  new_regime: MarketRegime;
  trigger_reason: string;
  summary: string;
  items: RebalanceItemDiff[];
  estimated_friction_inr: number;
  friction_bps: number;
}
