import React from "react";
import { HelpCircle } from "lucide-react";

export interface LearnChipProps {
  concept?: string;
  children?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export const LearnChip: React.FC<LearnChipProps> = ({
  concept,
  children,
  onClick,
  className = "",
}) => {
  const content = children || concept || "Learn";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Learn more about ${concept || "concept"}`}
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-display text-xs font-medium whitespace-nowrap text-accent bg-accent-dim hover:bg-accent/15 border border-accent/25 active:scale-95 transition-colors transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${className}`}
    >
      <HelpCircle className="w-3 h-3 text-accent shrink-0" />
      <span>{content}</span>
    </button>
  );
};
