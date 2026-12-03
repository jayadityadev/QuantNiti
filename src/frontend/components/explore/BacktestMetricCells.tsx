import React from "react";
import type { BacktestResponse } from "../../api/types";
import { formatPercent } from "../../utils/formatters";

export const BacktestMetricCells: React.FC<{ metrics: BacktestResponse["metrics"] }> = ({ metrics }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      <div className="p-3 rounded-input bg-paper-2">
        <span className="text-xs font-medium text-ink-muted block">
          Total return
        </span>
        <div className="text-base font-semibold text-profit mt-0.5 font-mono num">
          {metrics.total_return_pct >= 0 ? "+" : ""}{formatPercent(metrics.total_return_pct, 1)}
        </div>
        <span className="text-xs text-ink-muted">
          vs Bmk <span className="font-mono num">{metrics.benchmark_total_return_pct >= 0 ? "+" : ""}{formatPercent(metrics.benchmark_total_return_pct, 1)}</span>
        </span>
      </div>

      <div className="p-3 rounded-input bg-paper-2">
        <span className="text-xs font-medium text-ink-muted block">
          Sharpe ratio
        </span>
        <div className="text-base font-semibold text-accent mt-0.5 font-mono num">
          {metrics.sharpe_ratio.toFixed(2)}
        </div>
        <span className="text-xs text-ink-muted">Risk-adjusted</span>
      </div>

      <div className="p-3 rounded-input bg-paper-2">
        <span className="text-xs font-medium text-ink-muted block">
          Max drawdown
        </span>
        <div className="text-base font-semibold text-loss mt-0.5 font-mono num">
          {formatPercent(metrics.max_drawdown_pct, 1)}
        </div>
        <span className="text-xs text-ink-muted">Peak stress</span>
      </div>

      <div className="p-3 rounded-input bg-paper-2">
        <span className="text-xs font-medium text-ink-muted block">
          Win rate
        </span>
        <div className="text-base font-semibold text-ink mt-0.5 font-mono num">
          {formatPercent(metrics.win_rate_pct, 0)}
        </div>
        <span className="text-xs text-ink-muted">
          <span className="font-mono num">{metrics.winning_trades}</span>W /{" "}
          <span className="font-mono num">{metrics.losing_trades}</span>L
        </span>
      </div>
    </div>
  );
};
