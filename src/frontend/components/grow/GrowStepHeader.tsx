import React from "react";
import { Sparkles } from "lucide-react";

export interface GrowStepHeaderProps {
  step: number;
  onGoToStep: (step: number) => void;
}

/** The "Grow • Wizard step n of 3" label and, once results exist, the Overview / Deep Dive toggle. */
export const GrowStepHeader: React.FC<GrowStepHeaderProps> = ({ step, onGoToStep }) => {
  return (
    <div className="flex items-center justify-between gap-2 text-xs font-display font-medium">
      <span className="text-accent flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
        <span>
          Grow •{" "}
          {step <= 3 ? (
            <>
              Wizard step <span className="font-mono font-tabular">{step}</span> of{" "}
              <span className="font-mono font-tabular">3</span>
            </>
          ) : step === 4 ? (
            "Results overview"
          ) : (
            "Deep dive"
          )}
        </span>
      </span>

      {step >= 4 && (
        <div className="flex items-center gap-1 bg-paper-3 border border-rule rounded-full p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onGoToStep(4)}
            className={`px-3 py-1 rounded-full font-display font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
              step === 4
                ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => onGoToStep(5)}
            className={`px-3 py-1 rounded-full font-display font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
              step === 5
                ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Deep Dive
          </button>
        </div>
      )}
    </div>
  );
};
