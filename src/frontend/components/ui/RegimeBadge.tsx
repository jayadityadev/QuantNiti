import React from "react";

export type MarketRegime = "BULL" | "BEAR" | "SIDEWAYS" | "NEUTRAL" | "HIGH_VOLATILITY" | string;

export interface RegimeBadgeProps {
  regime: MarketRegime;
  size?: "sm" | "md";
  showDot?: boolean;
  onClick?: () => void;
  className?: string;
}

export const RegimeBadge: React.FC<RegimeBadgeProps> = ({
  regime,
  size = "md",
  showDot = false,
  onClick,
  className = "",
}) => {
  const normalized = regime.toUpperCase();

  let colorClasses = "bg-paper-2 text-ink-2 border-rule";
  let displayLabel = regime;

  if (normalized.includes("BULL")) {
    colorClasses = "bg-profit-dim text-emerald-700 dark:text-emerald-400 border-profit/25";
    displayLabel = "Bull market";
  } else if (normalized.includes("BEAR")) {
    colorClasses = "bg-loss-dim text-rose-700 dark:text-rose-400 border-loss/25";
    displayLabel = "Bear market";
  } else if (normalized.includes("SIDEWAYS") || normalized.includes("NEUTRAL") || normalized.includes("CONSOLIDAT")) {
    colorClasses = "bg-[var(--color-warning-subtle)] text-[var(--color-warning)] border-[var(--color-warning)]/25";
    displayLabel = "Sideways range";
  } else if (normalized.includes("VOLATIL")) {
    colorClasses = "bg-accent-dim text-accent border-accent/25";
    displayLabel = "High volatility";
  }

  const sizeClasses =
    size === "sm"
      ? "text-xs px-2.5 py-0.5 gap-1.5"
      : "text-xs px-3 py-1 gap-2";

  return (
    <span
      data-testid="regime-badge"
      role={onClick ? "button" : "status"}
      onClick={onClick}
      tabIndex={onClick ? 0 : undefined}
      className={`inline-flex items-center rounded-input font-display font-medium border whitespace-nowrap transition-colors duration-150 ${
        onClick ? "cursor-pointer hover:opacity-85 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none" : ""
      } ${colorClasses} ${sizeClasses} ${className}`}
    >
      {showDot && (
        <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      )}
      <span>{displayLabel}</span>
    </span>
  );
};
