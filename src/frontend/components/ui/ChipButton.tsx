import React from "react";
import { motion, HTMLMotionProps } from "framer-motion";

export interface ChipButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  selected?: boolean;
  active?: boolean;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const ChipButton: React.FC<ChipButtonProps> = ({
  children,
  selected = false,
  active = false,
  icon,
  disabled = false,
  className = "",
  type = "button",
  ...props
}) => {
  const isSelected = selected || active;

  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.975 }}
      disabled={disabled}
      type={type}
      aria-pressed={isSelected}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full font-display text-xs font-medium whitespace-nowrap transition-colors transition-transform duration-150 border disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        isSelected
          ? "bg-ink text-paper border-ink dark:bg-accent dark:text-accent-ink dark:border-accent shadow-card"
          : "bg-paper-2 text-ink border-rule hover:border-rule-strong hover:bg-paper-3"
      } ${className}`}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </motion.button>
  );
};
