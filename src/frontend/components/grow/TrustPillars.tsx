import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import type { BasketRecommendationResponse } from "../../api/types";

export const TrustPillars: React.FC<{ trustCard: BasketRecommendationResponse["trust_card"] }> = ({ trustCard }) => {
  const pillar1Value = trustCard.regime_context.summary;
  const pillar2Value = trustCard.model_reliability.summary;
  const pillar3Value = trustCard.drawdown_guardrail.summary;
  const pillar4Value = trustCard.disintermediation_savings.summary;

  return (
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
  );
};
