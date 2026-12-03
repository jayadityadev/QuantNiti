import React from "react";
import { Leaf } from "lucide-react";
import { GlassCard } from "../ui/GlassCard";
import type { BasketRecommendationResponse } from "../../api/types";
import { formatPercent } from "../../utils/formatters";

export const EsgScoreCard: React.FC<{ basket: BasketRecommendationResponse }> = ({ basket }) => {
  const esgScore = basket.portfolio_esg_score;
  const esgBadge = basket.portfolio_esg_badge;
  const esgBreakdown = basket.portfolio_esg_breakdown;

  return (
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
  );
};
