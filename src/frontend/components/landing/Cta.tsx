import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export type CtaTone = "dark" | "light" | "cobalt";

const PRIMARY: Record<CtaTone, string> = {
  dark: "bg-accent-secondary text-graphite focus-visible:ring-accent-secondary",
  light: "bg-accent text-accent-ink focus-visible:ring-accent",
  cobalt: "bg-graphite text-graphite-ink focus-visible:ring-graphite-ink",
};
const QUIET: Record<CtaTone, string> = {
  dark: "text-graphite-ink/80 hover:text-graphite-ink focus-visible:ring-accent-secondary",
  light: "text-ink-2 hover:text-ink focus-visible:ring-accent",
  cobalt: "text-accent-ink/90 hover:text-accent-ink focus-visible:ring-accent-ink",
};
const BASE =
  "inline-flex items-center justify-center gap-2 rounded-input font-medium transition-[transform,opacity,color] duration-[150ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent motion-reduce:transition-none";

/** The primary call to action: goes to sign up. */
export const GetStartedLink: React.FC<{ tone: CtaTone; size?: "sm" | "lg"; className?: string }> = ({ tone, size = "lg", className = "" }) => (
  <Link
    to="/signup"
    className={`${BASE} ${PRIMARY[tone]} hover:opacity-90 active:scale-[0.98] motion-reduce:active:scale-100 ${size === "lg" ? "min-h-[52px] px-6 text-base" : "min-h-[44px] px-4 text-sm"} ${className}`}
  >
    Get started
    <ArrowRight className="h-4 w-4" aria-hidden="true" />
  </Link>
);

/** Quiet text link to log in. */
export const LogInLink: React.FC<{ tone: CtaTone; large?: boolean; className?: string }> = ({ tone, large, className = "" }) => (
  <Link to="/login" className={`${BASE} min-h-[44px] px-2 ${large ? "text-base" : "text-sm"} ${QUIET[tone]} ${className}`}>
    Log in
  </Link>
);

/** Guest entry: the quiz first, then the app. */
export const ExploreLink: React.FC<{ tone: CtaTone; className?: string; onClick?: () => void }> = ({ tone, className = "", onClick }) => (
  <Link to="/onboarding" onClick={onClick} className={`${BASE} min-h-[44px] px-2 text-base underline underline-offset-4 ${QUIET[tone]} ${className}`}>
    Explore without an account
  </Link>
);
