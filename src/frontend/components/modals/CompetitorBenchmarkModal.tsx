import React, { useState } from "react";
import { Check, X, Layers, Calculator, ArrowRight } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { PrimaryButton } from "../ui/PrimaryButton";
import { formatRupees } from "../../utils/formatters";

interface CompetitorBenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToGrow?: () => void;
}

const COMPARISON_ROWS = [
  {
    feature: "Dynamic Regime Adaptation",
    quantniti: true,
    smallcase: false,
    groww: false,
    mutualFunds: false,
    detail: "Switches allocations during Bull, Volatile, or Correction regimes automatically.",
  },
  {
    feature: "4-Pillar Explainable AI Trust Card",
    quantniti: true,
    smallcase: false,
    groww: false,
    mutualFunds: false,
    detail: "Complete transparency into data sources, training recency, and Monte Carlo envelope.",
  },
  {
    feature: "Broker-Agnostic 1-Click Order Sheet",
    quantniti: true,
    smallcase: false,
    groww: false,
    mutualFunds: false,
    detail: "Exports Zerodha CSV / Groww text orders. You keep assets in your own demat account.",
  },
  {
    feature: "Zero Commission / No Hidden Expense Ratio",
    quantniti: true,
    smallcase: true,
    groww: true,
    mutualFunds: false,
    detail: "Mutual fund TERs silently consume 1.0% to 2.2% every year regardless of performance.",
  },
  {
    feature: "Real-Time 10Y GBM Compounding Simulation",
    quantniti: true,
    smallcase: false,
    groww: false,
    mutualFunds: false,
    detail: "Monte Carlo quantile cones (Q10, Q50, Q90) vs 7% Bank FD hurdle.",
  },
];

export const CompetitorBenchmarkModal: React.FC<CompetitorBenchmarkModalProps> = ({
  isOpen,
  onClose,
  onNavigateToGrow,
}) => {
  const [capital, setCapital] = useState(100000);
  const [expenseRatioPct, setExpenseRatioPct] = useState(1.5);
  const years = 10;

  // Fee drag calculation
  const grossValue = capital * Math.pow(1 + 0.13, years);
  const netValueWithFee = capital * Math.pow(1 + (0.13 - expenseRatioPct / 100), years);
  const totalFeeLost = Math.round(grossValue - netValueWithFee);

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Layers className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-ink text-base">
              QuantNiti vs Competitors
            </h3>
            <p className="text-[11px] text-ink-muted">
              Algorithmic Advantage &amp; Fee Drag Calculator
            </p>
          </div>
        </div>
      }
      className="max-h-[90vh]"
    >
      <div className="space-y-5 pt-1">
        {/* Comparison Matrix Table */}
        <div className="overflow-x-auto rounded-card bg-paper-2">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-rule bg-paper-3 text-ink-muted">
                <th scope="col" className="py-2.5 px-3">Capability</th>
                <th scope="col" className="py-2.5 px-2 text-center text-accent font-semibold bg-accent-dim">
                  QuantNiti
                </th>
                <th scope="col" className="py-2.5 px-2 text-center">Smallcase</th>
                <th scope="col" className="py-2.5 px-2 text-center">Groww</th>
                <th scope="col" className="py-2.5 px-2 text-center">Active MFs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {COMPARISON_ROWS.map((row, idx) => (
                <tr key={idx} className="hover:bg-paper-3/60 transition-colors">
                  <td className="py-3 px-3">
                    <span className="font-semibold text-ink block">{row.feature}</span>
                    <span className="text-[10px] text-ink-muted block mt-0.5 line-clamp-1">
                      {row.detail}
                    </span>
                  </td>
                  <td className="py-3 px-2 text-center bg-accent-dim">
                    {row.quantniti ? (
                      <span className="inline-flex w-5 h-5 rounded-full bg-profit-dim text-profit items-center justify-center">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="inline-flex w-5 h-5 rounded-full bg-loss-dim text-loss items-center justify-center">
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-2 text-center">
                    {row.smallcase ? (
                      <Check className="w-3.5 h-3.5 mx-auto text-ink-muted" aria-hidden="true" />
                    ) : (
                      <X className="w-3.5 h-3.5 mx-auto text-rule-strong" aria-hidden="true" />
                    )}
                  </td>
                  <td className="py-3 px-2 text-center">
                    {row.groww ? (
                      <Check className="w-3.5 h-3.5 mx-auto text-ink-muted" aria-hidden="true" />
                    ) : (
                      <X className="w-3.5 h-3.5 mx-auto text-rule-strong" aria-hidden="true" />
                    )}
                  </td>
                  <td className="py-3 px-2 text-center">
                    {row.mutualFunds ? (
                      <Check className="w-3.5 h-3.5 mx-auto text-ink-muted" aria-hidden="true" />
                    ) : (
                      <X className="w-3.5 h-3.5 mx-auto text-rule-strong" aria-hidden="true" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Dynamic Fee Drag Calculator */}
        <div className="p-4 rounded-card bg-paper-2 space-y-3">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-accent" aria-hidden="true" />
            <h4 className="text-xs font-display font-semibold text-ink">
              10-year mutual fund fee drag calculator
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="benchmark-capital-input" className="text-[11px] text-ink-muted font-medium">
                Invested Capital (₹)
              </label>
              <input
                id="benchmark-capital-input"
                type="number"
                value={capital}
                onChange={(e) => setCapital(Number(e.target.value))}
                step={10000}
                className="w-full px-3 py-1.5 rounded-input bg-[var(--bg-card)] border border-rule text-ink font-mono num text-xs focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="benchmark-expense-input" className="text-[11px] text-ink-muted font-medium">
                MF Expense Ratio (%)
              </label>
              <input
                id="benchmark-expense-input"
                type="number"
                value={expenseRatioPct}
                onChange={(e) => setExpenseRatioPct(Number(e.target.value))}
                step={0.1}
                min={0.5}
                max={3.0}
                className="w-full px-3 py-1.5 rounded-input bg-[var(--bg-card)] border border-rule text-ink font-mono num text-xs focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
              />
            </div>
          </div>

          <div className="p-3 rounded-input bg-loss-dim flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] text-loss font-medium block">
                Estimated Wealth Siphoned by Fund Fees
              </span>
              <span className="text-lg font-display font-semibold text-loss font-mono num">
                {formatRupees(totalFeeLost)}
              </span>
            </div>
            <span className="text-[10px] text-ink-2 text-right max-w-[140px]">
              Direct stock baskets via QuantNiti charge zero ongoing AUM fee drag.
            </span>
          </div>
        </div>

        {/* Action Button */}
        {onNavigateToGrow && (
          <div className="pt-1">
            <PrimaryButton
              fullWidth
              onClick={() => {
                onClose();
                onNavigateToGrow();
              }}
              icon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            >
              Discover Your Zero-Commission AI Basket
            </PrimaryButton>
          </div>
        )}
      </div>
    </ModalSheet>
  );
};
