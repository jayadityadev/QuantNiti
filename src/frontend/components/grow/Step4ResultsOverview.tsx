import React from "react";
import {
  Briefcase,
  Wallet,
  Shield,
  Sparkles,
  ArrowRight,
  ChevronLeft,
} from "lucide-react";
import { AllocationDonut, AllocationItem } from "./AllocationDonut";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import { formatRupees } from "../../utils/formatters";

export interface GrowthTier {
  tier?: string;
  expected_return_pct?: number;
  projected_value?: number;
  projected_gain_rupees?: number;
  return_pct?: number;
  final_value?: number;
}

export interface GrowthProjections {
  capital?: number;
  horizon?: string;
  optimistic?: GrowthTier;
  base?: GrowthTier;
  pessimistic?: GrowthTier;
  optimistic_q90?: GrowthTier;
  base_q50?: GrowthTier;
  pessimistic_q10?: GrowthTier;
  max_stress_drawdown_pct?: number;
  max_stress_drawdown_rupees?: number;
}

export interface TrustCard {
  pillar_1_regime_suitability?: string;
  pillar_2_hit_rate?: string;
  pillar_3_drawdown?: string;
  pillar_4_fee_savings?: string;
  regime_context?: { regime?: string; confidence?: number; summary?: string };
  model_reliability?: { backtested_hit_rate_pct?: number; lookback_years?: number; summary?: string };
  drawdown_guardrail?: { max_drawdown_limit_pct?: number; stress_loss_rupees?: number; summary?: string };
  disintermediation_savings?: {
    commission_fee_pct?: number;
    traditional_fee_pct?: number;
    estimated_annual_savings_rupees?: number;
    summary?: string;
  };
}

export interface BenchmarkComparison {
  name: string;
  return_pct?: number;
  projected_return_pct?: number;
  projected_value?: number;
  projected_gain_rupees?: number;
  label?: string;
  summary?: string;
  drawdown_risk_label?: string;
  highlight?: boolean;
}

export interface BasketHoldingRef {
  symbol: string;
  shares: number;
  weight: number;
}

export interface GrowBasketResponse {
  id?: string;
  basket_id: string;
  capital: number;
  horizon: string;
  risk_persona: string;
  active_regime?: string;
  created_at?: string;
  total_invested?: number;
  unallocated_cash?: number;
  cash_buffer_rupees?: number;
  cash_buffer?: number;
  cash_buffer_pct?: number;
  cvar_95_pct?: number;
  diversification_ratio?: number;
  portfolio_esg_score?: number;
  portfolio_esg_badge?: string;
  portfolio_esg_breakdown?: Record<string, number>;
  allocations?: AllocationItem[];
  assets?: AllocationItem[];
  holdings?: BasketHoldingRef[];
  growth_projections?: GrowthProjections;
  trust_card?: TrustCard;
  benchmark_comparisons?: BenchmarkComparison[];
}

export interface Step4ResultsOverviewProps {
  basket: GrowBasketResponse;
  growth?: GrowthProjections;
  onTrackInPortfolio: () => void;
  onBackToWizard: () => void;
  onSeeDeepDive?: () => void;
}

function resolveScenarioDisplay(
  primary: GrowthTier | undefined,
  legacy: GrowthTier | undefined,
  fallbackValue: number,
  fallbackReturnPct: number
): { value: string; returnLabel: string } {
  const tier = primary ?? legacy;
  const rawValue = tier?.projected_value ?? tier?.final_value ?? fallbackValue;
  const rawPct = tier?.expected_return_pct ?? tier?.return_pct ?? fallbackReturnPct;
  const prefix = rawPct > 0 ? "+" : "";
  return {
    value: formatRupees(rawValue),
    returnLabel: `${prefix}${rawPct.toFixed(1)}%`,
  };
}

