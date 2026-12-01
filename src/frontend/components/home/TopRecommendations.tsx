import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Flame, ArrowRight, TrendingUp } from "lucide-react";
import { GlassCard } from "../ui";
import { useAppStore } from "../../store/useAppStore";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { apiUrl } from "../../config";

export interface ExploreStock {
  symbol: string;
  name?: string;
  sector?: string;
  current_price?: number;
  growth_6m_base_pct?: number;
  day_change_pct?: number;
}

export type ExploreStocksApiResponse =
  | ExploreStock[]
  | { stocks: ExploreStock[] };

export interface TopRecommendationsProps {
  className?: string;
}

export const TopRecommendations: React.FC<TopRecommendationsProps> = ({ className = "" }) => {
  const shouldReduceMotion = useReducedMotion();
  const allExploreStocks = useAppStore((state) => state.allExploreStocks) as ExploreStock[];
  const setAllExploreStocks = useAppStore((state) => state.setAllExploreStocks);
  const setSelectedStockSymbol = useAppStore((state) => state.setSelectedStockSymbol);
  const { request } = useAbortableRequest();

  useEffect(() => {
    if (!allExploreStocks || allExploreStocks.length === 0) {
      const fetchStocks = async () => {
        try {
          const data = await request<ExploreStocksApiResponse>(
            "home-stocks",
            apiUrl("/api/v1/stocks/explore")
          );
          if (Array.isArray(data) && data.length > 0) {
            setAllExploreStocks(data);
          } else if (data && !Array.isArray(data) && Array.isArray(data.stocks)) {
            setAllExploreStocks(data.stocks);
          }
        } catch (err: unknown) {
          // Never inject fabricated prices into the shared store on fetch error
          console.warn("Unable to fetch live explore stocks:", err);
        }
      };
      fetchStocks();
    }
  }, [allExploreStocks, setAllExploreStocks, request]);

  const topPicks = [...(allExploreStocks || [])]
    .sort((a, b) => (b.growth_6m_base_pct ?? 0) - (a.growth_6m_base_pct ?? 0))
    .slice(0, 4);

  return (
    <GlassCard className={`p-5 flex flex-col gap-4 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Flame className="w-4 h-4 text-accent" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
              Top Regime Picks
            </h3>
            <span className="font-body text-xs text-ink-muted block truncate">
              High Regime Alpha Scoring
            </span>
          </div>
        </div>

        <Link
          to="/explore"
          aria-label="View all 50 universe stocks"
          className="text-xs font-display font-medium text-accent hover:underline active:opacity-80 flex items-center gap-1 rounded-input px-1.5 py-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span>Explore All</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="flex flex-col divide-y divide-rule">
        {topPicks.length === 0 ? (
          <div className="p-4 text-center rounded-input bg-paper-2">
            <span className="font-body text-xs text-ink-muted">
              Telemetry syncing with live NSE feeds…
            </span>
          </div>
        ) : (
          topPicks.map((stock, index) => {
            const growth = stock.growth_6m_base_pct ?? 12.5;

            return (
              <motion.div
                key={stock.symbol}
                initial={shouldReduceMotion ? false : { opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { delay: index * 0.05, duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                }
              >
                <Link
                  to="/explore"
                  onClick={() => setSelectedStockSymbol(stock.symbol)}
                  className="flex items-center justify-between py-3 px-2 -mx-2 rounded-input hover:bg-paper-2 active:bg-paper-3 transition-colors duration-150 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-input bg-accent-dim text-accent font-mono font-tabular font-semibold text-xs flex items-center justify-center group-hover:bg-accent group-hover:text-accent-ink transition-colors duration-150 shrink-0">
                      {stock.symbol.slice(0, 3)}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-mono font-tabular text-xs font-semibold text-ink truncate">
                        {stock.symbol}
                      </span>
                      <span className="font-body text-xs text-ink-muted truncate">
                        {stock.sector || "NIFTY 50"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <span className="text-xs font-semibold font-mono font-tabular text-ink">
                      ₹{stock.current_price?.toLocaleString("en-IN", { maximumFractionDigits: 1 }) || "0"}
                    </span>
                    <span className="text-xs font-medium text-profit font-mono font-tabular flex items-center gap-0.5">
                      <TrendingUp className="w-3 h-3 shrink-0" />
                      <span>+{growth.toFixed(1)}%</span>{" "}
                      <span className="font-body text-ink-muted">(6M)</span>
                    </span>
                  </div>
                </Link>
              </motion.div>
            );
          })
        )}
      </div>
    </GlassCard>
  );
};
