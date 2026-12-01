import React, { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, X, Compass, Layers } from "lucide-react";
import { StockCard, ExploreStockItem } from "../components/explore/StockCard";
import { StockProfileModal } from "../components/explore/StockProfileModal";
import { useAppStore } from "../store/useAppStore";

import { ProToolsBacktester } from "../components/explore/ProToolsBacktester";
import { abortRegistry } from "../services/abortRegistry";
import { ChipButton } from "../components/ui/ChipButton";
import { apiUrl } from "../config";

const SECTORS = [
  "All",
  "Banking",
  "Technology",
  "Energy",
  "Automobile",
  "Healthcare",
  "Consumer Goods",
  "Metals",
  "Defense",
  "Commodities",
];

const DEFAULT_STOCKS: ExploreStockItem[] = [
  {
    symbol: "GOLDBEES",
    name: "Nippon India ETF Gold BeES",
    sector: "Commodities",
    current_price: 115.2,
    day_change: 0.85,
    day_change_pct: 0.74,
    growth_6m_base_pct: 12.8,
    growth_6m_optimistic_pct: 18.5,
    growth_6m_pessimistic_pct: 5.2,
    regime_suitability_score: 92.0,
    regime_badge: "Strong Buy",
    volume: 8500000,
    asset_class: "COMMODITY_ETF",
    esg_composite: 80.0,
    esg_badge: "Leader",
  },
  {
    symbol: "SILVERBEES",
    name: "Nippon India ETF Silver BeES",
    sector: "Commodities",
    current_price: 173.3,
    day_change: 2.1,
    day_change_pct: 1.23,
    growth_6m_base_pct: 15.2,
    growth_6m_optimistic_pct: 24.0,
    growth_6m_pessimistic_pct: 2.0,
    regime_suitability_score: 85.0,
    regime_badge: "Strong Buy",
    volume: 5400000,
    asset_class: "COMMODITY_ETF",
    esg_composite: 78.0,
    esg_badge: "Leader",
  },
  {
    symbol: "RELIANCE.NS",
    name: "Reliance Industries",
    sector: "Energy",
    current_price: 2980.5,
    day_change: 35.2,
    day_change_pct: 1.19,
    growth_6m_base_pct: 14.5,
    growth_6m_optimistic_pct: 22.0,
    growth_6m_pessimistic_pct: 4.2,
    regime_suitability_score: 88.5,
    regime_badge: "Strong Buy",
    volume: 12500000,
    asset_class: "EQUITY",
    esg_composite: 74.0,
    esg_badge: "Leader",
  },
  {
    symbol: "TCS.NS",
    name: "Tata Consultancy Services",
    sector: "Technology",
    current_price: 4120.0,
    day_change: -18.5,
    day_change_pct: -0.45,
    growth_6m_base_pct: 11.2,
    growth_6m_optimistic_pct: 18.4,
    growth_6m_pessimistic_pct: 2.1,
    regime_suitability_score: 72.0,
    regime_badge: "Hold",
    volume: 3800000,
    asset_class: "EQUITY",
    esg_composite: 82.5,
    esg_badge: "Leader",
  },
  {
    symbol: "HDFCBANK.NS",
    name: "HDFC Bank",
    sector: "Banking",
    current_price: 1640.25,
    day_change: 8.75,
    day_change_pct: 0.54,
    growth_6m_base_pct: 13.8,
    growth_6m_optimistic_pct: 20.5,
    growth_6m_pessimistic_pct: 3.5,
    regime_suitability_score: 82.0,
    regime_badge: "Strong Buy",
    volume: 18200000,
    asset_class: "EQUITY",
    esg_composite: 78.0,
    esg_badge: "Leader",
  },
  {
    symbol: "INFY.NS",
    name: "Infosys Ltd",
    sector: "Technology",
    current_price: 1845.5,
    day_change: 14.2,
    day_change_pct: 0.78,
    growth_6m_base_pct: 12.4,
    growth_6m_optimistic_pct: 19.8,
    growth_6m_pessimistic_pct: 3.0,
    regime_suitability_score: 78.0,
    regime_badge: "Strong Buy",
    volume: 8200000,
    asset_class: "EQUITY",
    esg_composite: 85.0,
    esg_badge: "Leader",
  },
  {
    symbol: "ICICIBANK.NS",
    name: "ICICI Bank",
    sector: "Banking",
    current_price: 1210.8,
    day_change: 11.4,
    day_change_pct: 0.95,
    growth_6m_base_pct: 15.1,
    growth_6m_optimistic_pct: 23.5,
    growth_6m_pessimistic_pct: 5.2,
    regime_suitability_score: 85.0,
    regime_badge: "Strong Buy",
    volume: 14500000,
    asset_class: "EQUITY",
    esg_composite: 76.5,
    esg_badge: "Leader",
  },
  {
    symbol: "TATAMOTORS.NS",
    name: "Tata Motors",
    sector: "Auto",
    current_price: 980.0,
    day_change: -12.0,
    day_change_pct: -1.21,
    growth_6m_base_pct: 6.5,
    growth_6m_optimistic_pct: 12.0,
    growth_6m_pessimistic_pct: -2.0,
    regime_suitability_score: 55.0,
    regime_badge: "Caution",
    volume: 9500000,
    asset_class: "EQUITY",
    esg_composite: 68.0,
    esg_badge: "Average",
  },
  {
    symbol: "SUNPHARMA.NS",
    name: "Sun Pharmaceutical",
    sector: "Healthcare",
    current_price: 1720.0,
    day_change: 18.0,
    day_change_pct: 1.06,
    growth_6m_base_pct: 10.8,
    growth_6m_optimistic_pct: 16.5,
    growth_6m_pessimistic_pct: 3.2,
    regime_suitability_score: 75.0,
    regime_badge: "Hold",
    volume: 4200000,
    asset_class: "EQUITY",
    esg_composite: 71.0,
    esg_badge: "Leader",
  },
  {
    symbol: "ITC.NS",
    name: "ITC Ltd",
    sector: "FMCG",
    current_price: 505.2,
    day_change: 2.1,
    day_change_pct: 0.42,
    growth_6m_base_pct: 9.4,
    growth_6m_optimistic_pct: 14.8,
    growth_6m_pessimistic_pct: 2.5,
    regime_suitability_score: 70.0,
    regime_badge: "Hold",
    volume: 11200000,
    asset_class: "EQUITY",
    esg_composite: 83.0,
    esg_badge: "Leader",
  },
];