export const Step4ResultsOverview: React.FC<Step4ResultsOverviewProps> = ({
  basket,
  growth: externalGrowth,
  onTrackInPortfolio,
  onBackToWizard,
  onSeeDeepDive,
}) => {
  const growth = externalGrowth ?? basket.growth_projections ?? {};
  const allocations = basket.allocations ?? basket.assets ?? [];
  const totalInvested =
    basket.total_invested ??
    allocations.reduce(
      (sum, item) => sum + (item.allocated_amount ?? item.target_amount ?? 0),
      0
    );
  const cashBuffer =
    basket.cash_buffer_rupees ??
    basket.cash_buffer ??
    basket.unallocated_cash ??
    (basket.capital ? basket.capital - totalInvested : 0);
  const cashBufferPct =
    basket.cash_buffer_pct ??
    (basket.capital > 0 ? (cashBuffer / basket.capital) * 100 : 0);

  const capitalBase = basket.capital || 100000;
  const pessimistic = resolveScenarioDisplay(
    growth.pessimistic,
    growth.pessimistic_q10,
    capitalBase * 0.96,
    -4.0
  );
  const baseCase = resolveScenarioDisplay(
    growth.base,
    growth.base_q50,
    capitalBase * 1.08,
    8.2
  );
  const optimistic = resolveScenarioDisplay(
    growth.optimistic,
    growth.optimistic_q90,
    capitalBase * 1.16,
    16.5
  );

  return (
    <div className="space-y-6">
      {/* Header Context */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-xs font-display font-medium text-accent">
          <span>Results overview</span>
          <span className="px-2.5 py-0.5 rounded-input bg-accent-dim text-accent border border-accent/20">
            {basket.active_regime || "Low-volatility bull"}
          </span>
        </div>
        <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
          Your optimized AI basket
        </h2>
        <p className="font-body text-xs sm:text-sm text-ink-muted">
          Curated across <span className="font-mono font-tabular">{allocations.length}</span> assets tailored to your{" "}
          {basket.risk_persona || "Balanced"} persona and {basket.horizon || "6M"} horizon.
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
                {formatRupees(cashBuffer)} ({cashBufferPct.toFixed(1)}%)
              </p>
            </div>

            <div className="text-left">
              <div className="flex items-center gap-1.5 font-display text-xs text-ink-muted mb-0.5">
                <Shield className="w-3.5 h-3.5 text-loss" aria-hidden="true" />
                <span>CVaR (95%)</span>
              </div>
              <p className="font-mono font-tabular text-sm font-semibold text-loss">
                {basket.cvar_95_pct !== undefined ? `${basket.cvar_95_pct}%` : "14.2%"}
              </p>
            </div>

            <div className="text-left">
              <div className="flex items-center gap-1.5 font-display text-xs text-ink-muted mb-0.5">
                <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Div. ratio</span>
              </div>
              <p className="font-mono font-tabular text-sm font-semibold text-ink">
                {basket.diversification_ratio !== undefined ? `${basket.diversification_ratio}x` : "1.85x"}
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
            <span className="font-body text-xs text-ink-muted">HRP weights</span>
          </div>
          <div className="rounded-card bg-[var(--bg-card)] border border-rule shadow-card divide-y divide-rule max-h-80 overflow-y-auto">
            {allocations.map((item, index) => {
              const weightPct = item.weight > 1 ? item.weight : item.weight * 100;
              const shares = item.shares ?? item.shares_approx ?? 0;
              const allocatedAmt = item.allocated_amount ?? item.target_amount ?? 0;

              return (
                <div
                  key={item.symbol || index}
                  className="flex items-center justify-between px-3.5 py-3 hover:bg-paper-2 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center font-mono text-xs font-semibold text-accent shrink-0">
                      {item.symbol?.substring(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-xs sm:text-sm font-semibold text-ink truncate">
                        {item.symbol}
                      </p>
                      <p className="font-body text-xs text-ink-muted">
                        {shares > 0 ? (
                          <>
                            <span className="font-mono font-tabular">{shares}</span> shares,{" "}
                          </>
                        ) : null}
                        <span className="font-mono font-tabular">{formatRupees(allocatedAmt)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 ml-2">
                    <span className="font-mono font-tabular text-xs sm:text-sm font-semibold text-accent">
                      {weightPct.toFixed(1)}%
                    </span>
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
            Probabilistic growth scenarios ({basket.horizon || "6M"})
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
          icon={<Briefcase className="w-4 h-4" />}
        >
          Track in virtual paper portfolio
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
