import React from "react";
import { Sparkles, ArrowRight, TrendingUp } from "lucide-react";
import { PortfolioHeroCard } from "./PortfolioHeroCard";
import { HoldingsTable } from "./HoldingsTable";
import { CompoundingTrajectoryChart } from "./CompoundingTrajectoryChart";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GlassCard } from "../ui/GlassCard";
import {
  getDemoPortfolio,
  getDemoCompoundingTrajectory,
} from "./demoPortfolioData";

interface DemoPortfolioProps {
  onNavigateToGrow: () => void;
}

export const DemoPortfolio: React.FC<DemoPortfolioProps> = ({
  onNavigateToGrow,
}) => {
  const demoPortfolio = getDemoPortfolio();
  const demoTrajectory = getDemoCompoundingTrajectory(demoPortfolio.current_value);

  return (
    <div className="space-y-5">
      {/* 1. Prominent persistent visual banner */}
      <GlassCard className="p-4 sm:p-5 bg-accent-dim border-accent/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-input bg-accent/15 flex items-center justify-center text-accent shrink-0">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-display font-semibold text-ink">
                This is a demo portfolio
              </h3>
              <p className="text-xs text-ink-2">
                See what automated MTM tracking and compounding trajectories look like.
              </p>
            </div>
          </div>

          <PrimaryButton
            onClick={onNavigateToGrow}
            icon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
            className="text-xs py-2 px-3.5 shrink-0 self-start sm:self-center whitespace-nowrap"
          >
            Build your own
          </PrimaryButton>
        </div>
      </GlassCard>

      {/* 2. Hero Card & Compounding Trajectory Chart in 12-col Bento summary split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <PortfolioHeroCard
          portfolio={demoPortfolio}
          isDemo={true}
          className="h-full lg:col-span-5"
        />
        <CompoundingTrajectoryChart
          trajectory={demoTrajectory}
          isDemo={true}
          className="h-full lg:col-span-7"
        />
      </div>

      {/* 3. Holdings Table */}
      <HoldingsTable
        holdings={demoPortfolio.holdings}
        isDemo={true}
        riskMetrics={demoPortfolio.risk_metrics}
      />

      {/* 5. Bottom CTA card */}
      <GlassCard className="p-6 text-center space-y-3 bg-paper-2 border-rule">
        <div className="w-12 h-12 mx-auto rounded-card bg-accent-dim flex items-center justify-center text-accent">
          <TrendingUp className="w-6 h-6" aria-hidden="true" />
        </div>
        <div>
          <h4 className="text-sm font-display font-semibold text-ink">
            Ready to track your own investments?
          </h4>
          <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
            Run the Grow tab wizard to discover an AI-tailored equity basket or create a custom virtual paper portfolio in 1-click.
          </p>
        </div>
        <div className="pt-2">
          <PrimaryButton
            onClick={onNavigateToGrow}
            icon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            className="mx-auto"
          >
            Start Building with Grow
          </PrimaryButton>
        </div>
      </GlassCard>
    </div>
  );
};
