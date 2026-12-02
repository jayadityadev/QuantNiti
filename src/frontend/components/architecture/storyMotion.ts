/* One easing family and a short list of durations for the whole architecture story. */
import type { TargetAndTransition, Variants } from "framer-motion";

export const EASE = [0.16, 1, 0.3, 1] as const;
export const DUR = { micro: 0.16, short: 0.35, enter: 0.55, long: 0.7 } as const;
export const STAGGER = 0.06;
export const SPRING = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const;

/** Variants for svg parts: "off" before the illustration enters view, "on" once it has. */
export const v = (off: TargetAndTransition, on: TargetAndTransition, delay = 0, duration: number = DUR.enter): Variants => ({
  off,
  on: { ...on, transition: { duration, delay, ease: EASE } },
});

/** A stroke that draws itself. */
export const draw = (delay = 0, duration: number = DUR.enter): Variants =>
  v({ pathLength: 0, opacity: 0 }, { pathLength: 1, opacity: 1 }, delay, duration);

/** Number roll: slow, with a long deceleration so the last digits land gently. One place to tune. */
export const COUNT = { enter: 1.5, toggle: 0.75, ease: [0.25, 1, 0.5, 1] as const } as const;
