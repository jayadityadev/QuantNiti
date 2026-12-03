import React from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  BarChart3,
  ChevronLeft,
  Briefcase,
  Star,
  Users,
  Leaf,
  MessageSquarePlus,
} from "lucide-react";
import { GlassCard } from "../ui/GlassCard";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import { AsyncState } from "../ui/AsyncState";
import { getReviews } from "../../api/endpoints";
import type { BasketRecommendationResponse } from "../../api/types";
import { useApi } from "../../hooks/useApi";
import { useAppStore } from "../../store/useAppStore";
import { formatPercent } from "../../utils/formatters";

export interface Step5DeepDiveProps {
  basket: BasketRecommendationResponse;
  onBackToResults: () => void;
  onTrackInPortfolio: () => void;
  /** True while the activation request is in flight: the Track button is disabled */
  isTracking?: boolean;
}

export const Step5DeepDive: React.FC<Step5DeepDiveProps> = ({
  basket,
  onBackToResults,
  onTrackInPortfolio,
  isTracking = false,
}) => {
  const openModal = useAppStore((state) => state.openModal);
  const reviews = useApi((signal) => getReviews("basket", basket.basket_id, signal), [basket.basket_id]);

  const { trust_card: trustCard } = basket;
  const esgScore = basket.portfolio_esg_score;
  const esgBadge = basket.portfolio_esg_badge;
  const esgBreakdown = basket.portfolio_esg_breakdown;
  const benchmarks = basket.benchmark_comparisons;

  const pillar1Value = trustCard.regime_context.summary;
  const pillar2Value = trustCard.model_reliability.summary;
  const pillar3Value = trustCard.drawdown_guardrail.summary;
  const pillar4Value = trustCard.disintermediation_savings.summary;

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
          Trust & Intelligence Card
        </h2>
        <p className="font-body text-xs sm:text-sm text-ink-muted">
          Full algorithmic transparency, benchmark comparisons, and community legitimacy.
        </p>
      </div>

      {/* 1. ESG Conscience Score Card (zero nested bordered cards) */}
      <GlassCard className="p-5 space-y-4 bg-accent-dim border-accent/30">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-input bg-paper-2 flex items-center justify-center text-profit shrink-0">
              <Leaf className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-ink">ESG Conscience Score</h3>
              <p className="font-body text-xs text-ink-muted">
                Sustainability & Governance Rating
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full font-display text-xs font-bold bg-profit-dim text-profit whitespace-nowrap">
            {esgBadge}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-mono font-tabular text-3xl font-extrabold text-accent">
            {esgScore.toFixed(1)}
          </span>
          <span className="font-body text-xs text-ink-muted font-medium">
            / <span className="font-mono font-tabular">100</span> Overall Score
          </span>
        </div>

        {/* ESG Breakdown — flat elevated wells inside GlassCard, no nested border */}
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-accent/20">
          {Object.entries(esgBreakdown).map(([key, val]) => (
            <div key={key} className="text-center p-2.5 rounded-input bg-[var(--bg-card)]">
              <span className="font-display text-xs text-ink-muted font-medium capitalize block">
                {key.replace(/^esg_/i, "")}
              </span>
              <span className="font-mono font-tabular text-xs font-bold text-ink mt-0.5 block">
                {formatPercent(Number(val), 0)}
              </span>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* 2. 4-Pillar Explainable AI Trust Card */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
          <h3 className="font-display text-xs font-semibold text-ink">
            4-pillar explainable AI trust card
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Pillar 1 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 1: Regime suitability
            </span>
            <p className="font-display text-xs font-bold text-ink">{pillar1Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Factor tilts conditioned on macroeconomic volatility and price dispersion.
            </p>
          </div>

          {/* Pillar 2 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1.5">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 2: Directional hit rate
            </span>
            <p className="font-display text-xs font-bold text-ink">{pillar2Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Based on historical outperformance across identical market regimes.
            </p>
            <p className="font-body text-[11px] text-ink-2 leading-relaxed pt-1 border-t border-rule italic">
              &ldquo;In real equity forecasting, 55%–64% out-of-sample hit rate is realistic; &gt;75% usually indicates look-ahead leakage.&rdquo;{" "}
              <Link
                to="/architecture"
                className="not-italic font-display font-medium text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
              >
                Read methodology
              </Link>
            </p>
          </div>

          {/* Pillar 3 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 3: Stress drawdown limit
            </span>
            <p className="font-display text-xs font-bold text-ink">{pillar3Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Strict HRP asset clustering prevents single-sector contagion risks.
            </p>
          </div>

          {/* Pillar 4 */}
          <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-1">
            <span className="font-display text-xs font-medium text-accent">
              Pillar 4: Fee savings
            </span>
            <p className="font-display text-xs font-bold text-profit">{pillar4Value}</p>
            <p className="font-body text-xs text-ink-muted leading-relaxed">
              Zero distributor commission drag using direct low-cost ETF instruments.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Benchmark Comparison */}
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

      {/* 4. Community Reviews */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-accent" aria-hidden="true" />
            <h3 className="font-display text-xs font-semibold text-ink">
              Community reviews and legitimacy
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {reviews.data && reviews.data.summary.total_reviews > 0 && (
              <div className="flex items-center gap-1 font-mono font-tabular text-xs font-bold text-warning">
                <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{reviews.data.summary.average_rating.toFixed(1)}</span>
                <span className="text-ink-muted font-normal">({reviews.data.summary.total_reviews})</span>
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                openModal("review", {
                  targetType: "basket",
                  targetId: basket.basket_id,
                  onSuccess: reviews.refetch,
                })
              }
              className="flex items-center gap-1 px-2.5 py-1 rounded-input bg-accent-dim hover:bg-accent/15 active:bg-accent/20 text-accent font-display text-xs font-medium border border-accent/25 transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <MessageSquarePlus className="w-3 h-3" aria-hidden="true" />
              <span>Write</span>
            </button>
          </div>
        </div>

        {/* Reviews list */}
        <AsyncState
          loading={reviews.loading}
          error={reviews.error}
          onRetry={reviews.refetch}
          isEmpty={reviews.data?.reviews.length === 0}
          emptyTitle="No reviews for this basket yet"
          emptyMessage="Be the first to share your experience."
          compact
        >
          <div className="space-y-2">
            {reviews.data?.reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-3.5 rounded-card bg-paper-2 border border-rule space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-ink">{rev.user_name}</span>
                  <div className="flex items-center gap-0.5 text-warning">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3 h-3 fill-current" aria-hidden="true" />
                    ))}
                  </div>
                </div>
                {rev.verification_badge && (
                  <div className="inline-block px-2 py-0.5 rounded-input bg-profit-dim text-xs font-display font-medium text-profit">
                    {rev.verification_badge}
                  </div>
                )}
                {rev.title && (
                  <p className="font-display text-xs font-semibold text-accent">{rev.title}</p>
                )}
                <p className="font-body text-xs text-ink-muted leading-relaxed">{rev.review_text}</p>
              </div>
            ))}
          </div>
        </AsyncState>
      </div>

      {/* Action Footer */}
      <div className="space-y-3 pt-2">
        <PrimaryButton
          fullWidth
          onClick={onTrackInPortfolio}
          loading={isTracking}
          icon={<Briefcase className="w-4 h-4" />}
        >
          Track in Virtual Paper Portfolio
        </PrimaryButton>

        <GhostButton onClick={onBackToResults} icon={<ChevronLeft className="w-4 h-4" />}>
          Back to Results Overview
        </GhostButton>
      </div>
    </div>
  );
};
