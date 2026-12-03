import React from "react";
import type { BacktestResponse } from "../../api/types";
import { formatPercent, formatRupees } from "../../utils/formatters";

/** Strategy and benchmark equity as a small inline SVG, with the final equity and alpha over the benchmark. */
export const BacktestEquityChart: React.FC<{ result: BacktestResponse }> = ({ result }) => {
  const curve = result.equity_curve;
  const allVals = curve.flatMap((p) => [p.strategy_equity, p.benchmark_equity]);
  const maxVal = allVals.length > 0 ? Math.max(...allVals) : 100000;
  const minVal = allVals.length > 0 ? Math.min(...allVals) : 100000;
  const range = maxVal - minVal || 1;

  const stratPts = curve.map((p, i) => {
    const x = 10 + (i / Math.max(1, curve.length - 1)) * 380;
    const y = 100 - ((p.strategy_equity - minVal) / range) * 80;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const bmkPts = curve.map((p, i) => {
    const x = 10 + (i / Math.max(1, curve.length - 1)) * 380;
    const y = 100 - ((p.benchmark_equity - minVal) / range) * 80;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const stratLine = stratPts.length > 1 ? `M ${stratPts.join(" L ")}` : "M 10 90 L 390 30";
  const bmkLine = bmkPts.length > 1 ? `M ${bmkPts.join(" L ")}` : "M 10 90 L 390 60";
  const fillPath = stratPts.length > 1 ? `M ${stratPts.join(" L ")} L 390 110 L 10 110 Z` : "M 10 90 L 390 30 L 390 110 L 10 110 Z";
  const lastPt = stratPts.length > 0 ? stratPts[stratPts.length - 1].split(",") : ["390", "30"];

return (
    <div
      data-testid="backtest-equity-chart"
      className="p-4 rounded-card bg-paper-2"
    >
      <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-ink-muted mb-3">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" aria-hidden="true" />
            <span>
              Strategy Equity (
              <span className="font-mono num font-semibold text-ink">
                {formatRupees(result.metrics.final_equity, 3)}
              </span>
              )
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-ink-muted inline-block" aria-hidden="true" />
            <span>Benchmark</span>
          </span>
        </div>
        <span className="text-xs text-profit font-semibold">
          Alpha:{" "}
          <span className="font-mono num">
            {result.metrics.cagr >= result.metrics.benchmark_cagr ? "+" : ""}
            {formatPercent(result.metrics.cagr - result.metrics.benchmark_cagr, 1)}
          </span>
        </span>
      </div>

      {/* SVG Dynamic Chart */}
      <svg className="w-full h-36 overflow-visible" viewBox="0 0 400 120" aria-hidden="true">
        <defs>
          <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {/* Grid lines */}
        <line x1="0" y1="30" x2="400" y2="30" stroke="currentColor" strokeOpacity="0.08" />
        <line x1="0" y1="60" x2="400" y2="60" stroke="currentColor" strokeOpacity="0.08" />
        <line x1="0" y1="90" x2="400" y2="90" stroke="currentColor" strokeOpacity="0.08" />

        {/* Benchmark curve */}
        <path
          d={bmkLine}
          fill="none"
          stroke="var(--color-muted)"
          strokeWidth="2"
          strokeDasharray="4 3"
        />

        {/* Strategy fill */}
        <path
          d={fillPath}
          fill="url(#equityGrad)"
        />

        {/* Strategy dynamic curve */}
        <path
          d={stratLine}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
        />

        {/* End marker dot */}
        <circle cx={lastPt[0]} cy={lastPt[1]} r="4" fill="var(--color-accent)" />
      </svg>
    </div>
  );
};
