import React, { useState, useMemo } from "react";
import { Calculator, ArrowUpRight } from "lucide-react";
import { GlassCard, AnimatedNumber } from "../ui";
import { formatIndianNumber, formatPercent, formatRupees } from "../../utils/formatters";

export interface CompoundingVisualizerProps {
  className?: string;
}

export const CompoundingVisualizer: React.FC<CompoundingVisualizerProps> = ({ className = "" }) => {
  const [sipAmount, setSipAmount] = useState(10000);
  const [tenureYears, setTenureYears] = useState(5);
  const [expectedReturn, setExpectedReturn] = useState(14);
  const [stepUp, setStepUp] = useState(false);

  const { totalInvested, futureValue, totalGain } = useMemo(() => {
    const monthlyRate = expectedReturn / 12 / 100;
    const totalMonths = tenureYears * 12;

    let invested = 0;
    let fv = 0;
    let currentMonthlySip = sipAmount;

    for (let m = 1; m <= totalMonths; m++) {
      if (stepUp && m > 1 && (m - 1) % 12 === 0) {
        currentMonthlySip *= 1.1; // 10% annual step-up
      }
      invested += currentMonthlySip;
      fv = (fv + currentMonthlySip) * (1 + monthlyRate);
    }

    const gain = Math.max(0, fv - invested);
    return {
      totalInvested: Math.round(invested),
      futureValue: Math.round(fv),
      totalGain: Math.round(gain),
    };
  }, [sipAmount, tenureYears, expectedReturn, stepUp]);

  const gainPercentage = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;
  const investedSharePct = Math.round((totalInvested / (futureValue || 1)) * 100);
  const gainSharePct = Math.round((totalGain / (futureValue || 1)) * 100);

  return (
    <GlassCard className={`p-5 flex flex-col gap-5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Calculator className="w-4 h-4 text-accent" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display font-bold text-sm tracking-tight text-ink">
              Compounding Visualizer
            </h3>
            <span className="font-body text-xs text-ink-muted block">
              Systematic wealth projection engine
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setStepUp(!stepUp)}
          className={`font-display text-xs font-medium px-2.5 py-1.5 rounded-input border whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
            stepUp
              ? "bg-ink text-paper border-ink dark:bg-accent dark:text-accent-ink dark:border-accent shadow-card"
              : "bg-paper-2 text-ink-muted border-rule hover:border-rule-strong hover:text-ink"
          }`}
        >
          +10% Annual Step-up
        </button>
      </div>

      {/* Sliders Grid */}
      <div className="flex flex-col gap-4">
        {/* Monthly SIP */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <label htmlFor="sip-slider" className="font-display text-ink-muted">
              Monthly SIP
            </label>
            <span className="font-mono font-tabular text-accent">
              {formatRupees(sipAmount)}
            </span>
          </div>
          <input
            id="sip-slider"
            type="range"
            min={1000}
            max={100000}
            step={1000}
            value={sipAmount}
            onChange={(e) => setSipAmount(Number(e.target.value))}
            className="w-full h-1.5 bg-paper-3 rounded-full appearance-none cursor-pointer accent-accent hover:accent-accent-hover active:accent-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>

        {/* Tenure */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <label htmlFor="tenure-slider" className="font-display text-ink-muted">
              Tenure
            </label>
            <span className="font-body text-accent">
              <span className="font-mono font-tabular">{tenureYears}</span> Years
            </span>
          </div>
          <input
            id="tenure-slider"
            type="range"
            min={1}
            max={30}
            step={1}
            value={tenureYears}
            onChange={(e) => setTenureYears(Number(e.target.value))}
            className="w-full h-1.5 bg-paper-3 rounded-full appearance-none cursor-pointer accent-accent hover:accent-accent-hover active:accent-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>

        {/* Expected Return */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <label htmlFor="return-slider" className="font-display text-ink-muted">
              Expected Return
            </label>
            <span className="font-body text-accent">
              <span className="font-mono font-tabular">{expectedReturn}%</span> p.a.
            </span>
          </div>
          <input
            id="return-slider"
            type="range"
            min={6}
            max={25}
            step={0.5}
            value={expectedReturn}
            onChange={(e) => setExpectedReturn(Number(e.target.value))}
            className="w-full h-1.5 bg-paper-3 rounded-full appearance-none cursor-pointer accent-accent hover:accent-accent-hover active:accent-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      {/* Projection Results (stepped paper-2 surface inside GlassCard, no nested border) */}
      <div className="p-4 rounded-card bg-paper-2 flex flex-col gap-3">
        <div className="flex flex-col">
          <span className="font-display text-xs font-medium text-ink-muted">
            Projected total wealth
          </span>
          <span
            data-testid="compounding-future-value"
            className="text-2xl font-bold font-mono font-tabular tracking-tight text-accent"
          >
            ₹
            <AnimatedNumber
              value={futureValue}
              formatter={(v) => formatIndianNumber(v)}
            />
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-rule">
          <div className="flex flex-col">
            <span className="font-display text-xs text-ink-muted font-medium">
              Invested capital
            </span>
            <span className="text-xs font-bold font-mono font-tabular text-ink">
              {formatRupees(totalInvested)}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="font-display text-xs text-ink-muted font-medium">
              Wealth created (gain)
            </span>
            <span className="text-xs font-bold font-mono font-tabular text-profit flex items-center gap-0.5">
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {formatRupees(totalGain)} (+{formatPercent(gainPercentage, 0)})
            </span>
          </div>
        </div>

        {/* Wealth Ratio Bar */}
        <div className="h-2 w-full rounded-full bg-paper-3 flex overflow-hidden mt-1">
          <div
            style={{ width: `${investedSharePct}%` }}
            className="h-full bg-accent"
            title="Invested Capital"
          />
          <div
            style={{ width: `${gainSharePct}%` }}
            className="h-full bg-profit"
            title="Estimated Wealth Created"
          />
        </div>
      </div>
    </GlassCard>
  );
};
