import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wrench,
  ChevronDown,
  ChevronUp,
  Play,
  Loader2,
} from "lucide-react";
import { GlassCard } from "../ui/GlassCard";
import { PrimaryButton } from "../ui/PrimaryButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { StrategyShootout } from "./StrategyShootout";
import { AsyncState } from "../ui/AsyncState";
import { ApiError } from "../../api/client";
import { runBacktest } from "../../api/endpoints";
import type { BacktestResponse } from "../../api/types";
import { BacktestMetricCells } from "./BacktestMetricCells";
import { BacktestEquityChart } from "./BacktestEquityChart";
import { RegimeAttributionTable } from "./RegimeAttributionTable";

const STRATEGIES = [
  { value: "MA_CROSSOVER", label: "MA Crossover" },
  { value: "RSI_MEAN_REVERSION", label: "RSI Reversion" },
  { value: "DUAL_MOMENTUM", label: "Dual Momentum" },
  { value: "BUY_AND_HOLD", label: "Buy & Hold" },
];

const ASSETS = [
  { symbol: "RELIANCE.NS", name: "Reliance Industries" },
  { symbol: "TCS.NS", name: "Tata Consultancy Services" },
  { symbol: "HDFCBANK.NS", name: "HDFC Bank" },
  { symbol: "INFY.NS", name: "Infosys" },
  { symbol: "ICICIBANK.NS", name: "ICICI Bank" },
  { symbol: "^NSEI", name: "NIFTY 50 Index" },
];

