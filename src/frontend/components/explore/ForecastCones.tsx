import React from "react";
import { Sparkles } from "lucide-react";
import type { StockIntelligenceProfile } from "../../api/types";
import { formatPercent } from "../../utils/formatters";

export const ForecastCones: React.FC<{ forecast: StockIntelligenceProfile["forecast"] }> = ({ forecast }) => {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2.5">
        <Sparkles className="w-4 h-4 text-accent" />
        <h4 className="font-display text-sm font-semibold text-ink">
          Forecast return cones
        </h4>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-[repeat(4,minmax(0,1fr))] gap-2.5">
        {[
          { label: "1 Month", cone: forecast.m1 },
          { label: "3 Months", cone: forecast.m3 },
          { label: "6 Months", cone: forecast.m6 },
          { label: "12 Months", cone: forecast.m12 },
        ].map((item) => (
          <div
            key={item.label}
            className="p-3 rounded-input bg-paper-2 flex flex-col justify-between"
          >
            <span className="text-xs font-medium text-ink-muted">
              {item.label}
            </span>
            <div className="my-1.5">
              <span className="text-sm font-bold text-accent font-mono num">
                {item.cone.base_pct >= 0 ? "+" : ""}
                {formatPercent(item.cone.base_pct, 1)}
              </span>
              <div className="text-[11px] text-ink-muted font-mono num">
                ₹{item.cone.base_price.toFixed(0)}
              </div>
            </div>
            <div className="text-xs text-ink-muted flex justify-between border-t border-rule pt-1.5 font-mono num">
              <span>{formatPercent(item.cone.pessimistic_pct, 0)}</span>
              <span className="text-profit font-semibold">
                {item.cone.optimistic_pct >= 0 ? "+" : ""}
                {formatPercent(item.cone.optimistic_pct, 0)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
