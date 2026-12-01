import React from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Scale,
  Rocket,
  Leaf,
  Check,
  ChevronLeft,
  ArrowRight,
  Info,
} from "lucide-react";
import { RiskPersona } from "../../store/useAppStore";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";

export interface Step3PersonaProps {
  riskPersona: RiskPersona;
  onPersonaChange: (persona: RiskPersona) => void;
  onNext: () => void;
  onBack: () => void;
}

interface PersonaCardDef {
  id: RiskPersona;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  tolerance: string;
  guardrail: string;
  iconToneClass: string;
}

const PERSONAS: PersonaCardDef[] = [
  {
    id: "Conservative",
    name: "Conservative",
    icon: ShieldCheck,
    tolerance:
      "Capital preservation first. Allocates heavily to G-Secs, Debt ETFs, and low-beta equities.",
    guardrail: "< 6% Max Drawdown",
    iconToneClass: "text-profit bg-profit-dim",
  },
  {
    id: "Balanced",
    name: "Balanced",
    icon: Scale,
    tolerance:
      "Disciplined regime adaptation seeking solid risk-adjusted returns with balanced equity weights.",
    guardrail: "8–12% Max Drawdown",
    iconToneClass: "text-accent bg-accent-dim",
  },
  {
    id: "Aggressive",
    name: "Aggressive",
    icon: Rocket,
    tolerance:
      "Maximum upside compounding. High tolerance for cyclical volatility and aggressive factor tilts.",
    guardrail: "15–20% Max Drawdown",
    iconToneClass: "text-warning bg-warning-subtle",
  },
  {
    id: "ESG-Conscious",
    name: "ESG-Conscious",
    icon: Leaf,
    tolerance:
      "Sustainable factor investing filtering strictly for top-tier ESG scores and clean governance.",
    guardrail: "10–14% Max Drawdown",
    iconToneClass: "text-profit bg-profit-dim",
  },
];

export const Step3Persona: React.FC<Step3PersonaProps> = ({
  riskPersona,
  onPersonaChange,
  onNext,
  onBack,
}) => {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <span className="text-xs font-display font-medium text-accent">
          Step 3 of 3
        </span>
        <h2 className="font-display text-2xl font-bold text-ink tracking-tight">
          Select your risk tolerance
        </h2>
        <p className="font-body text-xs sm:text-sm text-ink-muted">
          Dictates asset allocation bounds and maximum tolerable drawdown thresholds.
        </p>
      </div>

      {/* Advisory notice */}
      <div className="flex items-center gap-2 p-3 rounded-input bg-accent-dim border border-accent/20 text-xs font-body text-ink-2">
        <Info className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
        <span>Pre-selected from your onboarding preferences. Feel free to adjust anytime.</span>
      </div>

      {/* 4 Vertical Persona Cards */}
      <div className="space-y-3">
        {PERSONAS.map((p) => {
          const isSelected = riskPersona === p.id;
          const IconComp = p.icon;
          return (
            <motion.button
              key={p.id}
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={() => onPersonaChange(p.id)}
              aria-label={`${p.name} - ${p.guardrail}`}
              className={`w-full p-4 rounded-card border text-left flex items-start justify-between gap-3.5 transition-colors duration-150 cursor-pointer focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none active:bg-paper-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                isSelected
                  ? "bg-accent-dim border-accent shadow-card text-ink"
                  : "bg-[var(--bg-card)] hover:border-rule-strong border-rule text-ink"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-10 h-10 rounded-input flex items-center justify-center shrink-0 ${p.iconToneClass}`}
                >
                  <IconComp className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-base text-ink">{p.name}</span>
                    <span className="text-xs font-display font-medium px-2.5 py-0.5 rounded-full bg-paper-2 text-ink-2">
                      {p.guardrail}
                    </span>
                  </div>
                  <p className="font-body text-xs text-ink-muted leading-relaxed max-w-md">
                    {p.tolerance}
                  </p>
                </div>
              </div>

              {/* Selection radio check */}
              <div
                className={`w-5 h-5 mt-1 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-rule-strong bg-paper-2"
                }`}
              >
                {isSelected && <Check className="w-3 h-3 text-current" aria-hidden="true" />}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <GhostButton onClick={onBack} icon={<ChevronLeft className="w-4 h-4" />}>
          Back
        </GhostButton>

        <PrimaryButton onClick={onNext} icon={<ArrowRight className="w-4 h-4" />}>
          Review & Generate
        </PrimaryButton>
      </div>
    </div>
  );
};
