import React, { useState } from "react";
import {
  GraduationCap,
  Wrench,
  Award,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { LearningHub } from "../components/learn/LearningHub";
import { VideoFacades } from "../components/learn/VideoFacades";
import { GlassCard } from "../components/ui/GlassCard";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { StrategyShootout } from "../components/explore/StrategyShootout";
import { AsyncState } from "../components/ui/AsyncState";
import { compareStrategies, getExploreStocks } from "../api/endpoints";
import { useApi } from "../hooks/useApi";
import { useNavigate } from "react-router-dom";
import { NOT_AVAILABLE, formatPercent, formatSignedPercent } from "../utils/formatters";
import { IconTile } from "../components/ui";
import { STRATEGY_COMPARISON_HEADING, STRATEGY_LAB_SUBTITLE } from "../utils/signalWording";

export const LearnPage: React.FC = () => {
  const navigate = useNavigate();
  const universe = useApi(getExploreStocks, []);
  const [chosenSymbol, setChosenSymbol] = useState<string | null>(null);
  const stocks = universe.data ?? [];
  const selectedSymbol = chosenSymbol ?? (stocks.find((s) => s.symbol === "RELIANCE") ?? stocks[0])?.symbol ?? null;

  const comparison = useApi(
    (signal) => compareStrategies(selectedSymbol as string, 100000, signal),
    [selectedSymbol],
    { enabled: selectedSymbol !== null }
  );
  const comparisonResult = comparison.data;

  return (
    <div className="w-full max-w-7xl mx-auto p-4 md:p-6 pb-10 space-y-6">
      {/* Page Header */}
      <header className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-accent">
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span className="text-xs font-medium">
            Knowledge & strategy center
          </span>
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-semibold text-ink tracking-tight">
          Quant Mastery Lab
        </h1>
        <p className="text-sm text-ink-muted max-w-2xl">
          Backtest mathematical strategies, explore algorithmic regimes, and learn quantitative principles.
        </p>
      </header>

      {/* Structured 2-Column Desktop Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Primary Column: Algorithmic Strategy Lab + Multi-Strategy Shootout */}
        <div className="lg:col-span-7 space-y-6">
          <GlassCard className="p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <IconTile>
                  <Wrench className="w-4 h-4" />
                </IconTile>
                <div className="min-w-0">
                  <h2 className="font-display font-semibold text-base tracking-tight text-ink">
                    Algorithmic Strategy Lab
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {STRATEGY_LAB_SUBTITLE}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-accent-dim text-xs font-medium text-accent shrink-0 whitespace-nowrap">
                <span className="font-mono font-tabular num">5</span> Strategies
              </span>
            </div>

            {/* Stock Selector */}
            <AsyncState loading={universe.loading} error={universe.error} onRetry={universe.refetch} compact>
              <div className="space-y-1.5">
                <label
                  htmlFor="strategy-symbol-select"
                  className="text-xs font-medium text-ink-muted block"
                >
                  Select asset from universe (<span className="font-mono font-tabular num">{stocks.length}</span> assets)
                </label>
                <select
                  id="strategy-symbol-select"
                  value={selectedSymbol ?? ""}
                  disabled={comparison.loading}
                  onChange={(e) => setChosenSymbol(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-input bg-paper-2 border border-rule text-sm font-medium text-ink hover:border-rule-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus:border-accent cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none"
                >
                  {stocks.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.name} ({s.symbol})
                    </option>
                  ))}
                </select>
              </div>
            </AsyncState>

            {/* Multi-Strategy Shootout View with Synchronized Normalized Equity Curves */}
            {selectedSymbol && <StrategyShootout symbol={selectedSymbol} />}

            {/* Strategy comparison */}
            <AsyncState
              loading={comparison.loading}
              error={universe.error ? null : comparison.error}
              onRetry={comparison.refetch}
              compact
            >
              {comparisonResult && (
              <div className="space-y-4">
                {/* Best-scoring strategy well */}
                <div className="p-4 rounded-input bg-accent-dim">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-accent mb-1">
                    <Award className="w-4 h-4 text-warning shrink-0" />
                    <span>{STRATEGY_COMPARISON_HEADING}</span>
                  </div>
                  <p className="font-display text-base font-semibold text-ink">
                    {comparisonResult.recommended_strategy}
                  </p>
                  <p className="text-xs text-ink-2 mt-1 leading-relaxed">
                    {comparisonResult.recommendation_reason}
                  </p>
                </div>

                {/* Side-by-Side Comparison Table */}
                <div className="overflow-x-auto -mx-2 px-2">
                  <table className="w-full text-left text-xs border-y border-rule border-collapse">
                    <thead>
                      <tr className="border-b border-rule text-xs font-medium text-ink-muted">
                        <th className="py-2.5 pr-2">Strategy</th>
                        <th className="py-2.5 px-2 text-right">Return</th>
                        <th className="py-2.5 px-2 text-right">Sharpe</th>
                        <th className="py-2.5 px-2 text-right">Max DD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {comparisonResult.strategies.map((item) => {
                        const isWinner = item.strategy === comparisonResult.recommended_strategy;
                        const returnVal = item.total_return_pct;
                        return (
                          <tr
                            key={item.strategy}
                            className={`transition-colors duration-150 motion-reduce:transition-none ${
                              isWinner ? "bg-accent-dim/70 font-semibold" : "hover:bg-paper-2"
                            }`}
                          >
                            <td className="py-2.5 pr-2">
                              <div className="flex items-center gap-1.5">
                                {isWinner && <Sparkles className="w-3.5 h-3.5 text-warning shrink-0" />}
                                <span className={isWinner ? "text-accent" : "text-ink"}>
                                  {item.strategy}
                                </span>
                              </div>
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-mono font-tabular num ${
                                (returnVal ?? 0) >= 0 ? "text-profit" : "text-loss"
                              }`}
                            >
                              {returnVal != null
                                ? formatSignedPercent(returnVal, 1)
                                : NOT_AVAILABLE}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-tabular num text-ink">
                              {item.sharpe_ratio != null ? item.sharpe_ratio.toFixed(2) : NOT_AVAILABLE}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-tabular num text-loss">
                              {item.max_drawdown_pct != null
                                ? formatPercent(item.max_drawdown_pct, 1)
                                : NOT_AVAILABLE}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="text-xs text-ink-muted text-center">
                  Simulation capital: <span className="font-mono font-tabular num">₹1,00,000</span>,{" "}
                  <span className="font-mono font-tabular num">5</span> bps transaction costs, daily EOD data
                </p>
              </div>
              )}
            </AsyncState>
          </GlassCard>
        </div>

        {/* Secondary Column: Financial Learning Hub, Video Masterclasses & Explore Link */}
        <div className="lg:col-span-5 space-y-6">
          <LearningHub />

          <VideoFacades />

          <GlassCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <h3 className="font-display text-sm font-semibold text-ink">
                Explore 360 Stock Intelligence
              </h3>
              <p className="text-xs text-ink-muted">
                Inspect individual factor cards, regime suitability, and ESG profiles.
              </p>
            </div>
            <PrimaryButton
              onClick={() => navigate("/explore")}
              icon={<ArrowRight className="w-4 h-4" />}
              className="shrink-0"
            >
              Explore Assets
            </PrimaryButton>
          </GlassCard>

          <GlassCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <h3 className="font-display text-sm font-semibold text-ink">
                Engine &amp; Architecture
              </h3>
              <p className="text-xs text-ink-muted">
                Inspect our 4-stage ML pipeline, out-of-sample hit rates, and LightGBM ablation.
              </p>
            </div>
            <PrimaryButton
              onClick={() => navigate("/architecture")}
              icon={<ArrowRight className="w-4 h-4" />}
              className="shrink-0"
            >
              View Methodology
            </PrimaryButton>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
