import React, { useState, useEffect } from "react";
import { Plus, Trash2, Check, FileText } from "lucide-react";
import { useAppStore, RiskPersona } from "../../store/useAppStore";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { DemoPortfolio } from "./DemoPortfolio";
import { PortfolioHeroCard } from "./PortfolioHeroCard";
import { HoldingsTable } from "./HoldingsTable";
import { RebalanceBanner } from "./RebalanceBanner";
import { CompoundingTrajectoryChart } from "./CompoundingTrajectoryChart";
import { CreatePortfolioModal } from "./CreatePortfolioModal";
import { PrimaryButton } from "../ui/PrimaryButton";
import { apiUrl } from "../../config";
import { marketStream, MarketTick } from "../../services/marketStream";
import {
  PortfolioData,
  PortfolioHoldingItem,
  CompoundingTrajectoryData,
  getDemoCompoundingTrajectory,
  DEMO_HOLDINGS,
} from "./demoPortfolioData";

export const PortfolioPage: React.FC = () => {
  const {
    portfolios,
    activePortfolioId,
    setActivePortfolioId,
    setPortfolios,
    setActiveTab,
    riskPersona,
    openModal,
  } = useAppStore();

  const { request } = useAbortableRequest();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isRebalancing, setIsRebalancing] = useState(false);
  const [trajectoryData, setTrajectoryData] = useState<CompoundingTrajectoryData | null>(null);

  // Load existing real portfolios from backend if empty in memory
  useEffect(() => {
    fetch(apiUrl("/api/v1/portfolios"))
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (Array.isArray(data) && data.length > 0) {
          const typedPortfolios = data as PortfolioData[];
          setPortfolios(typedPortfolios);
          if (!activePortfolioId) {
            setActivePortfolioId(typedPortfolios[0].portfolio_id);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Determine active portfolio
  const typedPortfolios = portfolios as PortfolioData[];
  const activePortfolio: PortfolioData | null =
    typedPortfolios.find((p) => p.portfolio_id === activePortfolioId) ||
    typedPortfolios[0] ||
    null;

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

      setPortfolios(
        typedPortfolios.map((p) => {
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
        })
      );
    });

    marketStream.connect();

    return () => {
      unsubscribe();
    };
  }, [activePortfolio?.portfolio_id, activePortfolio?.holdings?.length]);

  // Fetch compounding projection when active portfolio changes
  useEffect(() => {
    if (!activePortfolio) {
      setTrajectoryData(null);
      return;
    }

    let isMounted = true;

    async function loadTrajectory() {
      if (!activePortfolio) return;
      try {
        const response = (await request(
          "portfolio-compounding",
          apiUrl("/api/portfolio/compounding"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              portfolio_id: activePortfolio.portfolio_id,
              initial_lump_sum: activePortfolio.current_value,
              tenure_years: 10,
            }),
          }
        )) as CompoundingTrajectoryData | null;

        if (isMounted && response?.yearly_trajectories) {
          setTrajectoryData(response);
          return;
        }
      } catch {
        // Fallback gracefully to local calculation if API is unavailable
      }

      if (isMounted) {
        setTrajectoryData(getDemoCompoundingTrajectory(activePortfolio.current_value));
      }
    }

    loadTrajectory();

    return () => {
      isMounted = false;
    };
  }, [activePortfolio?.portfolio_id, activePortfolio?.current_value]);

  // Handle portfolio creation
  const handleCreatePortfolio = async (data: {
    name: string;
    capital: number;
    riskPersona: RiskPersona;
  }) => {
    const newHoldings: PortfolioHoldingItem[] = DEMO_HOLDINGS.map((h) => {
      const targetAllocation = h.weight * data.capital;
      const shares = Math.max(1, Math.floor(targetAllocation / h.current_price));
      const invested_amount = shares * h.current_price;
      const current_value = invested_amount;
      return {
        ...h,
        shares,
        buy_price: h.current_price,
        invested_amount,
        current_value,
        unrealized_pnl: 0,
        unrealized_pnl_pct: 0,
        pnl_1d: Math.round(invested_amount * 0.008),
        pnl_1d_pct: 0.8,
      };
    });

    const invested_capital = newHoldings.reduce(
      (sum, h) => sum + h.invested_amount,
      0
    );
    const cash = Math.max(0, data.capital - invested_capital);

    const newPortfolio: PortfolioData = {
      portfolio_id: `port_${Date.now()}`,
      name: data.name,
      initial_capital: data.capital,
      cash,
      invested_capital,
      current_value: invested_capital + cash,
      total_pnl: 0,
      total_pnl_pct: 0,
      pnl_1d: newHoldings.reduce((sum, h) => sum + h.pnl_1d, 0),
      pnl_1d_pct: 0.8,
      max_drawdown_pct: 0.0,
      holdings: newHoldings,
      benchmark_comparison: {
        portfolio_return_pct: 0,
        nifty_return_pct: 0,
        bank_fd_return_pct: 0,
        alpha_vs_nifty: 0,
        alpha_vs_fd: 0,
      },
      initial_regime: "BULL_TRENDING",
      current_regime: "BULL_TRENDING",
      risk_persona: data.riskPersona || riskPersona,
      horizon: "6M",
      created_at: new Date().toISOString(),
      as_of_date: new Date().toISOString().split("T")[0],
    };

    const nextPortfolios = [...typedPortfolios, newPortfolio];
    setPortfolios(nextPortfolios);
    setActivePortfolioId(newPortfolio.portfolio_id);
  };

  // Handle portfolio deletion
  const handleDeleteActivePortfolio = () => {
    if (!activePortfolio) return;
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${activePortfolio.name}"? This action cannot be undone.`
    );
    if (!confirmDelete) return;

    const remaining = typedPortfolios.filter(
      (p) => p.portfolio_id !== activePortfolio.portfolio_id
    );
    setPortfolios(remaining);
  };

  // Handle regime-shift rebalance
  const handleApplyRebalance = async () => {
    if (!activePortfolio) return;
    setIsRebalancing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const updatedPortfolios = typedPortfolios.map((p) => {
        if (p.portfolio_id === activePortfolio.portfolio_id) {
          return {
            ...p,
            rebalance_alert: undefined,
          };
        }
        return p;
      });
      setPortfolios(updatedPortfolios);
    } finally {
      setIsRebalancing(false);
    }
  };

  const hasRealPortfolios = typedPortfolios.length > 0;

  return (
    <div className="flex flex-col min-h-full max-w-7xl mx-auto p-4 md:p-6 pb-20 space-y-5">
      {/* Top Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink tracking-tight">
            Portfolio Page
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            {hasRealPortfolios
              ? "Live Mark-To-Market and Compounding Engine"
              : "Explore simulated paper portfolios & compounding"}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {hasRealPortfolios && (
            <button
              type="button"
              onClick={handleDeleteActivePortfolio}
              className="p-2.5 min-h-[40px] rounded-input text-loss hover:bg-loss-dim active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed transition-colors border border-rule text-xs inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              title="Delete Portfolio"
              aria-label="Delete Portfolio"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => openModal("orderSheet")}
            className="px-3.5 py-2 min-h-[40px] rounded-input bg-[var(--bg-card)] text-ink hover:bg-paper-2 active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed transition-colors border border-rule text-xs inline-flex items-center gap-1.5 font-display font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            title="Export 1-Click Order Sheet"
            aria-label="Order Sheet"
          >
            <FileText className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>Order Sheet</span>
          </button>
          <PrimaryButton
            onClick={() => setIsCreateModalOpen(true)}
            icon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            className="text-xs py-2 px-3.5"
          >
            New Goal
          </PrimaryButton>
        </div>
      </div>

      {/* Multi-Portfolio Selector (Real State only) */}
      {hasRealPortfolios && (
        <div className="flex items-center gap-2 flex-wrap">
          {typedPortfolios.map((p) => {
            const isSelected = p.portfolio_id === activePortfolio?.portfolio_id;
            return (
              <button
                key={p.portfolio_id}
                type="button"
                onClick={() => setActivePortfolioId(p.portfolio_id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-display font-medium whitespace-nowrap transition-colors active:scale-[0.985] inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isSelected
                    ? "bg-ink text-paper shadow-card"
                    : "bg-paper-2 text-ink-muted hover:text-ink border border-rule"
                }`}
              >
                {isSelected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content Area */}
      {!hasRealPortfolios || !activePortfolio ? (
        <DemoPortfolio onNavigateToGrow={() => setActiveTab("grow")} />
      ) : (
        <div className="space-y-5">
          {/* Rebalance Banner if triggered */}
          {activePortfolio.rebalance_alert?.is_rebalance_recommended && (
            <RebalanceBanner
              portfolioId={activePortfolio.portfolio_id}
              isRebalanceRecommended={true}
              triggerReason={activePortfolio.rebalance_alert.trigger_reason}
              onApplyRebalance={handleApplyRebalance}
              isApplying={isRebalancing}
            />
          )}

          {/* Hero Metric Card and Compounding Trajectory Chart in 12-col Bento summary split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <PortfolioHeroCard
              portfolio={activePortfolio}
              isDemo={false}
              className={`h-full ${trajectoryData ? "lg:col-span-5" : "lg:col-span-12"}`}
            />
            {trajectoryData && (
              <CompoundingTrajectoryChart
                trajectory={trajectoryData}
                isDemo={false}
                className="h-full lg:col-span-7"
              />
            )}
          </div>

          {/* Holdings Table */}
          <HoldingsTable
            holdings={activePortfolio.holdings}
            isDemo={false}
            riskMetrics={activePortfolio.risk_metrics}
          />
        </div>
      )}

      {/* Goal / Virtual Portfolio Creation Modal */}
      <CreatePortfolioModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreatePortfolio}
        onOpenGrowWizard={() => setActiveTab("grow")}
      />
    </div>
  );
};
