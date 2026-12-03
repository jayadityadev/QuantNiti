import type {
  BasketAllocationItem,
  BasketRecommendationResponse,
  CurrentRegimeResponse,
  ExploreStockSummary,
  LiteracyListResponse,
  PortfolioState,
  StockQuote,
} from "../../../src/frontend/api/types";

/** Shaped like the backend's /api/regime/current answer. */
export const REGIME: CurrentRegimeResponse = {
  regime: "Low-Volatility Bull",
  regime_id: 0,
  probabilities: { bull: 0.68, sideways: 0.22, bear: 0.1 },
  confidence: 0.85,
  metrics: {},
  description: "Macro momentum strong with positive FII flows and low volatility.",
  recommended_strategy: "Trend following",
  as_of_date: "2026-12-03",
  markov_analysis: {
    transition_matrix: {
      "Low-Volatility Bull": { bull: 0.91, sideways: 0.07, bear: 0.02 },
      "Sideways Consolidation": { bull: 0.1, sideways: 0.84, bear: 0.06 },
      "High-Volatility Bear": { bull: 0.05, sideways: 0.09, bear: 0.86 },
    },
    expected_durations_days: { "Low-Volatility Bull": 11.1, "Sideways Consolidation": 6.3, "High-Volatility Bear": 7.1 },
    stationary_distribution: { bull: 0.5, sideways: 0.3, bear: 0.2 },
    hurst_exponent: 0.61,
    market_memory: "Trending",
    next_day_forecast: { bull: 0.7, sideways: 0.2, bear: 0.1 },
  },
};

const stock = (
  symbol: string,
  name: string,
  sector: string,
  price: number,
  growth: number,
  change: number
): ExploreStockSummary => ({
  symbol,
  name,
  sector,
  current_price: price,
  day_change: change,
  day_change_pct: change / 100,
  growth_6m_base_pct: growth,
  growth_6m_optimistic_pct: growth + 20,
  growth_6m_pessimistic_pct: growth - 15,
  regime_suitability_score: 70,
  regime_badge: "Strong Trend: Low Volatility Bull Alignment",
  volume: 1_000_000,
  asset_class: "EQUITY",
  esg_composite: 60,
  esg_badge: "Moderate ESG",
});

/** Shaped like /api/explore/stocks. */
export const EXPLORE_STOCKS: ExploreStockSummary[] = [
  stock("RELIANCE", "Reliance Industries", "Energy & Oil", 2980.5, 18.2, 1.2),
  stock("TCS", "Tata Consultancy Services", "Information Technology", 4120, 14.5, -0.4),
  stock("HDFCBANK", "HDFC Bank", "Financial Services", 1680, 12.1, 0.8),
];

/** Shaped like /api/market/quote/^NSEI. */
export const NIFTY_QUOTE: StockQuote = {
  symbol: "^NSEI",
  name: "NIFTY 50",
  sector: "Index",
  current_price: 24567.8,
  day_change: -41.2,
  day_change_pct: -0.17,
  day_high: 24700,
  day_low: 24500,
  volume: 0,
  timestamp: "2026-12-03T10:00:00+05:30",
  is_synthetic: false,
  provenance: "live",
};

/** Shaped like /api/literacy/all. */
export const LITERACY: LiteracyListResponse = {
  total: 2,
  categories: ["regimes", "quant"],
  cards: [
    {
      key: "market-regimes",
      title: "Market Regimes 101",
      explanation: "Markets move through calm, choppy and stormy phases.",
      analogy: "Like changing tyres for the season.",
      category: "regimes",
      related_keys: ["sharpe-ratio"],
    },
    {
      key: "sharpe-ratio",
      title: "Understanding Sharpe",
      explanation: "Return earned for each unit of risk taken.",
      analogy: "Like fuel efficiency instead of top speed.",
      category: "quant",
      related_keys: [],
    },
  ],
};

/** The routes Home needs, all answering. */
export const HOME_ROUTES = {
  "GET /api/regime/current": REGIME,
  "GET /api/market/quote/%5ENSEI": NIFTY_QUOTE,
  "GET /api/explore/stocks": EXPLORE_STOCKS,
  "GET /api/literacy/all": LITERACY,
};

