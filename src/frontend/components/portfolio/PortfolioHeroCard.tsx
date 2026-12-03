import React from "react";
import { TrendingUp, TrendingDown, Sparkles } from "lucide-react";
import { Portfolio } from "./demoPortfolioData";
import { useMarketClock } from "../../hooks/useMarketClock";

export interface PortfolioHeroCardProps {
  portfolio: Portfolio;
  isDemo?: boolean;
  className?: string;
}

export const PortfolioHeroCard: React.FC<PortfolioHeroCardProps> = ({
  portfolio,
  isDemo = false,
  className = "",
}) => {
  const is1DPositive = (portfolio.pnl_1d ?? 0) >= 0;
  const isTotalPositive = (portfolio.total_pnl ?? 0) >= 0;
  const alpha = portfolio.benchmark_comparison?.alpha_vs_nifty ?? null;
  const isAlphaPositive = (alpha ?? 0) >= 0;
  // The same LIVE state the header and sidebar show: a real tick under 15 s old during market hours
  const isStreaming = useMarketClock().state === "LIVE";

  return (
    <section
      aria-label="Portfolio valuation summary"
      className={`p-5 sm:p-6 rounded-card bg-[var(--bg-card)] border border-rule shadow-card flex flex-col justify-between gap-5 relative overflow-hidden ${className}`}
    >
      {/* Top Banner/Header within card */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-medium text-ink-muted font-body">
              Current value
            </h2>
            {isDemo ? (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-warning-subtle text-warning inline-flex items-center gap-1 whitespace-nowrap">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                Demo preview
              </span>
            ) : isStreaming ? (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-profit-dim text-profit inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-profit shrink-0" aria-hidden="true" />
                Live stream
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-paper-3 text-ink-muted whitespace-nowrap">
                Not live
              </span>
            )}
          </div>
          <div className="text-3xl sm:text-4xl font-display font-semibold tracking-tight text-ink mt-1.5 font-mono num">
            ₹{portfolio.current_value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </div>
        </div>

        {/* Alpha Badge */}
        <div className="text-right shrink-0">
          <span className="text-xs text-ink-muted block font-medium">
            Alpha vs NIFTY
          </span>
          {alpha === null ? (
            <span className="inline-flex text-xs font-semibold px-2.5 py-0.5 rounded-full mt-1.5 bg-paper-3 text-ink-muted">
              Not available
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-semibold px-2.5 py-0.5 rounded-full mt-1.5 font-mono num ${
                isAlphaPositive
                  ? "bg-profit-dim text-profit"
                  : "bg-loss-dim text-loss"
              }`}
            >
              {isAlphaPositive ? "+" : ""}
              {alpha.toFixed(2)}%
            </span>
          )}
        </div>
      </div>

      {/* Dual Return Metrics & Capital Breakdown */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-4 pt-4 border-t border-rule">
        {/* 1D Returns */}
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-ink-muted font-medium block">
            1D returns
          </span>
          <div
            className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-semibold font-mono num ${
              is1DPositive ? "text-profit" : "text-loss"
            }`}
          >
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              {is1DPositive ? (
                <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {is1DPositive ? "+" : "-"}₹
                {Math.abs(portfolio.pnl_1d ?? 0).toLocaleString("en-IN", {
                  maximumFractionDigits: 2,
                })}
              </span>
            </span>
            <span className="text-xs opacity-90 whitespace-nowrap">
              ({is1DPositive ? "+" : "-"}
              {Math.abs(portfolio.pnl_1d_pct ?? 0).toFixed(2)}%)
            </span>
          </div>
        </div>

        {/* Total Returns */}
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-ink-muted font-medium block">
            Total returns
          </span>
          <div
            className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-semibold font-mono num ${
              isTotalPositive ? "text-profit" : "text-loss"
            }`}
          >
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              {isTotalPositive ? (
                <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isTotalPositive ? "+" : "-"}₹
                {Math.abs(portfolio.total_pnl ?? 0).toLocaleString("en-IN", {
                  maximumFractionDigits: 2,
                })}
              </span>
            </span>
            <span className="text-xs opacity-90 whitespace-nowrap">
              ({isTotalPositive ? "+" : "-"}
              {Math.abs(portfolio.total_pnl_pct ?? 0).toFixed(2)}%)
            </span>
          </div>
        </div>

        {/* Invested Capital */}
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-ink-muted font-medium block">
            Invested capital
          </span>
          <span className="text-sm font-semibold text-ink font-mono num block truncate">
            ₹{portfolio.invested_capital.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </span>
        </div>

        {/* Cash Reserve */}
        <div className="min-w-0 space-y-1">
          <span className="text-xs text-ink-muted font-medium block">
            Cash buffer
          </span>
          <span className="text-sm font-semibold text-accent font-mono num block truncate">
            ₹{portfolio.cash.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </span>
        </div>
      </div>
    </section>
  );
};