export const ProToolsBacktester: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [selectedStrategy, setSelectedStrategy] = useState<string>("MA_CROSSOVER");
  const [selectedSymbol, setSelectedSymbol] = useState<string>("RELIANCE.NS");
  const [initialCapital, setInitialCapital] = useState<number>(100000);
  const [slippageBps, setSlippageBps] = useState<number>(5);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [backtestResult, setBacktestResult] = useState<BacktestResponse | null>(null);
  const [runError, setRunError] = useState<ApiError | null>(null);
  const [activeView, setActiveView] = useState<"equity" | "regimes" | "shootout">("equity");

  const handleRunBacktest = async () => {
    setIsLoading(true);
    setRunError(null);
    try {
      setBacktestResult(
        await runBacktest({
          symbol: selectedSymbol,
          strategy: selectedStrategy,
          initial_capital: initialCapital,
          cost_bps: 5.0,
          slippage_bps: slippageBps,
        })
      );
    } catch (err) {
      setBacktestResult(null);
      if (err instanceof ApiError && err.kind !== "aborted") setRunError(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full mt-6 mb-8 border-t border-rule pt-4">
      {/* Collapsible Header Card */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between gap-3 p-4 rounded-card bg-[var(--bg-card)] border border-rule hover:border-rule-strong transition-colors shadow-card cursor-pointer group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-input bg-accent-dim text-accent shrink-0">
            <Wrench className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-base text-ink group-hover:text-accent transition-colors">
              Pro Tools: Quant Lab Backtester
            </h3>
            <p className="text-xs text-ink-muted">
              Simulate technical strategies (MA, RSI, Momentum) with regime attribution
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="pro-tools-toggle"
          aria-label="Pro Tools: Quant Lab Backtester"
          aria-expanded={isExpanded}
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-input bg-paper-2 hover:bg-paper-3 active:scale-[0.985] text-ink-2 hover:text-ink border border-rule text-xs font-display font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span>{isExpanded ? "Hide Lab" : "Open Lab"}</span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Expanded Content Section */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="overflow-hidden mt-3 space-y-4"
          >
            <GlassCard className="p-4 md:p-5 flex flex-col gap-4">
              {/* Backtester Controls */}
              <div data-testid="backtester-controls" className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-ink-muted">
                    Strategy
                  </label>
                  <SegmentedControl
                    options={STRATEGIES}
                    value={selectedStrategy}
                    onChange={setSelectedStrategy}
                    className="w-full overflow-x-auto"
                  />
                </div>

                {/* Asset & Parameter Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="backtester-asset-select"
                      className="text-xs font-semibold text-ink-2"
                    >
                      Asset
                    </label>
                    <select
                      id="backtester-asset-select"
                      value={selectedSymbol}
                      disabled={isLoading}
                      onChange={(e) => setSelectedSymbol(e.target.value)}
                      className="px-3 py-2 rounded-input bg-paper-2 border border-rule text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {ASSETS.map((asset) => (
                        <option key={asset.symbol} value={asset.symbol}>
                          {asset.symbol} - {asset.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="backtester-capital-input"
                      className="text-xs font-semibold text-ink-2"
                    >
                      Initial Capital (₹)
                    </label>
                    <input
                      id="backtester-capital-input"
                      type="number"
                      step={10000}
                      value={initialCapital}
                      disabled={isLoading}
                      onChange={(e) => setInitialCapital(Number(e.target.value))}
                      className="px-3 py-2 rounded-input bg-paper-2 border border-rule text-sm font-semibold font-mono num text-ink focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="backtester-slippage-input"
                      className="text-xs font-semibold text-ink-2"
                    >
                      Slippage (bps)
                    </label>
                    <input
                      id="backtester-slippage-input"
                      type="number"
                      step={1}
                      value={slippageBps}
                      disabled={isLoading}
                      onChange={(e) => setSlippageBps(Number(e.target.value))}
                      className="px-3 py-2 rounded-input bg-paper-2 border border-rule text-sm font-semibold font-mono num text-ink focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    />
                  </div>
                </div>

                {/* Run Button */}
                <PrimaryButton
                  onClick={handleRunBacktest}
                  disabled={isLoading}
                  fullWidth
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" />
                      <span>Simulating Historical Trades…</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>Run Backtest</span>
                    </>
                  )}
                </PrimaryButton>
              </div>

              {runError && !isLoading && <AsyncState loading={false} error={runError} onRetry={handleRunBacktest} urgent compact />}

              {/* Backtest Results Area */}
              {backtestResult && (
                <div className="pt-4 border-t border-rule space-y-4">
                  {/* Results Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display font-semibold text-sm text-ink">
                        Backtest simulation results
                      </h4>
                      <span className="text-xs text-ink-muted">
                        <span className="font-mono">{backtestResult.symbol}</span> · {backtestResult.strategy}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveView("equity")}
                        className={`text-xs px-3 py-1.5 rounded-input font-display font-medium whitespace-nowrap active:scale-[0.985] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          activeView === "equity"
                            ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink"
                            : "bg-paper-2 text-ink-muted hover:text-ink"
                        }`}
                      >
                        Equity Curve
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveView("regimes")}
                        className={`text-xs px-3 py-1.5 rounded-input font-display font-medium whitespace-nowrap active:scale-[0.985] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          activeView === "regimes"
                            ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink"
                            : "bg-paper-2 text-ink-muted hover:text-ink"
                        }`}
                      >
                        Regime Attribution
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveView("shootout")}
                        className={`text-xs px-3 py-1.5 rounded-input font-display font-medium whitespace-nowrap active:scale-[0.985] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          activeView === "shootout"
                            ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink"
                            : "bg-paper-2 text-ink-muted hover:text-ink"
                        }`}
                      >
                        Strategy Shootout
                      </button>
                    </div>
                  </div>

                  <BacktestMetricCells metrics={backtestResult.metrics} />

                  {/* View 1: Interactive SVG Equity Curve */}
                  {activeView === "equity" && <BacktestEquityChart result={backtestResult} />}

                  {/* View 2: Regime Attribution Table */}
                  {activeView === "regimes" && <RegimeAttributionTable rows={backtestResult.regime_breakdown} />}

                  {/* View 3: Side-by-Side Multi-Strategy Shootout */}
                  {activeView === "shootout" && (
                    <div className="pt-2">
                      <StrategyShootout symbol={selectedSymbol} />
                    </div>
                  )}
                </div>
              )}
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