const allocation = (symbol: string, name: string, weight: number, shares: number, amount: number): BasketAllocationItem => ({
  symbol,
  name,
  sector: "Mixed",
  weight,
  target_amount: amount,
  shares_approx: shares,
  shares,
  allocated_amount: amount,
  actual_weight: weight,
  current_price: amount / shares,
  growth_base_pct: 9,
  regime_suitability_score: 70,
});

/** Shaped like POST /api/grow/recommend. */
export const BASKET: BasketRecommendationResponse = {
  basket_id: "basket-test-123",
  capital: 50000,
  horizon: "6M",
  risk_persona: "Balanced",
  active_regime: "Low-Volatility Bull",
  created_at: "2026-12-03T10:00:00+05:30",
  allocations: [
    allocation("RELIANCE", "Reliance Industries", 0.28, 5, 14000),
    allocation("TCS", "Tata Consultancy Services", 0.24, 3, 12000),
    allocation("GOLDBEES", "Gold BeES", 0.2, 150, 10000),
    allocation("HDFCBANK", "HDFC Bank", 0.16, 5, 8250),
  ],
  growth_projections: {
    capital: 50000,
    horizon: "6M",
    pessimistic: { tier: "Pessimistic (Q10)", expected_return_pct: -3.5, projected_value: 48250, projected_gain_rupees: -1750 },
    base: { tier: "Base (Q50)", expected_return_pct: 9.4, projected_value: 54700, projected_gain_rupees: 4700 },
    optimistic: { tier: "Optimistic (Q90)", expected_return_pct: 18.2, projected_value: 59100, projected_gain_rupees: 9100 },
    max_stress_drawdown_pct: 11,
    max_stress_drawdown_rupees: 5500,
  },
  trust_card: {
    regime_context: { regime: "Low-Volatility Bull", confidence: 0.8, summary: "Low-Volatility Bull tilt" },
    model_reliability: { backtested_hit_rate_pct: 58, lookback_years: 5, summary: "58% backtested hit rate" },
    drawdown_guardrail: { max_drawdown_limit_pct: 12, stress_loss_rupees: 5500, summary: "Capped near 12% drawdown" },
    disintermediation_savings: {
      commission_fee_pct: 0.1,
      traditional_fee_pct: 1.5,
      estimated_annual_savings_rupees: 700,
      summary: "Save about 700 a year versus a distributor",
    },
  },
  benchmark_comparisons: [
    { name: "7% Bank Fixed Deposit", projected_return_pct: 3.4, projected_value: 51700, projected_gain_rupees: 1700, drawdown_risk_label: "Fixed guarantee", summary: "FD" },
    { name: "NIFTY 50 Benchmark", projected_return_pct: 6.8, projected_value: 53400, projected_gain_rupees: 3400, drawdown_risk_label: "Market index", summary: "Index" },
    { name: "AI Optimized Basket", projected_return_pct: 9.4, projected_value: 54700, projected_gain_rupees: 4700, drawdown_risk_label: "Regime-adaptive", summary: "Basket" },
  ],
  total_invested: 44250,
  unallocated_cash: 5750,
  cash_buffer_pct: 11.5,
  portfolio_esg_score: 82.5,
  portfolio_esg_badge: "Strong ESG",
  portfolio_esg_breakdown: { Environmental: 85, Social: 78, Governance: 84 },
  cvar_95_pct: 6.2,
  diversification_ratio: 1.4,
};

/** Shaped like a portfolio the server activated (POST /api/portfolios/activate). */
export const PORTFOLIO: PortfolioState = {
  portfolio_id: "port_server_1",
  name: "AI Basket (Balanced)",
  initial_capital: 50000,
  cash: 5750,
  invested_capital: 44250,
  current_value: 50000,
  total_pnl: 0,
  total_pnl_pct: 0,
  pnl_1d: 0,
  pnl_1d_pct: 0,
  max_drawdown_pct: 0,
  holdings: [],
  benchmark_comparison: null,
  initial_regime: "Low-Volatility Bull",
  current_regime: "Low-Volatility Bull",
  risk_persona: "Balanced",
  horizon: "6M",
  created_at: "2026-12-03T10:00:00+05:30",
  as_of_date: "2026-12-03",
};
