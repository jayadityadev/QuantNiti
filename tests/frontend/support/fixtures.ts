import type { CurrentRegimeResponse } from "../../../src/frontend/api/types";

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
