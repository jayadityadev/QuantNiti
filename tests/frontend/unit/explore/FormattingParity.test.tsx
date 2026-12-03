import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { BacktestMetricCells } from "../../../../src/frontend/components/explore/BacktestMetricCells";
import { BacktestEquityChart } from "../../../../src/frontend/components/explore/BacktestEquityChart";
import { RegimeAttributionTable } from "../../../../src/frontend/components/explore/RegimeAttributionTable";
import { HoldingsTable } from "../../../../src/frontend/components/portfolio/HoldingsTable";
import { DEMO_HOLDINGS } from "../../../../src/frontend/components/portfolio/demoPortfolioData";
import type { BacktestResponse } from "../../../../src/frontend/api/types";

// The shared formatters must not change what these screens showed before they adopted them
const metrics = {
  total_return_pct: 0,
  benchmark_total_return_pct: 0,
  sharpe_ratio: 1,
  max_drawdown_pct: -5,
  win_rate_pct: 50,
  winning_trades: 1,
  losing_trades: 1,
  total_trades: 2,
  cagr: 10,
  benchmark_cagr: 8,
  final_equity: 123456.78,
} as unknown as BacktestResponse["metrics"];

describe("formatting kept from before the shared formatters", () => {
  it("a zero backtest return still reads +0.0%", () => {
    render(<BacktestMetricCells metrics={metrics} />);
    expect(screen.getAllByText("+0.0%")).toHaveLength(2);
  });

  it("a zero regime return still reads +0.0%", () => {
    const rows = [{ regime: "Bull", days_count: 3, strategy_return_pct: 0, sharpe_ratio: 1, max_drawdown_pct: -1, win_rate_pct: 50 }];
    render(<RegimeAttributionTable rows={rows as unknown as BacktestResponse["regime_breakdown"]} />);
    expect(screen.getByText("+0.0%")).toBeInTheDocument();
  });

  it("final equity keeps its paise", () => {
    render(<BacktestEquityChart result={{ metrics, equity_curve: [] } as unknown as BacktestResponse} />);
    expect(screen.getByText("₹1,23,456.78")).toBeInTheDocument();
  });

  it("holding prices keep a third decimal", () => {
    const holding = { ...DEMO_HOLDINGS[0], current_price: 1234.567, current_value: 1234.567, shares: 1 };
    render(<HoldingsTable holdings={[holding]} />);
    expect(screen.getAllByText("₹1,234.567").length).toBeGreaterThan(0);
  });
});
