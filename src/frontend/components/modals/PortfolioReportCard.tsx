import React from "react";
import { Award, ShieldCheck, TrendingUp, CheckCircle2 } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { PrimaryButton } from "../ui/PrimaryButton";
import { PortfolioData } from "../portfolio/demoPortfolioData";
import { formatRupees } from "../../utils/formatters";

interface PortfolioReportCardProps {
  isOpen: boolean;
  onClose: () => void;
  portfolio: PortfolioData | null;
}

export const PortfolioReportCard: React.FC<PortfolioReportCardProps> = ({
  isOpen,
  onClose,
  portfolio,
}) => {
  if (!isOpen || !portfolio) return null;

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Award className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-ink text-base">
              QuantNiti Portfolio Audit Card
            </h3>
            <p className="text-[11px] text-ink-muted">
              Quantitative Legitimacy &amp; Performance Certificate
            </p>
          </div>
        </div>
      }
      className="max-h-[92vh]"
    >
      <div className="space-y-4 pt-1">
        {/* Printable Card Area */}
        <div
          id="quantniti-printable-report"
          className="p-5 rounded-card bg-paper border border-rule-strong space-y-4 text-ink"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-rule pb-3 gap-3">
            <div>
              <span className="text-xs font-medium text-accent block">
                Certified strategy
              </span>
              <h4 className="text-base font-display font-semibold text-ink">
                {portfolio.name}
              </h4>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[10px] text-ink-muted block">Report As Of</span>
              <span className="text-xs font-semibold text-ink font-mono num">
                {portfolio.as_of_date || new Date().toISOString().split("T")[0]}
              </span>
            </div>
          </div>

          {/* Core Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-input bg-paper-2">
              <span className="text-[10px] text-ink-muted block">Current Valuation</span>
              <span className="text-sm font-semibold text-ink font-mono num">
                {formatRupees(portfolio.current_value)}
              </span>
            </div>
            <div className="p-2.5 rounded-input bg-paper-2">
              <span className="text-[10px] text-ink-muted block">Total Return</span>
              <span className="text-sm font-semibold text-profit font-mono num">
                +{(portfolio.total_pnl_pct ?? 0).toFixed(2)}%
              </span>
            </div>
            <div className="p-2.5 rounded-input bg-paper-2">
              <span className="text-[10px] text-ink-muted block">Alpha vs NIFTY</span>
              <span className="text-sm font-semibold text-accent font-mono num">
                +{(portfolio.benchmark_comparison?.alpha_vs_nifty ?? 0).toFixed(2)}%
              </span>
            </div>
            <div className="p-2.5 rounded-input bg-paper-2">
              <span className="text-[10px] text-ink-muted block">Max Drawdown</span>
              <span className="text-sm font-semibold text-loss font-mono num">
                {(portfolio.max_drawdown_pct ?? 0).toFixed(1)}%
              </span>
            </div>
          </div>

          {/* 4-Pillar Algorithmic Trust Attestation */}
          <div className="p-3.5 rounded-input bg-accent-dim space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-display font-semibold text-accent">
              <ShieldCheck className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              <span>Algorithmic Trust &amp; Audit Attestation</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-ink-2">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-profit shrink-0" aria-hidden="true" />
                <span>Zero Commission Drag</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-profit shrink-0" aria-hidden="true" />
                <span>Regime-Aware Optimization</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-profit shrink-0" aria-hidden="true" />
                <span>Self-Custody Execution</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-profit shrink-0" aria-hidden="true" />
                <span>Verified Backtest Envelopes</span>
              </div>
            </div>
          </div>

          {/* Allocation Snapshot */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-ink-muted font-medium block">
              Holdings Snapshot (<span className="font-mono num">{portfolio.holdings.length}</span> Assets)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {portfolio.holdings.map((h) => (
                <span
                  key={h.symbol}
                  className="px-2.5 py-0.5 rounded-full bg-paper-2 text-[11px] text-ink font-medium"
                >
                  <span className="font-mono">{h.symbol}</span>{" "}
                  (<span className="font-mono num">{(h.weight * 100).toFixed(0)}%</span>)
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-1">
          <PrimaryButton
            fullWidth
            onClick={handlePrint}
            icon={<TrendingUp className="w-4 h-4" aria-hidden="true" />}
          >
            Print or Save PDF Report Card
          </PrimaryButton>
        </div>
      </div>
    </ModalSheet>
  );
};
