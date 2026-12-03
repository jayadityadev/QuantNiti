import React from "react";
import { motion, useReducedMotion } from "framer-motion";

export type SlideDirection = "forward" | "backward";

export interface StepSlideProps {
  direction: SlideDirection;
  className?: string;
  children: React.ReactNode;
}

/** One wizard step sliding in from the side it was reached from. Render it inside an AnimatePresence. */
export const StepSlide: React.FC<StepSlideProps> = ({ direction, className, children }) => {
  const shouldReduceMotion = useReducedMotion();

  const variants = {
    enter: (dir: SlideDirection) => ({
      x: shouldReduceMotion ? 0 : dir === "forward" ? 24 : -24,
      opacity: 0,
    }),
    center: { x: 0, opacity: 1 },
    exit: (dir: SlideDirection) => ({
      x: shouldReduceMotion ? 0 : dir === "forward" ? -24 : 24,
      opacity: 0,
    }),
  };

  const transition = shouldReduceMotion
    ? { duration: 0.1 }
    : { type: "spring" as const, stiffness: 320, damping: 28 };

  return (
    <motion.div
      custom={direction}
      variants={variants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={transition}
      className={className}
    >
      {children}
    </motion.div>
  );
};
