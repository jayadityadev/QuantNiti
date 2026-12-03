import React from "react";
import { Briefcase, ChevronLeft } from "lucide-react";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import type { BasketRecommendationResponse } from "../../api/types";
import { EsgScoreCard } from "./EsgScoreCard";
import { TrustPillars } from "./TrustPillars";
import { BenchmarkComparison } from "./BenchmarkComparison";
import { BasketReviews } from "./BasketReviews";

export interface Step5DeepDiveProps {
  basket: BasketRecommendationResponse;
  onBackToResults: () => void;
  onTrackInPortfolio: () => void;
  /** True while the activation request is in flight: the Track button is disabled */
  isTracking?: boolean;
  /** Replaces "Track in Virtual Paper Portfolio" (a guest is asked to sign up instead) */
  trackLabel?: string;
}

export const Step5DeepDive: React.FC<Step5DeepDiveProps> = ({
  basket,
  onBackToResults,
  onTrackInPortfolio,
  isTracking = false,
  trackLabel = "Track in Virtual Paper Portfolio",
}) => {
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

      <EsgScoreCard basket={basket} />

      <TrustPillars trustCard={basket.trust_card} />

      <BenchmarkComparison basket={basket} />

      <BasketReviews basketId={basket.basket_id} />

      {/* Action Footer */}
      <div className="space-y-3 pt-2">
        <PrimaryButton
          fullWidth
          onClick={onTrackInPortfolio}
          loading={isTracking}
          icon={<Briefcase className="w-4 h-4" />}
        >
          {trackLabel}
        </PrimaryButton>

        <GhostButton onClick={onBackToResults} icon={<ChevronLeft className="w-4 h-4" />}>
          Back to Results Overview
        </GhostButton>
      </div>
    </div>
  );
};
