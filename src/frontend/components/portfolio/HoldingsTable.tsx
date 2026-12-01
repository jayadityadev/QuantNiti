import React from "react";
import { TrendingUp, TrendingDown, Layers } from "lucide-react";
import { PortfolioHolding } from "./demoPortfolioData";
import {
  RiskProvenanceStatStrip,
  RiskProvenanceMetrics,
} from "./RiskProvenanceStatStrip";

export interface HoldingsTableProps {
  holdings: PortfolioHolding[];
  isDemo?: boolean;
  riskMetrics?: Partial<RiskProvenanceMetrics>;
}

export const HoldingsTable: React.FC<HoldingsTableProps> = ({
  holdings,
  isDemo = false,
  riskMetrics,
}) => {
  if (holdings.length === 0) {
    return (
      <div className="p-8 text-center space-y-3 rounded-card bg-[var(--bg-card)] border border-rule shadow-card">
        <div className="w-12 h-12 rounded-input bg-accent-dim text-accent flex items-center justify-center mx-auto">
          <Layers className="w-6 h-6" aria-hidden="true" />
        </div>
        <h4 className="text-sm font-display font-semibold text-ink">
          No holdings in this portfolio yet
        </h4>
        <p className="text-xs text-ink-muted max-w-xs mx-auto">
          Add assets or allocate an AI basket from the Grow tab to start tracking.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* High-density risk exposure and data provenance stat strip */}
      <RiskProvenanceStatStrip
        holdings={holdings}
        isDemo={isDemo}
        metrics={riskMetrics}
      />

      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-display font-semibold text-ink">
            Holdings and allocations (<span className="font-mono num">{holdings.length}</span>)
          </h3>
          {isDemo && (
            <span className="text-xs font-medium text-accent bg-accent-dim px-2.5 py-0.5 rounded-full">
              Simulated NIFTY 50
            </span>
          )}
        </div>
      </div>

      <div className="p-0 overflow-hidden rounded-card bg-[var(--bg-card)] border border-rule shadow-card">
        <div
          role="region"
          aria-label="Holdings and allocations"
          tabIndex={0}
          className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-rule bg-paper-2 text-ink-muted font-medium">
                <th scope="col" className="py-3 px-3 sm:px-4">Asset / Sector</th>
                <th scope="col" className="hidden sm:table-cell py-3 px-3 text-right">Allocation</th>
                <th scope="col" className="hidden sm:table-cell py-3 px-3 text-right">Qty &amp; Avg</th>
                <th scope="col" className="py-3 px-2.5 sm:px-3 text-right">LTP / 1D</th>
                <th scope="col" className="py-3 px-3 sm:px-4 text-right">Returns</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {holdings.map((holding) => {
                const is1DUp = holding.pnl_1d >= 0;
                const isTotalUp = holding.unrealized_pnl >= 0;
                const weightPct = (holding.weight * 100).toFixed(1);

                return (
                  <tr
                    key={holding.symbol}
                    className="hover:bg-paper-2 transition-colors duration-150"
                  >
                    {/* Symbol & Name/Sector */}
                    <td className="py-3.5 px-3 sm:px-4">
                      <div className="font-semibold text-ink text-sm font-mono">
                        {holding.symbol}
                      </div>
                      <div className="text-xs text-ink-muted line-clamp-1">
                        {holding.name || holding.sector}
                      </div>
                      <div className="sm:hidden text-[11px] text-ink-muted mt-0.5">
                        <span className="font-mono num font-medium text-ink">{weightPct}%</span> ·{" "}
                        <span className="font-mono num">{holding.shares}</span> sh
                      </div>
                    </td>

                    {/* Weight & Progress Bar */}
                    <td className="hidden sm:table-cell py-3.5 px-3 text-right">
                      <span className="font-semibold text-ink font-mono num">{weightPct}%</span>
                      <div className="w-16 h-1.5 bg-paper-3 rounded-full ml-auto mt-1.5 overflow-hidden">
                        <div
                          className="h-full bg-accent rounded-full"
                          style={{ width: `${Math.min(100, holding.weight * 100)}%` }}
                        />
                      </div>
                    </td>

                    {/* Quantity & Buy Price */}
                    <td className="hidden sm:table-cell py-3.5 px-3 text-right">
                      <div className="font-medium text-ink">
                        <span className="font-mono num">{holding.shares}</span> shares
                      </div>
                      <div className="text-xs text-ink-muted font-mono num">
                        @ ₹{(holding.buy_price ?? holding.avg_price ?? 0).toLocaleString("en-IN")}
                      </div>
                    </td>

                    {/* LTP and 1D Change */}
                    <td className="py-3.5 px-2.5 sm:px-3 text-right">
                      <div className="font-semibold text-ink font-mono num">
                        ₹{(holding.current_price ?? 0).toLocaleString("en-IN")}
                      </div>
                      <div
                        className={`inline-flex items-center gap-0.5 text-xs font-medium font-mono num ${
                          is1DUp ? "text-profit" : "text-loss"
                        }`}
                      >
                        {is1DUp ? (
                          <TrendingUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <TrendingDown className="w-3 h-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {is1DUp ? "+" : ""}
                          {(holding.pnl_1d_pct ?? holding.day_change_pct ?? 0).toFixed(2)}%
                        </span>
                      </div>
                    </td>

                    {/* Total Unrealized P&L */}
                    <td className="py-3.5 px-3 sm:px-4 text-right">
                      <div className="font-semibold text-ink font-mono num">
                        ₹{(holding.current_value ?? (holding.shares * (holding.current_price ?? 0))).toLocaleString("en-IN")}
                      </div>
                      <div
                        className={`text-xs font-medium font-mono num ${
                          isTotalUp ? "text-profit" : "text-loss"
                        }`}
                      >
                        {isTotalUp ? "+" : ""}₹
                        {Math.abs(holding.unrealized_pnl ?? holding.pnl ?? 0).toLocaleString("en-IN", {
                          maximumFractionDigits: 0,
                        })}{" "}
                        ({isTotalUp ? "+" : ""}
                        {(holding.unrealized_pnl_pct ?? holding.pnl_pct ?? 0).toFixed(1)}%)
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
