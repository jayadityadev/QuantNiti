import React from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Sparkles, AlertCircle, MinusCircle } from "lucide-react";
import { AnimatedNumber } from "../ui/AnimatedNumber";

export interface ExploreStockItem {
  symbol: string;
  name: string;
  sector: string;
  current_price: number;
  day_change: number;
  day_change_pct: number;
  growth_6m_base_pct: number;
  growth_6m_optimistic_pct: number;
  growth_6m_pessimistic_pct: number;
  regime_suitability_score: number;
  regime_badge: string;
  volume?: number;
  asset_class?: string;
  esg_composite?: number;
  esg_badge?: string;
}

export interface StockCardProps {
  stock: ExploreStockItem;
  onSelect: (stock: ExploreStockItem) => void;
}

interface RegimeBadgeStyle {
  label: string;
  badgeClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

function getRegimeBadgeStyle(regimeBadge: string): RegimeBadgeStyle {
  const badgeLower = regimeBadge.toLowerCase();

  if (badgeLower.includes("strong buy") || badgeLower.includes("buy")) {
    return {
      label: "Strong Buy",
      badgeClass: "bg-profit-dim text-profit",
      icon: Sparkles,
    };
  }

  if (
    badgeLower.includes("caution") ||
    badgeLower.includes("reduce") ||
    badgeLower.includes("sell")
  ) {
    return {
      label: "Caution",
      badgeClass: "bg-loss-dim text-loss",
      icon: AlertCircle,
    };
  }

  return {
    label: "Hold",
    badgeClass: "bg-warning-subtle text-warning",
    icon: MinusCircle,
  };
}

export const StockCard: React.FC<StockCardProps> = ({ stock, onSelect }) => {
  const dayChangePct = stock?.day_change_pct ?? 0;
  const isPositive = dayChangePct >= 0;

  const badgeConfig = getRegimeBadgeStyle(stock?.regime_badge || "");
  const BadgeIcon = badgeConfig.icon;

  // Calculate 6M forecast bar percentage bounds
  const pessimisticPct = stock?.growth_6m_pessimistic_pct ?? 0;
  const optimisticPct = stock?.growth_6m_optimistic_pct ?? 20;
  const basePct = stock?.growth_6m_base_pct ?? 10;

  const minRange = Math.min(0, pessimisticPct);
  const maxRange = Math.max(30, optimisticPct);
  const rangeSpan = Math.max(1, maxRange - minRange);
  const baseOffsetPct = Math.max(
    10,
    Math.min(90, ((basePct - minRange) / rangeSpan) * 100)
  );

  return (
    <motion.div
      data-testid={`stock-card-${stock.symbol}`}
      tabIndex={0}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.15 }}
      onClick={() => onSelect(stock)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(stock);
        }
      }}
      className="w-full text-left cursor-pointer select-none rounded-card bg-[var(--bg-card)] border border-rule shadow-card p-4 flex flex-col justify-between h-full hover:border-rule-strong active:scale-[0.985] aria-disabled:opacity-50 aria-disabled:pointer-events-none transition-colors duration-150 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent group"
    >
      {/* Top Row: Symbol, Sector, and Regime Suitability Badge */}
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-mono num font-semibold tracking-tight text-ink-muted group-hover:text-accent transition-colors duration-150 motion-reduce:transition-none">
              {stock.symbol}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent-dim text-accent font-medium whitespace-nowrap">
              {stock.sector}
            </span>
          </div>
          <h3 className="font-display font-semibold text-base text-ink mt-1 leading-snug line-clamp-1">
            {stock.name}
          </h3>
        </div>

        {/* Tonal Regime Suitability Badge */}
        <div
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap ${badgeConfig.badgeClass}`}
        >
          <BadgeIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{badgeConfig.label}</span>
        </div>
      </div>

      {/* Middle Row: Price & Day Change */}
      <div className="my-3.5 flex items-baseline justify-between gap-2 w-full">
        <span className="font-display text-xl font-bold text-ink tracking-tight font-mono num">
          ₹<AnimatedNumber value={stock.current_price} formatter={(v) => v.toFixed(2)} />
        </span>

        <div
          className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full font-mono num ${
            isPositive
              ? "bg-profit-dim text-profit"
              : "bg-loss-dim text-loss"
          }`}
        >
          {isPositive ? (
            <TrendingUp className="w-3 h-3 shrink-0" />
          ) : (
            <TrendingDown className="w-3 h-3 shrink-0" />
          )}
          <span>
            {isPositive ? "+" : ""}
            {dayChangePct.toFixed(2)}%
          </span>
        </div>
      </div>

      {/* Bottom Row: 6M Forecast Range Visual Bar */}
      <div className="pt-2.5 border-t border-rule w-full">
        <div className="flex items-center justify-between text-xs text-ink-muted mb-1.5 font-medium">
          <span className="flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-accent shrink-0" />
            <span>6M Forecast Range</span>
          </span>
          <span className="font-semibold text-accent">
            <span className="font-mono num">
              {basePct >= 0 ? "+" : ""}
              {basePct.toFixed(1)}%
            </span>{" "}
            base
          </span>
        </div>

        {/* Visual Progress / Range Bar */}
        <div
          data-testid="forecast-6m-bar"
          className="w-full h-2 rounded-full bg-paper-3 relative overflow-hidden flex items-center"
          title={`6M Forecast: Pessimistic ${pessimisticPct}% to Optimistic ${optimisticPct}%`}
        >
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${baseOffsetPct}%` }}
          />
          <div
            className="absolute w-1.5 h-3 bg-paper rounded-full"
            style={{ left: `calc(${baseOffsetPct}% - 3px)` }}
          />
        </div>

        {/* Range Labels */}
        <div className="flex justify-between text-[11px] text-ink-muted mt-1.5">
          <span>
            Low:{" "}
            <span className="font-mono num text-ink-2">
              {pessimisticPct.toFixed(0)}%
            </span>
          </span>
          <span>
            High:{" "}
            <span className="font-mono num text-profit">
              +{optimisticPct.toFixed(0)}%
            </span>
          </span>
        </div>
      </div>
    </motion.div>
  );
};