function isExploreStockItem(value: unknown): value is ExploreStockItem {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { symbol?: unknown; name?: unknown };
  return typeof candidate.symbol === "string" && typeof candidate.name === "string";
}

export const ExplorePage: React.FC = () => {
  const { allExploreStocks, setAllExploreStocks, setSelectedStockSymbol } =
    useAppStore();

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [activeModalSymbol, setActiveModalSymbol] = useState<string | null>(null);

  // Fetch stocks on mount with async cancellation seam
  useEffect(() => {
    const signal = abortRegistry.register("explore-stocks");

    fetch(apiUrl("/api/explore/stocks"), { signal })
      .then((res) => {
        if (!res.ok) throw new Error("Explore stocks API failed");
        return res.json() as Promise<unknown>;
      })
      .then((data) => {
        if (Array.isArray(data)) {
          const valid = data.filter(isExploreStockItem);
          if (valid.length > 0) {
            setAllExploreStocks(valid);
          } else if (allExploreStocks.length === 0) {
            setAllExploreStocks(DEFAULT_STOCKS);
          }
        } else if (allExploreStocks.length === 0) {
          setAllExploreStocks(DEFAULT_STOCKS);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        if (allExploreStocks.length === 0) {
          setAllExploreStocks(DEFAULT_STOCKS);
        }
      });

    return () => {
      abortRegistry.abort("explore-stocks");
    };
  }, [setAllExploreStocks]);

  const stockList: ExploreStockItem[] =
    allExploreStocks.length > 0
      ? (allExploreStocks as ExploreStockItem[])
      : DEFAULT_STOCKS;

  // In-memory search and sector filtering
  const filteredStocks = useMemo(() => {
    return stockList.filter((stock) => {
      const matchesSearch =
        searchQuery.trim() === "" ||
        stock.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (stock.name ?? "").toLowerCase().includes(searchQuery.toLowerCase());

      const matchesSector = (() => {
        if (selectedSector === "All") return true;
        const s = selectedSector.toLowerCase();
        const st = (stock.sector || "").toLowerCase();
        if (s === "banking" || s === "finance") {
          return st.includes("financial") || st.includes("bank");
        }
        if (s === "technology" || s === "it") {
          return st.includes("tech") || st.includes("information");
        }
        if (s === "energy") {
          return st.includes("energy") || st.includes("power") || st.includes("oil");
        }
        if (s === "automobile" || s === "auto") return st.includes("auto");
        if (s === "healthcare") return st.includes("health") || st.includes("pharma");
        if (s === "consumer goods" || s === "fmcg" || s === "consumer") {
          return st.includes("consumer") || st.includes("fmcg") || st.includes("retail");
        }
        if (s === "metals" || s === "metal") {
          return st.includes("metal") || st.includes("mining");
        }
        if (s === "commodities") {
          return (
            st.includes("commodit") ||
            st.includes("gold") ||
            st.includes("silver") ||
            stock.asset_class === "COMMODITY_ETF"
          );
        }
        if (s === "defense") return st.includes("defense");
        return st.includes(s) || st === s;
      })();

      return matchesSearch && matchesSector;
    });
  }, [stockList, searchQuery, selectedSector]);

  const handleSelectStock = (stock: ExploreStockItem) => {
    setActiveModalSymbol(stock.symbol);
    setSelectedStockSymbol(stock.symbol);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setActiveModalSymbol(null);
    setSelectedStockSymbol(null);
  };

  // Staggered motion container
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
      },
    },
  };

  return (
    <div className="w-full max-w-7xl mx-auto flex flex-col gap-5 p-4 md:p-6">
      <h1 className="sr-only">Explore Page</h1>

      {/* Header Banner */}
      <div className="flex items-end justify-between gap-4 pb-1 border-b border-rule">
        <div>
          <div className="flex items-center gap-1.5 text-accent mb-1">
            <Compass className="w-4 h-4 shrink-0" />
            <span className="text-xs font-medium">Market intelligence</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink tracking-tight pb-2">
            Explore universe
          </h2>
        </div>
        <div className="text-right pb-2">
          <span className="text-xs font-medium text-ink-muted">
            <span className="font-mono num font-semibold text-ink">
              {filteredStocks.length}
            </span>{" "}
            Assets
          </span>
        </div>
      </div>

      {/* Search & Sector Filter Controls */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search stocks or symbols (e.g. RELIANCE, TCS)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[42px] pl-10 pr-10 py-2.5 rounded-input bg-[var(--bg-card)] border border-rule text-sm font-medium text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 motion-reduce:transition-none shadow-card"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink hover:bg-paper-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed rounded-full transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Horizontal Sector Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar md:flex-wrap md:overflow-visible">
          {SECTORS.map((sector) => (
            <ChipButton
              key={sector}
              active={selectedSector === sector}
              onClick={() => setSelectedSector(sector)}
              className="shrink-0"
            >
              {sector}
            </ChipButton>
          ))}
        </div>
      </div>

      {/* Stock Cards Grid */}
      {filteredStocks.length > 0 ? (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))] gap-5"
        >
          {filteredStocks.map((stock) => (
            <StockCard
              key={stock.symbol}
              stock={stock}
              onSelect={handleSelectStock}
            />
          ))}
        </motion.div>
      ) : (
        <div className="p-8 text-center rounded-card bg-paper-2 border border-rule">
          <Layers className="w-8 h-8 text-ink-muted mx-auto mb-2 opacity-60" />
          <h3 className="font-display font-semibold text-sm text-ink">
            No matching assets found
          </h3>
          <p className="text-xs text-ink-muted mt-1">
            Try adjusting your search query or switching sector filters.
          </p>
        </div>
      )}

      {/* Pro Tools: Strategy Backtester Toggle */}
      <ProToolsBacktester />

      {/* 360 Stock Intelligence Profile Modal */}
      <StockProfileModal
        symbol={activeModalSymbol}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
      />
    </div>
  );
};
