import React, { useMemo } from "react";
import type { PortfolioHolding } from "../../api/portfolioTypes";
import { useMarketClock } from "../../hooks/useMarketClock";
import { NOT_AVAILABLE, formatPercent } from "../../utils/formatters";


export interface RiskProvenanceMetrics {
  syncStatus?: string;
  isLive?: boolean;
  sourceTag?: string;
  beta?: number;
  var1d?: number;
  maxSectorConcentration?: {
    sector: string;
    weightPct: number;
  };
  targetDriftPct?: number;
  targetDriftStatus?: "in_bounds" | "warning" | "breached";
}

export interface RiskProvenanceStatStripProps {
  metrics?: Partial<RiskProvenanceMetrics>;
  holdings?: PortfolioHolding[];
  className?: string;
}

export const RiskProvenanceStatStrip: React.FC<RiskProvenanceStatStripProps> = ({
  metrics,
  holdings = [],
  className = "",
}) => {
  const marketClock = useMarketClock();

  const derived = useMemo(() => {
    // 1. Data Freshness & Provenance from centralized 5-state IST market session
    const isLive = metrics?.isLive !== undefined ? metrics.isLive : marketClock.state === "LIVE";
    const syncStatus =
      metrics?.syncStatus ?? marketClock.statusText;
    const sourceTag =
      metrics?.sourceTag ??
      (marketClock.state === "LIVE" ? "Live NSE Feed" : marketClock.label);

    // 2. Beta vs NIFTY 50
    const beta = metrics?.beta ?? null;

    // 3. 1D VaR (95% Parametric)
    const var1d = metrics?.var1d ?? null;

    // 4. Max Sector Concentration
    let sectorConcentration = metrics?.maxSectorConcentration;
    if (!sectorConcentration) {
      if (holdings && holdings.length > 0) {
        const sectorWeights: Record<string, number> = {};
        let totalWeight = 0;
        holdings.forEach((h) => {
          const sec = h.sector || "Unassigned";
          const w = h.weight || 0;
          sectorWeights[sec] = (sectorWeights[sec] || 0) + w;
          totalWeight += w;
        });

        let topSector = "";
        let topWeight = 0;
        Object.entries(sectorWeights).forEach(([sec, w]) => {
          if (w > topWeight) {
            topWeight = w;
            topSector = sec;
          }
        });

        if (topSector) {
          const weightPct =
            totalWeight > 0
              ? (topWeight / (totalWeight > 1.5 ? totalWeight : 1)) * 100
              : topWeight * 100;
          sectorConcentration = {
            sector: topSector,
            weightPct: parseFloat(weightPct.toFixed(1)),
          };
        }
      }
    }

    // 5. Target Drift
    let targetDriftPct = metrics?.targetDriftPct;
    let targetDriftStatus = metrics?.targetDriftStatus;

    if (targetDriftPct === undefined) {
      if (holdings && holdings.length > 0) {
        let maxDrift = 0;
        let hasTargets = false;
        holdings.forEach((h) => {
          if (h.target_weight != null) {
            hasTargets = true;
            const drift = Math.abs((h.weight - h.target_weight) * 100);
            if (drift > maxDrift) maxDrift = drift;
          }
        });
        if (hasTargets) {
          targetDriftPct = parseFloat(maxDrift.toFixed(1));
        }
      }
    }
    if (!targetDriftStatus && targetDriftPct !== undefined) {
      if (targetDriftPct <= 3.0) {
        targetDriftStatus = "in_bounds";
      } else if (targetDriftPct <= 5.0) {
        targetDriftStatus = "warning";
      } else {
        targetDriftStatus = "breached";
      }
    }

    const driftLabel =
      targetDriftStatus === "in_bounds"
        ? "in bounds"
        : targetDriftStatus === "warning"
        ? "drift warning"
        : "rebalance req.";

    return {
      isLive,
      syncStatus,
      sourceTag,
      beta,
      var1d,
      sectorConcentration,
      targetDriftPct,
      targetDriftStatus,
      driftLabel,
    };
  }, [metrics, holdings, marketClock.state, marketClock.statusText, marketClock.label]);

  return (
    <div
      role="region"
      aria-label="Portfolio risk exposure and data provenance"
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 px-3.5 text-xs text-ink-muted bg-paper-2 rounded-card border border-rule ${className}`}
    >
      {/* 1. Data Freshness & Provenance */}
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          {derived.isLive ? (
            <>
              <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-profit opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-profit" />
            </>
          ) : (
            <span className="inline-flex rounded-full h-2 w-2 bg-accent" />
          )}
        </span>
        <span className="font-medium text-ink">
          {derived.syncStatus}
        </span>
        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium text-ink-2 bg-paper-3">
          {derived.sourceTag}
        </span>
      </div>

      <span
        className="hidden sm:inline-block w-px h-3.5 bg-rule"
        aria-hidden="true"
      />

      {/* 2. Beta vs NIFTY 50 */}
      <div className="flex items-center gap-1.5">
        <span className="text-ink-muted">Beta (vs NIFTY 50):</span>
        <span className="font-semibold text-ink font-mono num">
          {derived.beta !== null ? derived.beta.toFixed(2) : NOT_AVAILABLE}
        </span>
      </div>

      <span
        className="hidden sm:inline-block w-px h-3.5 bg-rule"
        aria-hidden="true"
      />

      {/* 3. 1D VaR (95% Parametric) */}
      <div className="flex items-center gap-1.5">
        <span className="text-ink-muted">1D VaR (95% Parametric):</span>
        <span className={`font-semibold font-mono num ${derived.var1d !== null ? "text-loss" : "text-ink-muted"}`}>
          {derived.var1d === null
            ? NOT_AVAILABLE
            : derived.var1d > 0
            ? `-${formatPercent(derived.var1d, 2)}`
            : `${formatPercent(derived.var1d, 2)}`}
        </span>
      </div>

      <span
        className="hidden sm:inline-block w-px h-3.5 bg-rule"
        aria-hidden="true"
      />

      {/* 4. Max Sector Concentration */}
      <div className="flex items-center gap-1.5">
        <span className="text-ink-muted">Max Sector Concentration:</span>
        {derived.sectorConcentration ? (
          <>
            <span className="font-semibold text-ink font-mono num">
              {formatPercent(derived.sectorConcentration.weightPct, 1)}
            </span>
            <span className="text-ink-2">{derived.sectorConcentration.sector}</span>
          </>
        ) : (
          <span className="font-semibold text-ink-muted">{NOT_AVAILABLE}</span>
        )}
      </div>

      <span
        className="hidden sm:inline-block w-px h-3.5 bg-rule"
        aria-hidden="true"
      />

      {/* 5. Target Drift */}
      <div className="flex items-center gap-1.5">
        <span className="text-ink-muted">Target Drift:</span>
        {derived.targetDriftPct === undefined ? (
          <span className="font-semibold text-ink-muted">{NOT_AVAILABLE}</span>
        ) : (
          <>
            <span
              className={`font-semibold font-mono num px-1.5 py-0.5 rounded-md ${
                derived.targetDriftStatus === "in_bounds"
                  ? "text-profit bg-profit-dim"
                  : derived.targetDriftStatus === "warning"
                  ? "text-warning bg-warning-subtle"
                  : "text-loss bg-loss-dim"
              }`}
            >
              ±{formatPercent(derived.targetDriftPct, 1)}
            </span>
            <span
              className={`font-medium ${
                derived.targetDriftStatus === "in_bounds"
                  ? "text-profit"
                  : derived.targetDriftStatus === "warning"
                  ? "text-warning"
                  : "text-loss"
              }`}
            >
              {derived.driftLabel}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
