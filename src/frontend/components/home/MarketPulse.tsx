import React, { useEffect, useState } from "react";
import { Activity, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { GlassCard, AnimatedNumber, AsyncState } from "../ui";
import { marketStream, MarketTick } from "../../services/marketStream";
import { getQuote } from "../../api/endpoints";
import { useApi } from "../../hooks/useApi";
import { useMarketClock } from "../../hooks/useMarketClock";
import { formatPercent } from "../../utils/formatters";

export interface MarketPulseProps {
  className?: string;
}

interface NiftyReading {
  price: number;
  change: number;
  changePct: number;
  updatedAt: string;
  /** The quote came from the backend's simulator, not the exchange */
  simulated: boolean;
}

const NIFTY_SYMBOLS = new Set(["^NSEI", "NIFTY", "NIFTY 50", "NIFTY50"]);

const clockTime = () => new Date().toLocaleTimeString("en-IN", { hour12: false });

export const MarketPulse: React.FC<MarketPulseProps> = ({ className = "" }) => {
  const isMarketOpen = useMarketClock().isMarketHours;
  const { data: quote, loading, error, refetch } = useApi((signal) => getQuote("^NSEI", signal), []);
  const [reading, setReading] = useState<NiftyReading | null>(null);

  // The quote snapshot is the first reading; live ticks replace it
  useEffect(() => {
    if (quote) {
      setReading({
        price: quote.current_price,
        change: quote.day_change,
        changePct: quote.day_change_pct,
        updatedAt: clockTime(),
        simulated: quote.is_synthetic,
      });
    }
  }, [quote]);

  useEffect(() => {
    const unsubscribe = marketStream.subscribe((tick: MarketTick) => {
      if (!NIFTY_SYMBOLS.has(tick.symbol)) return;
      const change = typeof tick.change === "number" ? tick.change : tick.priceDelta;
      const changePct =
        typeof tick.change_pct === "number" ? tick.change_pct : (change / (tick.price - change || 1)) * 100;
      setReading({ price: tick.price, change, changePct, updatedAt: clockTime(), simulated: false });
    });
    marketStream.connect();
    return unsubscribe;
  }, []);

  const isPositive = (reading?.change ?? 0) >= 0;

  return (
    <GlassCard
      data-testid="market-pulse-card"
      className={`p-5 flex flex-col gap-3 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
              NIFTY 50
            </h3>
            <span className="font-body text-xs text-ink-muted block truncate">
              National Stock Exchange
              {reading && (
                <>
                  {" "}
                  · <span className="font-mono font-tabular">{reading.updatedAt}</span>
                  {reading.simulated && " · Simulated price"}
                </>
              )}
            </span>
          </div>
        </div>

        {isMarketOpen ? (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-accent-dim border-accent/25 text-accent whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-accent motion-safe:animate-pulse motion-reduce:animate-none" />
            <span>Market Open</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-warning-subtle border-warning/25 text-warning whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-warning" />
            <span>Market Closed</span>
          </div>
        )}
      </div>

      <AsyncState loading={loading} error={error} onRetry={refetch} compact>
        {reading && (
          <div className="flex items-baseline justify-between gap-3 pt-1">
            <div className="text-2xl font-bold tracking-tight text-ink font-mono font-tabular">
              ₹
              <AnimatedNumber
                value={reading.price}
                formatter={(v) =>
                  v.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
                }
              />
            </div>

            <div
              className={`inline-flex items-center gap-1 font-semibold text-xs px-2.5 py-1 rounded-input font-mono font-tabular border whitespace-nowrap ${
                isPositive
                  ? "bg-profit-dim text-profit border-profit/25"
                  : "bg-loss-dim text-loss border-loss/25"
              }`}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isPositive ? "+" : ""}
                {reading.change.toFixed(2)} ({isPositive ? "+" : ""}
                {formatPercent(reading.changePct, 2)})
              </span>
            </div>
          </div>
        )}
      </AsyncState>
    </GlassCard>
  );
};
