import React from "react";
import { motion, useReducedMotion } from "framer-motion";

export interface ProgressBarProps {
  totalSteps: number;
  currentStep: number;
  className?: string;
  onStepClick?: (step: number) => void;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  totalSteps,
  currentStep,
  className = "",
  onStepClick,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      role="progressbar"
      aria-valuenow={currentStep}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      className={`w-full flex items-center gap-1.5 ${className}`}
    >
      {Array.from({ length: totalSteps }, (_, index) => {
        const stepNum = index + 1;
        const isCompleted = stepNum < currentStep;
        const isCurrent = stepNum === currentStep;

        return (
          <button
            key={index}
            type="button"
            data-testid="progress-segment"
            disabled={!onStepClick}
            onClick={() => onStepClick?.(stepNum)}
            aria-label={`Step ${stepNum} of ${totalSteps}`}
            className={`relative flex-1 h-1.5 rounded-full overflow-hidden transition-colors duration-150 bg-paper-3 ${
              onStepClick ? "cursor-pointer hover:opacity-80" : "cursor-default"
            }`}
          >
            <motion.div
              initial={false}
              animate={{
                width: isCompleted || isCurrent ? "100%" : "0%",
                opacity: isCompleted || isCurrent ? 1 : 0,
              }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.25, ease: "easeInOut" }}
              className={`h-full rounded-full ${
                isCompleted || isCurrent ? "bg-accent" : "bg-transparent"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
};
