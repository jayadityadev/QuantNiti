import React from "react";
import {
  Briefcase,
  Wallet,
  Shield,
  Sparkles,
  ArrowRight,
  ChevronLeft,
} from "lucide-react";
import { AllocationDonut } from "./AllocationDonut";
import type { BasketRecommendationResponse, RupeeGrowthTier } from "../../api/types";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import { NOT_AVAILABLE, formatPercent, formatRupees, formatSignedPercent } from "../../utils/formatters";

export interface Step4ResultsOverviewProps {
  basket: BasketRecommendationResponse;
  onTrackInPortfolio: () => void;
  onBackToWizard: () => void;
  /** True while the activation request is in flight: the Track button is disabled */
  isTracking?: boolean;
  /** Replaces "Track in virtual paper portfolio" (a guest is asked to sign up instead) */
  trackLabel?: string;
  onSeeDeepDive?: () => void;
}


function scenarioDisplay(tier: RupeeGrowthTier): { value: string; returnLabel: string } {
  const pct = tier.expected_return_pct;
  return {
    value: formatRupees(tier.projected_value),
    returnLabel: formatSignedPercent(pct, 1),
  };
}

export const Step4ResultsOverview: React.FC<Step4ResultsOverviewProps> = ({
  basket,
  onTrackInPortfolio,
  onBackToWizard,
  isTracking = false,
  trackLabel = "Track in virtual paper portfolio",
  onSeeDeepDive,
}) => {
  const allocations = basket.allocations;
  const totalInvested = basket.total_invested;
  const cashBuffer = basket.unallocated_cash;
  const cashBufferPct = basket.cash_buffer_pct;
  const pessimistic = scenarioDisplay(basket.growth_projections.pessimistic);
  const baseCase = scenarioDisplay(basket.growth_projections.base);
  const optimistic = scenarioDisplay(basket.growth_projections.optimistic);

  return (
    <div className="space-y-6">
      {/* Header Context */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-xs font-display font-medium text-accent">
          <span>Results overview</span>
          <span className="px-2.5 py-0.5 rounded-input bg-accent-dim text-accent border border-accent/20">
            {basket.active_regime}
          </span>
        </div>
        <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
          Your optimized AI basket
        </h2>
        <p className="font-body text-xs sm:text-sm text-ink-muted">
          Curated across <span className="font-mono font-tabular">{allocations.length}</span> assets tailored to your{" "}
          {basket.risk_persona} persona and {basket.horizon} horizon.
        </p>
      </div>

      {/* Desktop 2-column split: Donut + Stat-Strip | Asset Allocations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Donut Chart & Overview (Zero nested bordered cards) */}
        <div className="lg:col-span-6 p-4 sm:p-6 rounded-card bg-[var(--bg-card)] border border-rule shadow-card flex flex-col items-center">
          <AllocationDonut allocations={allocations} totalInvested={totalInvested} />

          {/* Clean Unboxed Metric Stat-Strip */}
          <div className="w-full grid grid-cols-2 gap-4 mt-5 pt-4 border-t border-rule">
            <div className="text-left">
              <div className="flex items-center gap-1.5 font-display text-xs text-ink-muted mb-0.5">
                <Briefcase className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Invested</span>
              </div>
              <p className="font-mono font-tabular text-sm font-semibold text-ink">
                {formatRupees(totalInvested)}
              </p>
            </div>

            <div className="text-left">
              <div className="flex items-center gap-1.5 font-display text-xs text-ink-muted mb-0.5">
                <Wallet className="w-3.5 h-3.5 text-profit" aria-hidden="true" />
                <span>Cash buffer</span>
              </div>
              <p className="font-mono font-tabular text-sm font-semibold text-profit">
                {formatRupees(cashBuffer)} ({formatPercent(cashBufferPct, 1)})
              </p>
            </div>

            <div className="text-left">
              <div className="flex items-center gap-1.5 font-display text-xs text-ink-muted mb-0.5">
                <Shield className="w-3.5 h-3.5 text-loss" aria-hidden="true" />
                <span>CVaR (95%)</span>
              </div>
              <p className="font-mono font-tabular text-sm font-semibold text-loss">
                {basket.cvar_95_pct != null ? `${basket.cvar_95_pct}%` : NOT_AVAILABLE}
              </p>
            </div>

            <div className="text-left">
              <div className="flex items-center gap-1.5 font-display text-xs text-ink-muted mb-0.5">
                <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Div. ratio</span>
              </div>
              <p className="font-mono font-tabular text-sm font-semibold text-ink">
                {basket.diversification_ratio != null ? `${basket.diversification_ratio}x` : NOT_AVAILABLE}
              </p>
            </div>
          </div>
        </div>

        {/* Asset Allocations List */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xs font-semibold text-ink">
              Asset allocations (<span className="font-mono font-tabular">{allocations.length}</span>)
            </h3>
            <span className="font-body text-xs text-ink-muted">Whole shares bought · HRP target weight</span>
          </div>
          <div className="rounded-card bg-[var(--bg-card)] border border-rule shadow-card divide-y divide-rule max-h-80 overflow-y-auto">
            {allocations.map((item) => {
              // The weight is the HRP target; shares and rupees are what whole-share buying could fill.
              // They differ: a share dearer than its target buys none, and leftover cash goes to LIQUIDBEES.
              const targetPct = item.weight > 1 ? item.weight : item.weight * 100;
              const boughtPct = item.actual_weight * 100;
              const shares = item.shares;
              const allocatedAmt = item.allocated_amount;

              return (
                <div
                  key={item.symbol}
                  className="flex items-center justify-between px-3.5 py-3 hover:bg-paper-2 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center font-mono text-xs font-semibold text-accent shrink-0">
                      {item.symbol.substring(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-xs sm:text-sm font-semibold text-ink truncate">
                        {item.symbol}
                      </p>
                      <p className="font-body text-xs text-ink-muted">
                        {shares > 0 ? (
                          <>
                            Bought <span className="font-mono font-tabular">{shares}</span>{" "}
                            {shares === 1 ? "share" : "shares"},{" "}
                            <span className="font-mono font-tabular">{formatRupees(allocatedAmt)}</span> (
                            <span className="font-mono font-tabular">{formatPercent(boughtPct, 1)}</span>)
                          </>
                        ) : (
                          "No whole share bought"
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 ml-2">
                    {targetPct > 0 ? (
                      <>
                        <span className="font-mono font-tabular text-xs sm:text-sm font-semibold text-accent">
                          {formatPercent(targetPct, 1)}
                        </span>
                        <span className="block font-body text-[10px] text-ink-muted">target</span>
                      </>
                    ) : (
                      // LIQUIDBEES: not part of the HRP target, it holds the cash whole shares left over
                      <span className="block font-body text-[10px] text-ink-muted">Leftover cash</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3-Tier Probabilistic Rupee Growth Scenarios */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xs font-semibold text-ink">
            Probabilistic growth scenarios ({basket.horizon})
          </h3>
          <span className="font-body text-xs text-ink-muted">Quantile regression</span>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {/* Pessimistic Q10 */}
          <div className="p-3 rounded-card bg-[var(--bg-card)] border border-rule text-center">
            <span className="font-display text-xs font-medium text-loss block">
              Pessimistic (Q10)
            </span>
            <p className="font-mono font-tabular text-xs sm:text-sm font-semibold text-ink mt-1">
              {pessimistic.value}
            </p>
            <span className="font-mono font-tabular text-xs text-loss font-medium block">
              {pessimistic.returnLabel}
            </span>
          </div>

          {/* Base Q50 */}
          <div className="p-3 rounded-card bg-accent-dim border border-accent/40 text-center">
            <span className="font-display text-xs font-medium text-accent block">
              Base case (Q50)
            </span>
            <p className="font-mono font-tabular text-xs sm:text-sm font-semibold text-ink mt-1">
              {baseCase.value}
            </p>
            <span className="font-mono font-tabular text-xs text-profit font-semibold block">
              {baseCase.returnLabel}
            </span>
          </div>

          {/* Optimistic Q90 */}
          <div className="p-3 rounded-card bg-[var(--bg-card)] border border-rule text-center">
            <span className="font-display text-xs font-medium text-profit block">
              Optimistic (Q90)
            </span>
            <p className="font-mono font-tabular text-xs sm:text-sm font-semibold text-ink mt-1">
              {optimistic.value}
            </p>
            <span className="font-mono font-tabular text-xs text-profit font-medium block">
              {optimistic.returnLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-3 pt-2">
        <PrimaryButton
          fullWidth
          onClick={onTrackInPortfolio}
          loading={isTracking}
          icon={<Briefcase className="w-4 h-4" />}
        >
          {trackLabel}
        </PrimaryButton>

        <div className="flex items-center justify-between gap-3">
          <GhostButton onClick={onBackToWizard} icon={<ChevronLeft className="w-4 h-4" />}>
            Edit inputs
          </GhostButton>

          {onSeeDeepDive && (
            <GhostButton onClick={onSeeDeepDive} className="text-accent">
              <span>See deep dive</span>
              <ArrowRight className="w-4 h-4 ml-1 inline" />
            </GhostButton>
          )}
        </div>
      </div>
    </div>
  );
};
