import React from "react";
import { Link } from "react-router-dom";
import { Sparkles, Compass, TrendingUp, PieChart, ArrowUpRight } from "lucide-react";
import { GlassCard, PrimaryButton, GhostButton, AnimatedNumber } from "../ui";
import { useAppStore, selectActivePortfolio } from "../../store/useAppStore";
import { NOT_AVAILABLE, formatIndianNumber, formatPercent, formatRupees } from "../../utils/formatters";

export interface AdaptiveHomeCardProps {
  className?: string;
}

export const AdaptiveHomeCard: React.FC<AdaptiveHomeCardProps> = ({ className = "" }) => {
  const activePortfolio = useAppStore(selectActivePortfolio);

  if (activePortfolio) {
    // Returning user with active portfolio -> PortfolioSnapshot
    const totalPnl = activePortfolio.total_pnl;
    const isOverallPositive = totalPnl >= 0;
    const dayPnl = activePortfolio.pnl_1d;
    const isDayPositive = dayPnl >= 0;
    const alpha = activePortfolio.benchmark_comparison?.alpha_vs_nifty;
    const isAlphaPositive = (alpha ?? 0) >= 0;

    return (
      <GlassCard
        data-testid="portfolio-snapshot-card"
        className={`p-5 flex flex-col gap-4 ${className}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
              <PieChart className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
                Portfolio Snapshot
              </h3>
              <span className="font-body text-xs text-ink-muted block truncate">
                {activePortfolio.name}
              </span>
            </div>
          </div>

          <Link
            to="/portfolio"
            className="text-xs font-display font-medium text-accent hover:underline active:opacity-80 flex items-center gap-0.5 rounded-input px-1.5 py-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span>Manage</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Total Value */}
        <div className="flex flex-col">
          <span className="font-body text-xs font-medium text-ink-muted">
            Total current value
          </span>
          <span className="text-2xl font-bold font-mono font-tabular tracking-tight text-ink">
            ₹
            <AnimatedNumber
              value={activePortfolio.current_value}
              formatter={(v) => formatIndianNumber(v)}
            />
          </span>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-rule">
          {/* 1D P&L */}
          <div className="flex flex-col gap-0.5">
            <span className="font-body text-xs font-medium text-ink-muted">1D P&L</span>
            <span
              className={`text-xs font-semibold font-mono font-tabular flex items-center gap-0.5 ${
                isDayPositive ? "text-profit" : "text-loss"
              }`}
            >
              {isDayPositive ? "+" : ""}{formatRupees(dayPnl)}
            </span>
            <span
              className={`text-xs font-mono font-tabular ${
                isDayPositive ? "text-profit" : "text-loss"
              }`}
            >
              {isDayPositive ? "+" : ""}
              {formatPercent(activePortfolio.pnl_1d_pct, 1)}
            </span>
          </div>

          {/* Overall P&L */}
          <div className="flex flex-col gap-0.5">
            <span className="font-body text-xs font-medium text-ink-muted">Overall P&L</span>
            <span
              className={`text-xs font-semibold font-mono font-tabular flex items-center gap-0.5 ${
                isOverallPositive ? "text-profit" : "text-loss"
              }`}
            >
              {isOverallPositive ? "+" : ""}
              {formatRupees(totalPnl)}
            </span>
            <span
              className={`text-xs font-mono font-tabular ${
                isOverallPositive ? "text-profit" : "text-loss"
              }`}
            >
              {isOverallPositive ? "+" : ""}
              {formatPercent(activePortfolio.total_pnl_pct, 1)}
            </span>
          </div>

          {/* Alpha vs NIFTY */}
          <div className="flex flex-col gap-0.5">
            <span className="font-body text-xs font-medium text-ink-muted">Alpha vs NIFTY</span>
            {alpha === undefined ? (
              <span className="text-xs font-body text-ink-muted">{NOT_AVAILABLE}</span>
            ) : (
              <>
                <span
                  className={`text-xs font-semibold font-mono font-tabular flex items-center gap-0.5 ${
                    isAlphaPositive ? "text-profit" : "text-loss"
                  }`}
                >
                  {isAlphaPositive ? "+" : ""}
                  {formatPercent(alpha, 1)}
                </span>
                <span className="font-body text-xs text-ink-muted">Excess Return</span>
              </>
            )}
          </div>
        </div>
      </GlassCard>
    );
  }

  // New user with no portfolio -> OnboardingCard
  return (
    <GlassCard
      data-testid="onboarding-card"
      className={`p-6 flex flex-col gap-4 ${className}`}
    >
      <div className="flex items-center gap-2 text-accent">
        <Sparkles className="w-4 h-4 text-accent shrink-0" />
        <span className="font-body text-xs font-medium">
          New investor journey
        </span>
      </div>

      <div>
        <h2 className="font-display text-xl font-bold tracking-tight text-ink">
          Start Your Investment Journey
        </h2>
        <p className="font-body text-sm text-ink-muted mt-1.5 leading-relaxed">
          Experience algorithmic risk-weighted portfolio construction. Build virtual paper baskets with zero real capital risk.
        </p>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <Link to="/grow" className="flex-1 rounded-input focus-visible:outline-none">
          <PrimaryButton fullWidth icon={<TrendingUp className="w-4 h-4" />}>
            Build Basket
          </PrimaryButton>
        </Link>
        <Link to="/explore" className="flex-1 rounded-input focus-visible:outline-none">
          <GhostButton
            fullWidth
            className="!border-rule text-ink hover:bg-paper-2 active:bg-paper-3"
            icon={<Compass className="w-4 h-4" />}
          >
            Explore Stocks
          </GhostButton>
        </Link>
      </div>
    </GlassCard>
  );
};
