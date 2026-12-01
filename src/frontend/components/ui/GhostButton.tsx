import React from "react";
import { motion, HTMLMotionProps } from "framer-motion";

export interface GhostButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export const GhostButton: React.FC<GhostButtonProps> = ({
  children,
  icon,
  disabled = false,
  fullWidth = false,
  className = "",
  type = "button",
  ...props
}) => {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.985 }}
      disabled={disabled}
      type={type}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded-input font-display font-medium text-sm whitespace-nowrap text-accent hover:bg-accent-dim active:bg-accent-dim/80 border border-transparent hover:border-rule disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper transition-colors transition-transform duration-150 ${
        fullWidth ? "w-full" : ""
      } ${className}`}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </motion.button>
  );
};
