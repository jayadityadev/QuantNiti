import { useEffect } from "react";
import { useAppStore } from "../../store/useAppStore";
import { marketStream, MarketTick } from "../../services/marketStream";
import type { PortfolioData, PortfolioHoldingItem } from "../../api/portfolioTypes";

/** Keeps the held prices, and the portfolio value derived from them, moving with the live market stream. */
export function useLivePortfolioPrices(activePortfolio: PortfolioData | null): void {
  // Re-subscribe when the set of held symbols changes, not only when its size does
  const holdingSymbolsKey = (activePortfolio?.holdings ?? [])
    .map((h) => h.symbol.replace(".NS", "").toUpperCase())
    .sort()
    .join(",");

  // Real-time market tick subscription for live holdings and portfolio PnL
  useEffect(() => {
    if (!activePortfolio || !activePortfolio.holdings || activePortfolio.holdings.length === 0) {
      return;
    }

    const holdingSymbols = new Set(
      activePortfolio.holdings.map((h) => h.symbol.replace(".NS", "").toUpperCase())
    );

    const unsubscribe = marketStream.subscribe((tick: MarketTick) => {
      const cleanSym = tick.symbol.replace(".NS", "").toUpperCase();
      if (!holdingSymbols.has(cleanSym)) {
        return;
      }

      // Prices are live-only, so they go into the store without writing the device copy on every tick
      useAppStore.setState((state) => ({
        portfolios: state.portfolios.map((p) => {
          if (p.portfolio_id !== activePortfolio.portfolio_id) return p;

          const updatedHoldings: PortfolioHoldingItem[] = p.holdings.map((h) => {
            if (h.symbol.replace(".NS", "").toUpperCase() === cleanSym) {
              const newPrice = tick.price;
              const newCurrentVal = Math.round(h.shares * newPrice);
              const unrealizedPnl = newCurrentVal - h.invested_amount;
              const unrealizedPnlPct =
                h.invested_amount > 0 ? (unrealizedPnl / h.invested_amount) * 100 : 0;
              return {
                ...h,
                current_price: newPrice,
                current_value: newCurrentVal,
                unrealized_pnl: unrealizedPnl,
                unrealized_pnl_pct: parseFloat(unrealizedPnlPct.toFixed(2)),
              };
            }
            return h;
          });

          const totalHoldingsVal = updatedHoldings.reduce(
            (sum, h) => sum + (h.current_value || 0),
            0
          );
          const totalVal = totalHoldingsVal + (p.cash || 0);
          const totalPnl = totalVal - p.initial_capital;
          const totalPnlPct = p.initial_capital > 0 ? (totalPnl / p.initial_capital) * 100 : 0;

          return {
            ...p,
            holdings: updatedHoldings,
            current_value: totalVal,
            total_pnl: totalPnl,
            total_pnl_pct: parseFloat(totalPnlPct.toFixed(2)),
          };
        }),
      }));
    });

    marketStream.connect();

    return () => {
      unsubscribe();
    };
  }, [activePortfolio?.portfolio_id, holdingSymbolsKey]);
}
