import React, { useEffect, useState } from "react";
import { Activity, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { GlassCard, AnimatedNumber } from "../ui";
import { marketStream, MarketTick } from "../../services/marketStream";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { apiUrl } from "../../config";

export interface NiftyQuotePayload {
  symbol?: string;
  current_price?: number;
  day_change?: number;
  day_change_pct?: number;
}

export interface MarketPulseProps {
  className?: string;
}

/** Check if Indian National Stock Exchange (NSE/BSE) is currently open: Mon-Fri 09:15-15:30 IST */
export function isIndianMarketOpen(): boolean {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const day = parts.find((p) => p.type === "weekday")?.value;
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);

    if (day === "Sat" || day === "Sun") return false;

    const currentMin = hour * 60 + minute;
    // Normal trading session: 09:15 to 15:30 IST
    return currentMin >= 9 * 60 + 15 && currentMin <= 15 * 60 + 30;
  } catch {
    return false;
  }
}

export const MarketPulse: React.FC<MarketPulseProps> = ({ className = "" }) => {
  const [niftyPrice, setNiftyPrice] = useState(23010.0);
  const [niftyChange, setNiftyChange] = useState(73.25);
  const [niftyChangePct, setNiftyChangePct] = useState(0.32);
  const [lastUpdated, setLastUpdated] = useState<string>("Live");
  const [isMarketOpen, setIsMarketOpen] = useState<boolean>(isIndianMarketOpen());
  const { request } = useAbortableRequest();

  useEffect(() => {
    // Initial fetch for NIFTY 50 live quote snapshot
    const fetchSnapshot = async () => {
      try {
        const data = await request<NiftyQuotePayload>(
          "market-pulse-init",
          apiUrl("/api/market/quote/^NSEI")
        );
        if (data && typeof data.current_price === "number") {
          setNiftyPrice(data.current_price);
          setNiftyChange(data.day_change ?? 0);
          setNiftyChangePct(data.day_change_pct ?? 0);
          setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour12: false }));
        }
      } catch {
        // Fallback to alternative quote path or retain state
        try {
          const fallbackData = await request<NiftyQuotePayload>(
            "market-pulse-fallback",
            apiUrl("/api/v1/market/quote/^NSEI")
          );
          if (fallbackData && typeof fallbackData.current_price === "number") {
            setNiftyPrice(fallbackData.current_price);
            setNiftyChange(fallbackData.day_change ?? 0);
            setNiftyChangePct(fallbackData.day_change_pct ?? 0);
          }
        } catch {
          // Keep resilient fallback
        }
      }
    };
    fetchSnapshot();

    // Check market hours periodically
    const timer = setInterval(() => {
      setIsMarketOpen(isIndianMarketOpen());
    }, 30000);

    // Connect to SSE stream
    const unsubscribe = marketStream.subscribe((tick: MarketTick) => {
      if (
        tick.symbol === "^NSEI" ||
        tick.symbol === "NIFTY" ||
        tick.symbol === "NIFTY 50" ||
        tick.symbol === "NIFTY50"
      ) {
        setNiftyPrice(tick.price);
        if (typeof tick.change === "number") {
          setNiftyChange(tick.change);
          setNiftyChangePct(
            typeof tick.change_pct === "number"
              ? tick.change_pct
              : (tick.change / (tick.price - tick.change || 1)) * 100
          );
        } else if (typeof tick.priceDelta === "number") {
          setNiftyChange(tick.priceDelta);
          const pct = (tick.priceDelta / (tick.price - tick.priceDelta || 1)) * 100;
          setNiftyChangePct(pct);
        }
        setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour12: false }));
      }
    });

    marketStream.connect();

    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, [request]);

  const isPositive = niftyChange >= 0;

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
              National Stock Exchange ·{" "}
              <span className="font-mono font-tabular">{lastUpdated}</span>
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

      <div className="flex items-baseline justify-between gap-3 pt-1">
        <div className="text-2xl font-bold tracking-tight text-ink font-mono font-tabular">
          ₹
          <AnimatedNumber
            value={niftyPrice}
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
            {niftyChange.toFixed(2)} ({isPositive ? "+" : ""}
            {niftyChangePct.toFixed(2)}%)
          </span>
        </div>
      </div>
    </GlassCard>
  );
};
