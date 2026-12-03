import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, X, Compass, Layers } from "lucide-react";
import { StockCard } from "../components/explore/StockCard";
import { StockProfileModal } from "../components/explore/StockProfileModal";
import { ProToolsBacktester } from "../components/explore/ProToolsBacktester";
import { ChipButton } from "../components/ui/ChipButton";
import { AsyncState } from "../components/ui";
import { getExploreStocks } from "../api/endpoints";
import { useApi } from "../hooks/useApi";
import type { ExploreStockSummary } from "../api/types";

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

export const ExplorePage: React.FC = () => {
  const { data, loading, error, refetch } = useApi(getExploreStocks, []);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [activeModalSymbol, setActiveModalSymbol] = useState<string | null>(null);

  // In-memory search and sector filtering
  const filteredStocks = useMemo(() => {
    return (data ?? []).filter((stock) => {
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
  }, [data, searchQuery, selectedSector]);

  const handleSelectStock = (stock: ExploreStockSummary) => {
    setActiveModalSymbol(stock.symbol);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setActiveModalSymbol(null);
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
        {data && (
          <div className="text-right pb-2">
            <span className="text-xs font-medium text-ink-muted">
              <span className="font-mono num font-semibold text-ink">
                {filteredStocks.length}
              </span>{" "}
              Assets
            </span>
          </div>
        )}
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
      <AsyncState
        loading={loading}
        error={error}
        onRetry={refetch}
        isEmpty={data?.length === 0}
        emptyTitle="No assets available"
        emptyMessage="The server returned an empty universe."
      >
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
      </AsyncState>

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
