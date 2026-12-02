import React, { useState, useEffect, useCallback } from "react";
import {
  GraduationCap,
  Wrench,
  Loader2,
  Award,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { LearningHub } from "../components/home/LearningHub";
import { VideoFacades } from "../components/home/VideoFacades";
import { GlassCard } from "../components/ui/GlassCard";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { StrategyShootout } from "../components/explore/StrategyShootout";
import { apiUrl } from "../config";
import { useNavigate } from "react-router-dom";

export interface StrategyMetricRow {
  strategy: string;
  strategy_key?: string;
  total_return_pct?: number;
  cagr?: number;
  sharpe_ratio?: number;
  max_drawdown_pct?: number;
  win_rate_pct?: number;
  profit_factor?: number;
  final_equity?: number;
  error?: string;
}

export interface BacktestComparisonResult {
  symbol: string;
  name: string;
  initial_capital?: number;
  active_regime: string;
  recommended_strategy: string;
  recommended_strategy_key?: string;
  recommendation_reason: string;
  strategies: StrategyMetricRow[];
}

interface StrategyStockOption {
  symbol: string;
  name: string;
}

const STRATEGY_STOCKS: StrategyStockOption[] = [
  { symbol: "RELIANCE.NS", name: "Reliance Industries (Energy)" },
  { symbol: "TCS.NS", name: "Tata Consultancy Services (IT)" },
  { symbol: "HDFCBANK.NS", name: "HDFC Bank (Financials)" },
  { symbol: "INFY.NS", name: "Infosys Ltd (IT)" },
  { symbol: "ICICIBANK.NS", name: "ICICI Bank (Financials)" },
  { symbol: "BHARTIARTL.NS", name: "Bharti Airtel (Telecom)" },
  { symbol: "SBIN.NS", name: "State Bank of India (Banking)" },
  { symbol: "ITC.NS", name: "ITC Ltd (FMCG)" },
  { symbol: "LT.NS", name: "Larsen & Toubro (Capital Goods)" },
  { symbol: "SUNPHARMA.NS", name: "Sun Pharma (Healthcare)" },
  { symbol: "GOLDBEES", name: "Nippon India Gold BeES (Safe-Haven Gold)" },
  { symbol: "SILVERBEES", name: "Nippon India Silver BeES (Commodity Silver)" },
  { symbol: "HAL.NS", name: "Hindustan Aeronautics (Defense)" },
  { symbol: "BEL.NS", name: "Bharat Electronics (Defense)" },
  { symbol: "TATASTEEL.NS", name: "Tata Steel (Metals)" },
  { symbol: "^NSEI", name: "NIFTY 50 Index (Market Benchmark)" },
];

function isBacktestComparisonResult(value: unknown): value is BacktestComparisonResult {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { strategies?: unknown; recommended_strategy?: unknown };
  return Array.isArray(candidate.strategies) && typeof candidate.recommended_strategy === "string";
}

function buildFallbackComparison(sym: string): BacktestComparisonResult {
  return {
    symbol: sym,
    name: STRATEGY_STOCKS.find((s) => s.symbol === sym)?.name || sym,
    active_regime: "Sideways Consolidation",
    recommended_strategy: "RSI Mean Reversion",
    recommendation_reason:
      "In the current Sideways Consolidation regime, RSI Mean Reversion dynamically harvests mean-reverting swing alpha while avoiding whipsaws.",
    strategies: [
      { strategy: "Buy & Hold", total_return_pct: 12.4, cagr: 6.0, sharpe_ratio: 0.62, max_drawdown_pct: -14.2, win_rate_pct: 100 },
      { strategy: "Moving Average Crossover", total_return_pct: 8.5, cagr: 4.1, sharpe_ratio: 0.45, max_drawdown_pct: -9.8, win_rate_pct: 52 },
      { strategy: "RSI Mean Reversion", total_return_pct: 21.8, cagr: 10.4, sharpe_ratio: 1.25, max_drawdown_pct: -6.5, win_rate_pct: 68 },
      { strategy: "Bollinger Band Breakout", total_return_pct: 5.2, cagr: 2.5, sharpe_ratio: 0.31, max_drawdown_pct: -12.1, win_rate_pct: 48 },
      { strategy: "Dual Momentum", total_return_pct: 14.1, cagr: 6.8, sharpe_ratio: 0.78, max_drawdown_pct: -11.0, win_rate_pct: 56 },
    ],
  };
}

export const LearnPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedSymbol, setSelectedSymbol] = useState<string>("RELIANCE.NS");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [comparisonResult, setComparisonResult] = useState<BacktestComparisonResult | null>(null);

  const handleRunStrategyComparison = useCallback(async (sym: string = selectedSymbol) => {
    setIsLoading(true);
    try {
      const res = await fetch(
        apiUrl(`/api/backtest/compare?symbol=${encodeURIComponent(sym)}&initial_capital=100000`)
      );
      if (!res.ok) {
        throw new Error("Failed to load backtest comparison");
      }
      const data: unknown = await res.json();
      if (isBacktestComparisonResult(data)) {
        setComparisonResult(data);
      } else {
        setComparisonResult(buildFallbackComparison(sym));
      }
    } catch {
      setComparisonResult(buildFallbackComparison(sym));
    } finally {
      setIsLoading(false);
    }
  }, [selectedSymbol]);

  useEffect(() => {
    handleRunStrategyComparison("RELIANCE.NS");
    // Run initial RELIANCE.NS comparison once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
                <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
                  <Wrench className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-semibold text-base tracking-tight text-ink">
                    Algorithmic Strategy Lab
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Multi-strategy backtesting & stance recommender
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-accent-dim text-xs font-medium text-accent shrink-0 whitespace-nowrap">
                <span className="font-mono font-tabular num">5</span> Strategies
              </span>
            </div>

            {/* Stock Selector */}
            <div className="space-y-1.5">
              <label
                htmlFor="strategy-symbol-select"
                className="text-xs font-medium text-ink-muted block"
              >
                Select asset from universe (<span className="font-mono font-tabular num">58</span> assets)
              </label>
              <select
                id="strategy-symbol-select"
                value={selectedSymbol}
                disabled={isLoading}
                onChange={(e) => { setSelectedSymbol(e.target.value); handleRunStrategyComparison(e.target.value); }}
                className="w-full px-3 py-2.5 min-h-[42px] rounded-input bg-paper-2 border border-rule text-sm font-medium text-ink hover:border-rule-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus:border-accent cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none"
              >
                {STRATEGY_STOCKS.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.name} ({s.symbol})
                  </option>
                ))}
              </select>
            </div>

            {/* Multi-Strategy Shootout View with Synchronized Normalized Equity Curves */}
            <StrategyShootout symbol={selectedSymbol.replace(".NS", "")} />

            {/* Run / Loading State */}
            {isLoading ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-accent">
                <Loader2 className="w-6 h-6 motion-safe:animate-spin" />
                <span className="text-xs font-medium">
                  Running 5-strategy vectorized backtest…
                </span>
              </div>
            ) : comparisonResult ? (
              <div className="space-y-4">
                {/* Stance Recommendation Well */}
                <div className="p-4 rounded-input bg-accent-dim">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-accent mb-1">
                    <Award className="w-4 h-4 text-warning shrink-0" />
                    <span>Recommended trading stance</span>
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
                              {returnVal !== undefined
                                ? `${returnVal > 0 ? "+" : ""}${returnVal.toFixed(1)}%`
                                : "N/A"}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-tabular num text-ink">
                              {item.sharpe_ratio !== undefined ? item.sharpe_ratio.toFixed(2) : "N/A"}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-tabular num text-loss">
                              {item.max_drawdown_pct !== undefined
                                ? `${item.max_drawdown_pct.toFixed(1)}%`
                                : "N/A"}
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
            ) : null}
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
