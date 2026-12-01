import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Shield } from "lucide-react";
import { GlassCard } from "../ui/GlassCard";
import { PrimaryButton } from "../ui/PrimaryButton";
import { ChipButton } from "../ui/ChipButton";
import { formatRupees, numberToIndianWords } from "../../utils/formatters";

export interface Step1CapitalProps {
  capital: number;
  onCapitalChange: (capital: number) => void;
  onNext: () => void;
}

const QUICK_CHIPS = [
  { label: "₹10k", value: 10000 },
  { label: "₹25k", value: 25000 },
  { label: "₹50k", value: 50000 },
  { label: "₹1L", value: 100000 },
];

export const Step1Capital: React.FC<Step1CapitalProps> = ({
  capital,
  onCapitalChange,
  onNext,
}) => {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <span className="text-xs font-display font-medium text-accent">
          Step 1 of 3
        </span>
        <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
          How much capital would you like to allocate?
        </h2>
        <p className="font-body text-xs sm:text-sm text-ink-muted">
          Enter the simulated sum you want QuantNiti’s Hierarchical Risk Parity engine to optimize.
        </p>
      </div>

      <GlassCard className="p-6 space-y-6">
        {/* Large Rupee Display & Word Form */}
        <div className="text-center space-y-1">
          <motion.div
            key={capital}
            initial={{ scale: 0.96, opacity: 0.85 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="font-mono font-tabular text-4xl sm:text-5xl font-bold text-ink tracking-tight"
          >
            {formatRupees(capital)}
          </motion.div>
          <p className="font-body text-xs sm:text-sm font-medium text-ink-2">
            {numberToIndianWords(capital)}
          </p>
        </div>

        {/* Range Slider */}
        <div className="space-y-2">
          <input
            type="range"
            min={5000}
            max={1000000}
            step={5000}
            value={capital}
            aria-label="Allocation Capital Slider"
            onChange={(e) => onCapitalChange(Number(e.target.value))}
            className="w-full h-2 bg-paper-3 rounded-full appearance-none cursor-pointer accent-accent hover:accent-accent-hover active:accent-accent-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <div className="flex justify-between font-body text-xs text-ink-muted font-medium">
            <span>₹5,000 (Min)</span>
            <span className="font-mono font-tabular">₹5,00,000</span>
            <span>₹10,00,000 (Max)</span>
          </div>
        </div>

        {/* Quick Pick Chips */}
        <div className="space-y-2">
          <label className="font-display text-xs font-semibold text-ink block">
            Quick-pick amount
          </label>
          <div className="flex flex-wrap gap-2">
            {QUICK_CHIPS.map((chip) => {
              const isSelected = capital === chip.value;
              return (
                <ChipButton
                  key={chip.value}
                  active={isSelected}
                  onClick={() => onCapitalChange(chip.value)}
                  className="text-xs font-semibold"
                >
                  {chip.label}
                </ChipButton>
              );
            })}
          </div>
        </div>

        {/* Micro-Trust Chip (flat tonal well inside GlassCard, no nested border) */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-input bg-profit-dim text-profit text-xs font-display font-medium">
          <Shield className="w-3.5 h-3.5 text-profit shrink-0" aria-hidden="true" />
          <span>Simulated capital, risk-free educational environment</span>
        </div>
      </GlassCard>

      {/* Continue CTA */}
      <div className="pt-2">
        <PrimaryButton
          fullWidth
          onClick={onNext}
          icon={<ArrowRight className="w-4 h-4" />}
        >
          Continue to Horizon
        </PrimaryButton>
      </div>
    </div>
  );
};
