/** Portfolio shapes the screens read: the server's portfolio plus the live and device-side fields layered on it. */

export interface PortfolioHoldingItem {
  symbol: string;
  name: string;
  sector: string;
  shares: number;
  buy_price: number;
  avg_price?: number;
  current_price: number;
  invested_amount: number;
  current_value: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number;
  pnl?: number;
  pnl_pct?: number;
  weight: number;
  target_weight?: number | null;
  prev_close_price?: number | null;
  pnl_1d: number;
  pnl_1d_pct: number;
  day_change_pct?: number;
  regime_suitability?: string;
}

export interface BenchmarkComparison {
  portfolio_return_pct: number;
  /** null when the portfolio has no NIFTY close to measure from yet (created today) */
  nifty_return_pct: number | null;
  bank_fd_return_pct: number;
  alpha_vs_nifty: number | null;
  alpha_vs_fd: number;
}

export interface PortfolioData {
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
  holdings: PortfolioHoldingItem[];
  benchmark_comparison?: BenchmarkComparison | null;
  initial_regime?: string;
  current_regime?: string;
  risk_persona: string;
  horizon: string;
  created_at: string;
  as_of_date: string;
  is_demo?: boolean;
  alpha?: number;
  beta?: number;
  var_1d_pct?: number;
  target_drift_pct?: number;
  risk_metrics?: {
    syncStatus?: string;
    isLive?: boolean;
    sourceTag?: string;
    beta?: number;
    var1d?: number;
    maxSectorConcentration?: {
      sector: string;
      weightPct: number;
    };
    targetDriftPct?: number;
    targetDriftStatus?: "in_bounds" | "warning" | "breached";
  };
}

export type PortfolioHolding = PortfolioHoldingItem;
export type Portfolio = PortfolioData;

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

export interface CompoundingTrajectoryData {
  initial_lump_sum: number;
  monthly_sip: number;
  tenure_years: number;
  expected_return_pct: number;
  step_up_pct: number;
  annual_volatility_pct: number;
  yearly_trajectories: CompoundingYearlyPoint[];
  bank_fd_hurdle_value: number;
  alpha_vs_bank_fd: number;
}
