import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2, Check, FileText } from "lucide-react";
import { useAppStore, RiskPersona } from "../../store/useAppStore";
import { AsyncState } from "../ui/AsyncState";
import { getCompounding, getPortfolios } from "../../api/endpoints";
import { useApi } from "../../hooks/useApi";
import { DemoPortfolio } from "./DemoPortfolio";
import { PortfolioHeroCard } from "./PortfolioHeroCard";
import { HoldingsTable } from "./HoldingsTable";
import { RebalanceBanner } from "./RebalanceBanner";
import { CompoundingTrajectoryChart } from "./CompoundingTrajectoryChart";
import { CreatePortfolioModal } from "./CreatePortfolioModal";
import { PrimaryButton } from "../ui/PrimaryButton";
import { marketStream, MarketTick } from "../../services/marketStream";
import { PortfolioData, PortfolioHoldingItem } from "./demoPortfolioData";

/** Portfolios made on this device have no server record, so the server must not be asked about them. */
const LOCAL_PORTFOLIO_PREFIX = "local_";

/** Server portfolios deleted on this device. Deletion is device-local, so they are kept out of the next server merge. */
const DELETED_PORTFOLIOS_STORAGE_KEY = "quantniti_deleted_portfolio_ids";

function loadDeletedPortfolioIds(): Set<string> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DELETED_PORTFOLIOS_STORAGE_KEY) ?? "[]");
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function rememberDeletedPortfolio(portfolioId: string): void {
  const ids = loadDeletedPortfolioIds();
  ids.add(portfolioId);
  try {
    window.localStorage.setItem(DELETED_PORTFOLIOS_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage unavailable: the portfolio may come back on the next visit
  }
}

export const PortfolioPage: React.FC = () => {
  const navigate = useNavigate();
  const portfolios = useAppStore((s) => s.portfolios);
  const activePortfolioId = useAppStore((s) => s.activePortfolioId);
  const setActivePortfolioId = useAppStore((s) => s.setActivePortfolioId);
  const setPortfolios = useAppStore((s) => s.setPortfolios);
  const openModal = useAppStore((s) => s.openModal);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Portfolios the server holds are merged into the ones saved on this device
  const serverPortfolios = useApi(getPortfolios, []);
  useEffect(() => {
    const deleted = loadDeletedPortfolioIds();
    const fromServer = serverPortfolios.data?.filter((p) => !deleted.has(p.portfolio_id));
    if (!fromServer || fromServer.length === 0) return;
    const serverIds = new Set(fromServer.map((p) => p.portfolio_id));
    const deviceOnly = useAppStore.getState().portfolios.filter((p) => !serverIds.has(p.portfolio_id));
    setPortfolios([...fromServer, ...deviceOnly]);
    if (!useAppStore.getState().activePortfolioId) {
      setActivePortfolioId(fromServer[0].portfolio_id);
    }
  }, [serverPortfolios.data]);

  // Determine active portfolio
  const typedPortfolios = portfolios as PortfolioData[];
  const activePortfolio: PortfolioData | null =
    typedPortfolios.find((p) => p.portfolio_id === activePortfolioId) ||
    typedPortfolios[0] ||
    null;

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

  // Compounding projection for the active portfolio. It is computed from the server's valuation when the server
  // holds this portfolio, so it follows a server refresh, but not every live tick.
  const serverValue = serverPortfolios.data?.find((p) => p.portfolio_id === activePortfolio?.portfolio_id)?.current_value;
  const trajectory = useApi(
    (signal) =>
      getCompounding(
        {
          portfolio_id: activePortfolio!.portfolio_id.startsWith(LOCAL_PORTFOLIO_PREFIX)
            ? undefined
            : activePortfolio!.portfolio_id,
          initial_lump_sum: serverValue ?? activePortfolio!.current_value,
          tenure_years: 10,
        },
        signal
      ),
    [activePortfolio?.portfolio_id, serverValue],
    { enabled: activePortfolio !== null && !serverPortfolios.loading }
  );
  const trajectoryData = trajectory.data;

  // A new goal lives on this device only: it starts as cash, and Grow fills it with a real basket
  const handleCreatePortfolio = (data: { name: string; capital: number; riskPersona: RiskPersona }) => {
    const newPortfolio: PortfolioData = {
      portfolio_id: `${LOCAL_PORTFOLIO_PREFIX}${Date.now()}`,
      name: data.name,
      initial_capital: data.capital,
      cash: data.capital,
      invested_capital: 0,
      current_value: data.capital,
      total_pnl: 0,
      total_pnl_pct: 0,
      pnl_1d: 0,
      pnl_1d_pct: 0,
      max_drawdown_pct: 0,
      holdings: [],
      risk_persona: data.riskPersona,
      horizon: "6M",
      created_at: new Date().toISOString(),
      as_of_date: new Date().toISOString().split("T")[0],
    };
    setPortfolios([...typedPortfolios, newPortfolio]);
    setActivePortfolioId(newPortfolio.portfolio_id);
  };

  // Handle portfolio deletion
  const handleDeleteActivePortfolio = () => {
    if (!activePortfolio) return;
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${activePortfolio.name}"? This action cannot be undone.`
    );
    if (!confirmDelete) return;

    if (!activePortfolio.portfolio_id.startsWith(LOCAL_PORTFOLIO_PREFIX)) {
      rememberDeletedPortfolio(activePortfolio.portfolio_id);
    }

    const remaining = typedPortfolios.filter(
      (p) => p.portfolio_id !== activePortfolio.portfolio_id
    );
    setPortfolios(remaining);
  };

  // Applying a rebalance only dismisses the alert on this device
  const handleApplyRebalance = () => {
    if (!activePortfolio) return;
    setPortfolios(
      typedPortfolios.map((p) =>
        p.portfolio_id === activePortfolio.portfolio_id ? { ...p, rebalance_alert: undefined } : p
      )
    );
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

          {hasRealPortfolios && (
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
          )}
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

      {serverPortfolios.error && (
        <div className="rounded-card bg-paper-2 border border-rule">
          <AsyncState
            loading={false}
            error={serverPortfolios.error}
            onRetry={serverPortfolios.refetch}
            compact
          />
          {hasRealPortfolios && (
            <p className="text-xs text-ink-muted text-center pb-4 -mt-3">
              Showing the portfolios saved on this device.
            </p>
          )}
        </div>
      )}

      {/* Main Content Area */}
      {!hasRealPortfolios || !activePortfolio ? (
        <DemoPortfolio onNavigateToGrow={() => navigate("/grow")} />
      ) : (
        <div className="space-y-5">
          {/* Rebalance Banner if triggered */}
          {activePortfolio.rebalance_alert?.is_rebalance_recommended && (
            <RebalanceBanner
              portfolioId={activePortfolio.portfolio_id}
              isRebalanceRecommended={true}
              triggerReason={activePortfolio.rebalance_alert.trigger_reason}
              onApplyRebalance={handleApplyRebalance}
            />
          )}

          {/* Hero Metric Card and Compounding Trajectory Chart in 12-col Bento summary split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <PortfolioHeroCard
              portfolio={activePortfolio}
              isDemo={false}
              className="h-full lg:col-span-5"
            />
            <div className="h-full lg:col-span-7">
              <AsyncState
                loading={trajectory.loading}
                error={trajectory.error}
                onRetry={trajectory.refetch}
                className="h-full rounded-card bg-[var(--bg-card)] border border-rule"
              >
                {trajectoryData && (
                  <CompoundingTrajectoryChart trajectory={trajectoryData} isDemo={false} className="h-full" />
                )}
              </AsyncState>
            </div>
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
        onOpenGrowWizard={() => navigate("/grow")}
      />
    </div>
  );
};
