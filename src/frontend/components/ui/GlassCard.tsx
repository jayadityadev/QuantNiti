import React from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { fadeInUpVariants } from "./transitions";

export interface GlassCardProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  highlight?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = "",
  delay = 0,
  highlight = true,
  ...props
}) => {
  return (
    <motion.div
      variants={fadeInUpVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={{ delay }}
      className={`relative overflow-hidden rounded-card bg-[var(--bg-card)] border border-rule shadow-card transition-colors duration-150 ${
        highlight
          ? "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-rule-strong/40"
          : ""
      } ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
};
