import type {
  CurrentRegimeResponse,
  ExploreStockSummary,
  LiteracyListResponse,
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
