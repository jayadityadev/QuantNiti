import { Transition, Variants } from "framer-motion";

export const springTransition: Transition = {
  type: "spring",
  stiffness: 340,
  damping: 30,
};

export const snappyTransition: Transition = {
  type: "spring",
  stiffness: 440,
  damping: 32,
};

export const smoothTransition: Transition = {
  duration: 0.22,
  ease: [0.16, 1, 0.3, 1],
};

export const fadeInUpVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: smoothTransition,
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.14, ease: [0.7, 0, 0.84, 0] },
  },
};

export const slideUpVariants: Variants = {
  initial: { y: 24, opacity: 0 },
  animate: {
    y: 0,
    opacity: 1,
    transition: smoothTransition,
  },
  exit: {
    y: 16,
    opacity: 0,
    transition: { duration: 0.16, ease: [0.7, 0, 0.84, 0] },
  },
};

export const transitions = {
  spring: springTransition,
  snappy: snappyTransition,
  smooth: smoothTransition,
  fadeInUp: fadeInUpVariants,
  slideUp: slideUpVariants,
};
