import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { GlassCard } from "../ui/GlassCard";
import { PrimaryButton } from "../ui/PrimaryButton";
import { calculateIndianStatutoryFriction } from "../../utils/friction";

interface RebalanceBannerProps {
  portfolioId: string;
  isRebalanceRecommended: boolean;
  triggerReason?: string;
  onApplyRebalance: () => Promise<void> | void;
  isApplying?: boolean;
  estimatedRebalanceOrders?: Array<{
    symbol: string;
    action: string;
    shares: number;
    price: number;
  }>;
}

export const RebalanceBanner: React.FC<RebalanceBannerProps> = ({
  isRebalanceRecommended,
  triggerReason = "Market regime drift detected. Rebalancing can optimize risk-adjusted returns.",
  onApplyRebalance,
  isApplying = false,
  estimatedRebalanceOrders,
}) => {
  if (!isRebalanceRecommended) return null;

  const orders = estimatedRebalanceOrders || [
    { symbol: "RELIANCE", action: "SELL", shares: 4, price: 2840 },
    { symbol: "TCS", action: "BUY", shares: 3, price: 4120 },
  ];
  const friction = calculateIndianStatutoryFriction(orders);

  return (
    <GlassCard className="p-4 bg-warning-subtle border-warning/30 space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-input bg-warning/15 flex items-center justify-center text-warning shrink-0 mt-0.5">
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-display font-semibold text-warning">
              Regime-shift rebalance recommended
            </h4>
          </div>
          <p className="text-xs text-ink-2 leading-relaxed">
            {triggerReason}
          </p>

          {/* Borderless surface well inside GlassCard (Gate 4 compliant) */}
          <div className="p-3 rounded-input bg-paper dark:bg-paper-3 space-y-1 text-xs">
            <div className="font-semibold text-ink font-mono num">
              {friction.frictionSummary}
            </div>
            <div className="text-[11px] text-ink-muted">
              Frequent rebalancing eats retail alpha (<span className="font-mono num font-semibold text-warning">{friction.frictionBps.toFixed(1)}</span> bps non-recoverable statutory drag).
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <PrimaryButton
          onClick={onApplyRebalance}
          disabled={isApplying}
          icon={
            <RefreshCw
              className={`w-3.5 h-3.5 ${isApplying ? "motion-safe:animate-spin" : ""}`}
              aria-hidden="true"
            />
          }
          className="text-xs py-2 px-3.5"
        >
          {isApplying ? "Rebalancing…" : "Apply Rebalance"}
        </PrimaryButton>
      </div>
    </GlassCard>
  );
};
