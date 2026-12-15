import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ChevronLeft, Check, Star, Sliders } from "lucide-react";
import { TimeHorizon } from "../../store/useAppStore";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";

export interface Step2HorizonProps {
  horizon: TimeHorizon;
  onHorizonChange: (horizon: TimeHorizon) => void;
  onNext: () => void;
  onBack: () => void;
}

interface HorizonOption {
  id: TimeHorizon;
  title: string;
  durationLabel: string;
  stance: string;
  description: string;
  recommended?: boolean;
}

const HORIZON_OPTIONS: HorizonOption[] = [
  {
    id: "1M",
    title: "1 Month",
    durationLabel: "30 Days",
    stance: "Tactical Stance",
    description: "Short-term liquidity preservation and fast regime-shift protection.",
  },
  {
    id: "3M",
    title: "3 Months",
    durationLabel: "Quarterly",
    stance: "Cyclical Focus",
    description: "Captures intermediate factor momentum without locking capital.",
  },
  {
    id: "6M",
    title: "6 Months",
    durationLabel: "Half-Year",
    stance: "Strategic Stance",
    description: "Balances market volatility with regime alpha and factor diversification.",
    recommended: true,
  },
  {
    id: "12M",
    title: "12 Months",
    durationLabel: "Annual",
    stance: "Compounding Horizon",
    description: "Long-term wealth compounding across full market regime cycles.",
  },
];

const PRESET_HORIZONS = new Set<string>(["1M", "3M", "6M", "12M"]);

function parseHorizonMonths(h: string): number {
  const digits = h.replace(/\D/g, "");
  const parsed = parseInt(digits, 10);
  if (Number.isNaN(parsed)) return 6;
  return Math.min(36, Math.max(1, parsed));
}

export const Step2Horizon: React.FC<Step2HorizonProps> = ({
  horizon,
  onHorizonChange,
  onNext,
  onBack,
}) => {
  const isPreset = PRESET_HORIZONS.has(horizon);
  const [customMonths, setCustomMonths] = useState<number>(() => parseHorizonMonths(horizon));
  const [isCustomMode, setIsCustomMode] = useState<boolean>(!isPreset);

  useEffect(() => {
    setCustomMonths(parseHorizonMonths(horizon));
    setIsCustomMode(!PRESET_HORIZONS.has(horizon));
  }, [horizon]);

  const handleCustomSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = parseInt(e.target.value, 10);
    const val = Number.isNaN(raw) ? 6 : Math.min(36, Math.max(1, raw));
    setCustomMonths(val);
    setIsCustomMode(true);
    onHorizonChange(`${val}M` as TimeHorizon);
  };

  const handleSelectPreset = (id: TimeHorizon) => {
    setIsCustomMode(false);
    setCustomMonths(parseHorizonMonths(id));
    onHorizonChange(id);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <span className="text-xs font-display font-medium text-accent">
          Step 2 of 3
        </span>
        <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
          Choose your investment horizon
        </h2>
        <p className="font-body text-xs sm:text-sm text-ink-muted">
          QuantNiti adjusts risk factor weights and quantile projections based on your timeframe.
        </p>
      </div>

      {/* 2x2 Grid of Horizon Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {HORIZON_OPTIONS.map((opt) => {
          const isSelected = !isCustomMode && horizon === opt.id;
          return (
            <motion.button
              key={opt.id}
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={() => handleSelectPreset(opt.id)}
              aria-label={`${opt.title} - ${opt.stance}`}
              className={`relative p-4 rounded-card border text-left flex flex-col justify-between gap-3 transition-colors duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none active:bg-paper-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                isSelected
                  ? "bg-accent-dim border-accent shadow-card text-ink"
                  : "bg-[var(--bg-card)] hover:border-rule-strong border-rule text-ink"
              }`}
            >
              {/* Top Row: Title + Badge/Check */}
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-base text-ink">{opt.title}</span>
                    {opt.recommended && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-paper-2 text-xs font-display font-semibold text-accent">
                        <Star className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                        Recommended
                      </span>
                    )}
                  </div>
                  <span className="font-display text-xs font-medium text-accent block">
                    {opt.stance}
                  </span>
                </div>

                {/* Radio checkmark */}
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? "border-accent bg-accent text-accent-ink"
                      : "border-rule-strong bg-paper-2"
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 text-current" aria-hidden="true" />}
                </div>
              </div>

              {/* Description */}
              <p className="font-body text-xs text-ink-muted leading-relaxed">
                {opt.description}
              </p>
            </motion.button>
          );
        })}
      </div>

      {/* Manual / Custom Horizon Input Section */}
      <div
        className={`p-4 rounded-card border transition-colors duration-150 ${
          isCustomMode
            ? "bg-accent-dim border-accent shadow-card"
            : "bg-[var(--bg-card)] border-rule"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-accent" aria-hidden="true" />
            <span className="font-display text-sm font-semibold text-ink">
              Custom horizon
            </span>
          </div>
          <span className="font-display text-xs sm:text-sm font-semibold px-3 py-1 rounded-input bg-paper-2 text-accent">
            <span className="font-mono font-tabular">{customMonths}</span>{" "}
            {customMonths === 1 ? "Month" : "Months"} (
            <span className="font-mono font-tabular">
              {customMonths >= 12 ? (customMonths / 12).toFixed(1) : customMonths * 30}
            </span>{" "}
            {customMonths >= 12 ? "Y" : "Days"})
          </span>
        </div>

        <input
          type="range"
          min={1}
          max={36}
          step={1}
          value={customMonths}
          aria-label="Custom horizon in months"
          onChange={handleCustomSliderChange}
          className="w-full accent-accent cursor-pointer h-2 bg-paper-3 rounded-full appearance-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed"
        />

        <div className="flex justify-between font-body text-xs text-ink-muted mt-1.5">
          <span>1 Month</span>
          <span>12 Months (1Y)</span>
          <span>24 Months (2Y)</span>
          <span>36 Months (3Y)</span>
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <GhostButton onClick={onBack} icon={<ChevronLeft className="w-4 h-4" />}>
          Back
        </GhostButton>

        <PrimaryButton onClick={onNext} icon={<ArrowRight className="w-4 h-4" />}>
          Continue to Persona
        </PrimaryButton>
      </div>
    </div>
  );
};
