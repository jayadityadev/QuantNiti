import React from "react";
import { Activity } from "lucide-react";
import type { StockIntelligenceProfile } from "../../api/types";
import { formatPercent } from "../../utils/formatters";

export const FactorSnapshot: React.FC<{ factors: StockIntelligenceProfile["factors"] }> = ({ factors }) => {
  const rsiLabel = factors.rsi_14 > 70 ? "Overbought" : factors.rsi_14 < 30 ? "Oversold" : "Neutral";
  const macdHist = factors.macd_hist;

  return (
    <div>
      <div className="flex items-center gap-2 mb-2.5">
        <Activity className="w-4 h-4 text-accent" />
        <h4 className="font-display text-sm font-semibold text-ink">
          Technical factor snapshot
        </h4>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-[repeat(3,minmax(0,1fr))] gap-2.5">
        <div className="p-3 rounded-input bg-paper-2">
          <span className="text-xs text-ink-muted font-medium">
            RSI (14D)
          </span>
          <div className="text-base font-bold text-ink mt-0.5 font-mono num">
            {factors.rsi_14.toFixed(1)}
          </div>
          <span className="text-xs text-ink-muted">{rsiLabel}</span>
        </div>

        <div className="p-3 rounded-input bg-paper-2">
          <span className="text-xs text-ink-muted font-medium">
            MACD Hist
          </span>
          <div
            className={`text-base font-bold mt-0.5 font-mono num ${
              macdHist >= 0 ? "text-profit" : "text-loss"
            }`}
          >
            {macdHist > 0 ? "+" : ""}
            {factors.macd_hist.toFixed(2)}
          </div>
          <span className="text-xs text-ink-muted">Momentum spread</span>
        </div>

        <div className="p-3 rounded-input bg-paper-2">
          <span className="text-xs text-ink-muted font-medium">
            Beta (1Y)
          </span>
          <div className="text-base font-bold text-ink mt-0.5 font-mono num">
            {factors.beta.toFixed(2)}
          </div>
          <span className="text-xs text-ink-muted">vs NIFTY 50</span>
        </div>

        <div className="p-3 rounded-input bg-paper-2">
          <span className="text-xs text-ink-muted font-medium">
            Alpha (Ann)
          </span>
          {(() => {
            const rawAlpha = factors.alpha_annualized;
            const normalizedAlpha = Math.abs(rawAlpha) < 0.05 ? 0 : rawAlpha;
            const isPos = normalizedAlpha >= 0;
            return (
              <div
                className={`text-base font-bold mt-0.5 font-mono num ${
                  isPos ? "text-accent" : "text-loss"
                }`}
              >
                {isPos ? "+" : "-"}
                {formatPercent(Math.abs(normalizedAlpha), 1)}
              </div>
            );
          })()}
          <span className="text-xs text-ink-muted">Excess return</span>
        </div>

        <div className="p-3 rounded-input bg-paper-2">
          <span className="text-xs text-ink-muted font-medium">
            Realized Vol
          </span>
          <div className="text-base font-bold text-ink mt-0.5 font-mono num">
            {formatPercent(factors.realized_vol_30d, 1)}
          </div>
          <span className="text-xs text-ink-muted">30-day annualized</span>
        </div>

        <div className="p-3 rounded-input bg-paper-2">
          <span className="text-xs text-ink-muted font-medium">
            Max Drawdown
          </span>
          <div className="text-base font-bold text-loss mt-0.5 font-mono num">
            {formatPercent(factors.max_drawdown_1y, 1)}
          </div>
          <span className="text-xs text-ink-muted">1-Year peak-to-trough</span>
        </div>
      </div>
    </div>
  );
};
