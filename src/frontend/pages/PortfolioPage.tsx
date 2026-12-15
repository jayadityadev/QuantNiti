import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2, Check, FileText } from "lucide-react";
import { useAppStore, RiskPersona, LOCAL_PORTFOLIO_PREFIX, isDeviceOnlyPortfolio } from "../store/useAppStore";
import { AsyncState } from "../components/ui/AsyncState";
import { activatePortfolio, applyRebalance, deletePortfolio, getCompounding, getRebalance } from "../api/endpoints";
import { ApiError } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useAction } from "../hooks/useAction";
import { useServerPortfolios } from "../hooks/useAccountPortfolios";
import { DemoPortfolio } from "../components/portfolio/DemoPortfolio";
import { PortfolioHeroCard } from "../components/portfolio/PortfolioHeroCard";
import { HoldingsTable } from "../components/portfolio/HoldingsTable";
import { RebalanceBanner } from "../components/portfolio/RebalanceBanner";
import { CompoundingTrajectoryChart } from "../components/portfolio/CompoundingTrajectoryChart";
import { CreatePortfolioModal } from "../components/portfolio/CreatePortfolioModal";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import type { PortfolioData } from "../api/portfolioTypes";
import { useLivePortfolioPrices } from "../components/portfolio/useLivePortfolioPrices";

