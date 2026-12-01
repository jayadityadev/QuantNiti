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
import { apiUrl } from "../../config";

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

interface BacktestEquityPoint {
  date?: string;
  strategy_equity: number;
  benchmark_equity: number;
}

interface BacktestRegimeRow {
  regime: string;
  days_count: number;
  strategy_return_pct: number;
  sharpe_ratio: number;
  max_drawdown_pct: number;
  win_rate_pct: number;
}

interface BacktestMetrics {
  total_return_pct?: number;
  benchmark_total_return_pct?: number;
  sharpe_ratio?: number;
  max_drawdown_pct?: number;
  win_rate_pct?: number;
  winning_trades?: number;
  losing_trades?: number;
  final_equity?: number;
  cagr?: number;
  benchmark_cagr?: number;
}

interface BacktestResult {
  symbol: string;
  strategy: string;
  metrics?: BacktestMetrics;
  equity_curve?: BacktestEquityPoint[];
  regime_breakdown?: BacktestRegimeRow[];
}

export const ProToolsBacktester: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [selectedStrategy, setSelectedStrategy] = useState<string>("MA_CROSSOVER");
  const [selectedSymbol, setSelectedSymbol] = useState<string>("RELIANCE.NS");
  const [initialCapital, setInitialCapital] = useState<number>(100000);
  const [slippageBps, setSlippageBps] = useState<number>(5);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [activeView, setActiveView] = useState<"equity" | "regimes" | "shootout">("equity");

  const handleRunBacktest = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(apiUrl("/api/backtest/run"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: selectedSymbol,
          strategy: selectedStrategy,
          initial_capital: initialCapital,
          cost_bps: 5.0,
          slippage_bps: slippageBps,
        }),
      });

      if (!response.ok) {
        throw new Error(`Backtest run returned ${response.status}`);
      }
      const data = (await response.json()) as BacktestResult;
      setBacktestResult(data);
    } catch (err) {
      console.warn("Backtest simulation failed:", err);
      setBacktestResult(null);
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

                  {/* Metrics KPI Cells (borderless surface wells inside GlassCard) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-input bg-paper-2">
                      <span className="text-xs font-medium text-ink-muted block">
                        Total return
                      </span>
                      <div className="text-base font-semibold text-profit mt-0.5 font-mono num">
                        +{backtestResult.metrics?.total_return_pct != null ? backtestResult.metrics.total_return_pct.toFixed(1) : "0.0"}%
                      </div>
                      <span className="text-xs text-ink-muted">
                        vs Bmk <span className="font-mono num">+{backtestResult.metrics?.benchmark_total_return_pct != null ? backtestResult.metrics.benchmark_total_return_pct.toFixed(1) : "0.0"}%</span>
                      </span>
                    </div>

                    <div className="p-3 rounded-input bg-paper-2">
                      <span className="text-xs font-medium text-ink-muted block">
                        Sharpe ratio
                      </span>
                      <div className="text-base font-semibold text-accent mt-0.5 font-mono num">
                        {backtestResult.metrics?.sharpe_ratio != null ? backtestResult.metrics.sharpe_ratio.toFixed(2) : "0.00"}
                      </div>
                      <span className="text-xs text-ink-muted">Risk-adjusted</span>
                    </div>

                    <div className="p-3 rounded-input bg-paper-2">
                      <span className="text-xs font-medium text-ink-muted block">
                        Max drawdown
                      </span>
                      <div className="text-base font-semibold text-loss mt-0.5 font-mono num">
                        {backtestResult.metrics?.max_drawdown_pct != null ? backtestResult.metrics.max_drawdown_pct.toFixed(1) : "0.0"}%
                      </div>
                      <span className="text-xs text-ink-muted">Peak stress</span>
                    </div>

                    <div className="p-3 rounded-input bg-paper-2">
                      <span className="text-xs font-medium text-ink-muted block">
                        Win rate
                      </span>
                      <div className="text-base font-semibold text-ink mt-0.5 font-mono num">
                        {backtestResult.metrics?.win_rate_pct != null ? backtestResult.metrics.win_rate_pct.toFixed(0) : "0"}%
                      </div>
                      <span className="text-xs text-ink-muted">
                        <span className="font-mono num">{backtestResult.metrics?.winning_trades ?? 0}</span>W /{" "}
                        <span className="font-mono num">{backtestResult.metrics?.losing_trades ?? 0}</span>L
                      </span>
                    </div>
                  </div>

                  {/* View 1: Interactive SVG Equity Curve */}
                  {activeView === "equity" && (() => {
                    const curve = backtestResult.equity_curve || [];
                    const allVals = curve.flatMap((p) => [p.strategy_equity, p.benchmark_equity]);
                    const maxVal = allVals.length > 0 ? Math.max(...allVals) : 100000;
                    const minVal = allVals.length > 0 ? Math.min(...allVals) : 100000;
                    const range = maxVal - minVal || 1;

                    const stratPts = curve.map((p, i) => {
                      const x = 10 + (i / Math.max(1, curve.length - 1)) * 380;
                      const y = 100 - ((p.strategy_equity - minVal) / range) * 80;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    });
                    const bmkPts = curve.map((p, i) => {
                      const x = 10 + (i / Math.max(1, curve.length - 1)) * 380;
                      const y = 100 - ((p.benchmark_equity - minVal) / range) * 80;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    });

                    const stratLine = stratPts.length > 1 ? `M ${stratPts.join(" L ")}` : "M 10 90 L 390 30";
                    const bmkLine = bmkPts.length > 1 ? `M ${bmkPts.join(" L ")}` : "M 10 90 L 390 60";
                    const fillPath = stratPts.length > 1 ? `M ${stratPts.join(" L ")} L 390 110 L 10 110 Z` : "M 10 90 L 390 30 L 390 110 L 10 110 Z";
                    const lastPt = stratPts.length > 0 ? stratPts[stratPts.length - 1].split(",") : ["390", "30"];

                    return (
                      <div
                        data-testid="backtest-equity-chart"
                        className="p-4 rounded-card bg-paper-2"
                      >
                        <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-ink-muted mb-3">
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" aria-hidden="true" />
                              <span>
                                Strategy Equity (
                                <span className="font-mono num font-semibold text-ink">
                                  ₹{backtestResult.metrics?.final_equity != null ? backtestResult.metrics.final_equity.toLocaleString("en-IN") : "0"}
                                </span>
                                )
                              </span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-ink-muted inline-block" aria-hidden="true" />
                              <span>Benchmark</span>
                            </span>
                          </div>
                          <span className="text-xs text-profit font-semibold">
                            Alpha:{" "}
                            <span className="font-mono num">
                              +{(
                                (backtestResult.metrics?.cagr ?? 0) -
                                (backtestResult.metrics?.benchmark_cagr ?? 0)
                              ).toFixed(1)}%
                            </span>
                          </span>
                        </div>

                        {/* SVG Dynamic Chart */}
                        <svg className="w-full h-36 overflow-visible" viewBox="0 0 400 120" aria-hidden="true">
                          <defs>
                            <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.28" />
                              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          {/* Grid lines */}
                          <line x1="0" y1="30" x2="400" y2="30" stroke="currentColor" strokeOpacity="0.08" />
                          <line x1="0" y1="60" x2="400" y2="60" stroke="currentColor" strokeOpacity="0.08" />
                          <line x1="0" y1="90" x2="400" y2="90" stroke="currentColor" strokeOpacity="0.08" />

                          {/* Benchmark curve */}
                          <path
                            d={bmkLine}
                            fill="none"
                            stroke="var(--color-muted)"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />

                          {/* Strategy fill */}
                          <path
                            d={fillPath}
                            fill="url(#equityGrad)"
                          />

                          {/* Strategy dynamic curve */}
                          <path
                            d={stratLine}
                            fill="none"
                            stroke="var(--color-accent)"
                            strokeWidth="2.5"
                          />

                          {/* End marker dot */}
                          <circle cx={lastPt[0]} cy={lastPt[1]} r="4" fill="var(--color-accent)" />
                        </svg>
                      </div>
                    );
                  })()}

                  {/* View 2: Regime Attribution Table */}
                  {activeView === "regimes" && (
                    <div className="overflow-x-auto rounded-input bg-paper-2">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-paper-3 border-b border-rule text-xs font-medium text-ink-muted">
                          <tr>
                            <th scope="col" className="p-2.5">Regime</th>
                            <th scope="col" className="p-2.5">Days</th>
                            <th scope="col" className="p-2.5">Strategy Return</th>
                            <th scope="col" className="p-2.5">Sharpe</th>
                            <th scope="col" className="p-2.5">Max DD</th>
                            <th scope="col" className="p-2.5">Win Rate</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rule font-medium">
                          {(backtestResult.regime_breakdown || []).map((row, i) => (
                            <tr key={i} className="hover:bg-paper-3/60 transition-colors">
                              <td className="p-2.5 font-semibold text-ink">{row.regime}</td>
                              <td className="p-2.5 font-mono num text-ink-muted">{row.days_count}</td>
                              <td className={`p-2.5 font-semibold font-mono num ${row.strategy_return_pct >= 0 ? "text-profit" : "text-loss"}`}>
                                {row.strategy_return_pct >= 0 ? "+" : ""}{row.strategy_return_pct?.toFixed(1)}%
                              </td>
                              <td className="p-2.5 font-mono num text-accent">{row.sharpe_ratio?.toFixed(2)}</td>
                              <td className="p-2.5 font-mono num text-loss">{row.max_drawdown_pct?.toFixed(1)}%</td>
                              <td className="p-2.5 font-mono num text-ink">{row.win_rate_pct?.toFixed(0)}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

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
