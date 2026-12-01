import React from "react";
import { Loader2 } from "lucide-react";
import { GlassCard } from "../ui/GlassCard";

export const GrowSkeleton: React.FC = () => {
  return (
    <div
      data-testid="grow-skeleton"
      className="space-y-6 py-4 motion-safe:animate-pulse motion-reduce:animate-none"
    >
      {/* Header status */}
      <div className="flex flex-col items-center text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent-dim text-accent text-xs font-display font-semibold">
          <Loader2
            className="w-3.5 h-3.5 motion-safe:animate-spin motion-reduce:animate-none text-accent"
            aria-hidden="true"
          />
          <span>Hierarchical Risk Parity Optimizing…</span>
        </div>
        <div className="h-6 w-48 bg-paper-3 rounded-input" />
        <div className="h-4 w-64 bg-paper-3 rounded-input" />
      </div>

      {/* Donut placeholder */}
      <GlassCard className="p-6 flex flex-col items-center justify-center min-h-[220px]">
        <div className="w-40 h-40 rounded-full border-8 border-accent/20 border-t-accent motion-safe:animate-spin motion-reduce:animate-none" />
        <div className="mt-4 h-4 w-32 bg-paper-3 rounded-input" />
      </GlassCard>

      {/* Stats placeholder */}
      <div className="grid grid-cols-2 gap-3">
        <div className="h-20 bg-paper-2 rounded-card border border-rule" />
        <div className="h-20 bg-paper-2 rounded-card border border-rule" />
      </div>

      {/* Stock pills placeholder */}
      <div className="space-y-2">
        <div className="h-12 bg-paper-2 rounded-input border border-rule" />
        <div className="h-12 bg-paper-2 rounded-input border border-rule" />
        <div className="h-12 bg-paper-2 rounded-input border border-rule" />
      </div>
    </div>
  );
};