export const PortfolioPage: React.FC = () => {
  const navigate = useNavigate();
  const portfolios = useAppStore((s) => s.portfolios);
  const activePortfolioId = useAppStore((s) => s.activePortfolioId);
  const setActivePortfolioId = useAppStore((s) => s.setActivePortfolioId);
  const setPortfolios = useAppStore((s) => s.setPortfolios);
  const openModal = useAppStore((s) => s.openModal);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const userId = useAppStore((s) => s.user?.id);

  // A signed-in user's portfolios are the server's list, exactly. A guest's are the ones kept on this device.
  const serverPortfolios = useServerPortfolios();

  // A change applied after a request answers must go to the list of the account that asked, as it is now: if the
  // user signed out (or someone else signed in) meanwhile, the answer is dropped
  const isStillSignedInAs = (askingUserId: string | undefined) => useAppStore.getState().user?.id === askingUserId;
  const currentPortfolios = () => useAppStore.getState().portfolios;

  // Determine active portfolio
  const typedPortfolios = portfolios as PortfolioData[];
  const activePortfolio: PortfolioData | null =
    typedPortfolios.find((p) => p.portfolio_id === activePortfolioId) ||
    typedPortfolios[0] ||
    null;

  useLivePortfolioPrices(activePortfolio);

  // Compounding projection for the active portfolio. It is computed from the server's valuation when the server
  // holds this portfolio, so it follows a server refresh, but not every live tick.
  const activeIsOnServer = isAuthenticated && activePortfolio !== null && !isDeviceOnlyPortfolio(activePortfolio.portfolio_id);
  const serverValue = serverPortfolios.data?.portfolios.find((p) => p.portfolio_id === activePortfolio?.portfolio_id)?.current_value;
  const trajectory = useApi(
    (signal) =>
      getCompounding(
        {
          portfolio_id: activeIsOnServer ? activePortfolio!.portfolio_id : undefined,
          initial_lump_sum: serverValue ?? activePortfolio!.current_value,
          // A portfolio has no SIP. Left out, the server assumes ₹5,000 a month, adds ten years of it to the FD
          // hurdle, and the cone (lump sum only) is compared with a hurdle funded by money the portfolio never had.
          monthly_sip: 0,
          tenure_years: 10,
        },
        signal
      ),
    [activePortfolio?.portfolio_id, serverValue],
    { enabled: activePortfolio !== null && !serverPortfolios.loading }
  );
  const trajectoryData = trajectory.data;

  // The server says whether the market regime has moved enough that this portfolio should be rebalanced
  const rebalance = useApi((signal) => getRebalance(activePortfolio!.portfolio_id, signal), [activePortfolio?.portfolio_id], {
    enabled: activeIsOnServer && !serverPortfolios.loading,
  });
  const rebalanceAction = useAction((portfolioId: string, signal) => applyRebalance(portfolioId, signal));
  const [deleteError, setDeleteError] = useState<ApiError | null>(null);

  const handleCreatePortfolio = async (data: { name: string; capital: number; riskPersona: RiskPersona }) => {
    if (isAuthenticated) {
      // The server builds the portfolio, so it exists on every device the user signs in on
      // A failure reaches the create sheet, which shows its message
      const askingUserId = userId;
      const created = await activatePortfolio({
        name: data.name,
        capital: data.capital,
        horizon: "6M",
        risk_persona: data.riskPersona,
      });
      if (!isStillSignedInAs(askingUserId)) return;
      setPortfolios([...currentPortfolios(), created as PortfolioData]);
      setActivePortfolioId(created.portfolio_id);
      return;
    }
    // A guest's goal lives on this device only: it starts as cash, and Grow fills it with a real basket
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
  const handleDeleteActivePortfolio = async () => {
    if (!activePortfolio) return;
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${activePortfolio.name}"? This action cannot be undone.`
    );
    if (!confirmDelete) return;

    setDeleteError(null);
    const askingUserId = userId;
    const deletedId = activePortfolio.portfolio_id;
    if (activeIsOnServer) {
      try {
        await deletePortfolio(activePortfolio.portfolio_id);
      } catch (error) {
        // Already gone on the server (deleted on another device): the list should drop it too
        const alreadyGone = error instanceof ApiError && error.status === 404;
        if (!alreadyGone) {
          if (error instanceof ApiError) setDeleteError(error);
          return;
        }
      }
      if (!isStillSignedInAs(askingUserId)) return;
    }
    setPortfolios(currentPortfolios().filter((p) => p.portfolio_id !== deletedId));
  };

  const handleApplyRebalance = async () => {
    if (!activePortfolio) return;
    const askingUserId = userId;
    const updated = await rebalanceAction.run(activePortfolio.portfolio_id);
    if (!updated || !isStillSignedInAs(askingUserId)) return;
    setPortfolios(currentPortfolios().map((p) => (p.portfolio_id === updated.portfolio_id ? (updated as PortfolioData) : p)));
    serverPortfolios.refetch();
    rebalance.refetch();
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
              Showing the portfolios loaded earlier.
            </p>
          )}
        </div>
      )}

      {deleteError && (
        <div className="rounded-card bg-paper-2 border border-rule">
          <AsyncState loading={false} error={deleteError} onRetry={handleDeleteActivePortfolio} urgent compact />
        </div>
      )}

      {/* Main Content Area */}
      {isAuthenticated && serverPortfolios.loading && !hasRealPortfolios ? (
        <AsyncState loading error={null} compact />
      ) : !hasRealPortfolios || !activePortfolio ? (
        <DemoPortfolio onNavigateToGrow={() => navigate("/grow")} />
      ) : (
        <div className="space-y-5">
          {/* Rebalance Banner if triggered */}
          {rebalance.data?.is_rebalance_recommended && (
            <RebalanceBanner
              portfolioId={activePortfolio.portfolio_id}
              isRebalanceRecommended={true}
              triggerReason={rebalance.data.trigger_reason}
              onApplyRebalance={handleApplyRebalance}
              isApplying={rebalanceAction.loading}
              estimatedRebalanceOrders={rebalance.data.items
                .filter((item) => item.shares_diff !== 0)
                .map((item) => ({
                  symbol: item.symbol,
                  action: item.action,
                  shares: Math.abs(item.shares_diff),
                  price: item.current_price,
                }))}
            />
          )}
          {rebalanceAction.error && (
            <AsyncState loading={false} error={rebalanceAction.error} onRetry={handleApplyRebalance} urgent compact />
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
