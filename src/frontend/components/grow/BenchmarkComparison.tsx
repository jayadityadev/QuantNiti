import React from "react";
import { BarChart3 } from "lucide-react";
import type { BasketRecommendationResponse } from "../../api/types";
import { formatPercent } from "../../utils/formatters";

export const BenchmarkComparison: React.FC<{ basket: BasketRecommendationResponse }> = ({ basket }) => {
  const benchmarks = basket.benchmark_comparisons;

  return (
  <div className="space-y-3">
    <div className="flex items-center gap-2">
      <BarChart3 className="w-4 h-4 text-accent" aria-hidden="true" />
      <h3 className="font-display text-xs font-semibold text-ink">
        Benchmark comparison ({basket.horizon})
      </h3>
    </div>

    <div className="space-y-2">
      {benchmarks.map((bm) => {
        const isHighlight = bm.name.includes("AI Optimized");
        const pct = bm.projected_return_pct;
        const subtitle = bm.drawdown_risk_label;
        return (
          <div
            key={bm.name}
            className={`flex items-center justify-between p-3 rounded-card border ${
              isHighlight
                ? "bg-accent-dim border-accent/40 text-ink"
                : "bg-paper-2 border-rule text-ink"
            }`}
          >
            <div>
              <p className="font-display text-xs font-semibold text-ink">{bm.name}</p>
              {subtitle && (
                <p className="font-body text-xs text-ink-muted">{subtitle}</p>
              )}
            </div>
            <div className="text-right">
              <span
                className={`font-mono font-tabular font-bold ${
                  isHighlight ? "text-profit text-sm" : "text-ink-muted text-xs"
                }`}
              >
                {pct >= 0 ? "+" : ""}
                {formatPercent(pct, 1)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  </div>
  );
};
