import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Layers, Trophy, Check, RefreshCw } from "lucide-react";
import { apiUrl } from "../../config";

export interface ShootoutBestInClass {
  cagr?: boolean;
  sharpe_ratio?: boolean;
  sortino_ratio?: boolean;
  max_drawdown?: boolean;
  calmar_ratio?: boolean;
  win_rate?: boolean;
}

export interface ShootoutStrategy {
  id: string;
  name: string;
  strategy_type: string;
  color: string;
  cagr: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown_pct: number;
  calmar_ratio: number;
  win_rate_pct: number;
  total_return_pct: number;
  final_equity: number;
  best_in_class?: ShootoutBestInClass;
}

export interface ShootoutCurvePoint {
  date: string;
  [strategyId: string]: number | string | undefined;
}

export interface ShootoutResponse {
  shootout_id: string;
  symbol: string;
  name: string;
  initial_capital: number;
  active_regime: string;
  strategies: ShootoutStrategy[];
  normalized_curves: ShootoutCurvePoint[];
  best_in_class_summary?: Record<string, string>;
}

interface StrategyShootoutProps {
  symbol?: string;
  className?: string;
}

function isShootoutResponse(value: unknown): value is ShootoutResponse {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { strategies?: unknown; normalized_curves?: unknown };
  return Array.isArray(candidate.strategies) && Array.isArray(candidate.normalized_curves);
}

export const StrategyShootout: React.FC<StrategyShootoutProps> = React.memo(({
  symbol = "RELIANCE",
  className = "",
}) => {
  const [data, setData] = useState<ShootoutResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeStrategies, setActiveStrategies] = useState<Record<string, boolean>>({
    run_a: true,
    run_b: true,
    run_c: true,
    run_d: true,
  });
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const fetchShootout = useCallback(() => {
    const controller = new AbortController();
    setIsLoading(true);

    fetch(apiUrl(`/api/backtest/shootout?symbol=${encodeURIComponent(symbol)}`), {
      signal: controller.signal,
    })
      .then((res): Promise<unknown> => (res.ok ? res.json() : Promise.resolve(null)))
      .then((json) => {
        if (isShootoutResponse(json)) {
          setData(json);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name !== "AbortError") {
          console.warn("Failed to fetch strategy shootout:", err);
        }
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [symbol]);

  useEffect(() => {
    const abort = fetchShootout();
    return () => {
      if (abort) abort();
    };
  }, [fetchShootout]);

  const toggleStrategy = useCallback((id: string) => {
    setActiveStrategies((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[id] && activeCount <= 2) {
        return prev;
      }
      return {
        ...prev,
        [id]: !prev[id],
      };
    });
  }, []);

  const curves = data?.normalized_curves ?? [];
  const visibleRuns = useMemo(
    () => (data?.strategies ?? []).filter((s) => activeStrategies[s.id]),
    [data?.strategies, activeStrategies]
  );

  const svgWidth = 600;
  const svgHeight = 180;
  const padX = 16;
  const padY = 16;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padY * 2;

  const { minVal, maxVal, range, pathMap } = useMemo(() => {
    let min = 100;
    let max = 100;
    let hasVal = false;

    for (let i = 0; i < curves.length; i++) {
      const pt = curves[i];
      for (let j = 0; j < visibleRuns.length; j++) {
        const v = pt[visibleRuns[j].id];
        if (typeof v === "number" && !Number.isNaN(v)) {
          if (!hasVal) {
            min = v;
            max = v;
            hasVal = true;
          } else {
            if (v < min) min = v;
            if (v > max) max = v;
          }
        }
      }
    }

    const calculatedRange = max - min || 1;
    const paths: Record<string, string> = {};

    visibleRuns.forEach((run) => {
      const pts = curves.map((pt, i) => {
        const x = padX + (i / Math.max(1, curves.length - 1)) * plotW;
        const raw = pt[run.id];
        const v = typeof raw === "number" ? raw : 100;
        const y = padY + plotH - ((v - min) / calculatedRange) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      paths[run.id] = pts.length > 1 ? `M ${pts.join(" L ")}` : "";
    });

    return { minVal: min, maxVal: max, range: calculatedRange, pathMap: paths };
  }, [curves, visibleRuns, plotW, plotH]);

  const handleSvgMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!curves.length) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const fraction = Math.max(
        0,
        Math.min(
          1,
          (mouseX - (padX / svgWidth) * rect.width) / ((plotW / svgWidth) * rect.width)
        )
      );
      const index = Math.min(
        curves.length - 1,
        Math.max(0, Math.round(fraction * (curves.length - 1)))
      );
      setHoverIndex(index);
    },
    [curves.length, plotW]
  );

  const hoveredPoint = hoverIndex !== null && curves[hoverIndex] ? curves[hoverIndex] : null;

  if (isLoading) {
    return (
      <div className={`p-5 rounded-card bg-paper-2 space-y-4 ${className}`}>
        <div className="flex items-center justify-between">
          <div className="h-5 w-48 bg-paper-3 rounded motion-safe:animate-pulse" />
          <div className="h-4 w-20 bg-paper-3 rounded motion-safe:animate-pulse" />
        </div>
        <div className="h-48 bg-paper-3/80 rounded-input motion-safe:animate-pulse" />
      </div>
    );
  }

  if (!data || !data.strategies || data.strategies.length === 0) {
    return null;
  }

  return (
    <div
      data-testid="strategy-shootout-view"
      className={`p-4 sm:p-5 rounded-card bg-paper-2 space-y-5 ${className}`}
    >
      {/* Header and Toggle Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-rule">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
              Multi-Strategy Shootout
            </h3>
            <p className="text-xs text-ink-muted">
              Synchronized 4-way quantitative simulation ·{" "}
              <span className="font-mono font-tabular num text-ink-2">{data.symbol}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchShootout}
          disabled={isLoading}
          aria-label="Refresh Shootout"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] text-xs font-medium rounded-input border border-rule bg-transparent text-ink-2 hover:bg-paper-3 hover:text-ink active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors transition-transform duration-150 motion-reduce:transition-none self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Rerun</span>
        </button>
      </div>

      {/* Strategy Selector Chips (Compare 2-4) */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-ink-muted mr-1">Active runs:</span>
        {data.strategies.map((strat) => {
          const isActive = Boolean(activeStrategies[strat.id]);
          return (
            <button
              key={strat.id}
              type="button"
              onClick={() => toggleStrategy(strat.id)}
              disabled={false}
              className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-[32px] rounded-full text-xs font-medium active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors transition-transform duration-150 motion-reduce:transition-none ${
                isActive
                  ? "bg-paper text-ink"
                  : "opacity-40 bg-transparent text-ink-muted hover:opacity-75"
              }`}
              style={{
                boxShadow: isActive ? `inset 0 0 0 1.5px ${strat.color}` : undefined,
              }}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: strat.color }} />
              <span className="truncate max-w-[170px]">{strat.name}</span>
            </button>
          );
        })}
      </div>

      {/* Synchronized Normalized Equity Curve Overlay */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            Normalized Equity (Base <span className="font-mono font-tabular num">100</span>)
          </span>
          {hoveredPoint ? (
            <span className="font-mono font-tabular num font-semibold text-ink">
              {hoveredPoint.date}
            </span>
          ) : (
            <span>
              Range:{" "}
              <span className="font-mono font-tabular num">{curves[0]?.date || "—"}</span> to{" "}
              <span className="font-mono font-tabular num">{curves[curves.length - 1]?.date || "—"}</span>
            </span>
          )}
        </div>

        <div className="relative rounded-input bg-paper p-3">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-44 overflow-visible cursor-crosshair"
            aria-label="Synchronized normalized equity curve comparison"
            role="img"
            onMouseMove={handleSvgMouseMove}
            onMouseLeave={() => setHoverIndex(null)}
          >
            {/* Horizontal Grid lines */}
            <line x1={padX} y1={padY} x2={svgWidth - padX} y2={padY} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
            <line x1={padX} y1={padY + plotH * 0.5} x2={svgWidth - padX} y2={padY + plotH * 0.5} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
            <line x1={padX} y1={padY + plotH} x2={svgWidth - padX} y2={padY + plotH} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />

            {/* Base 100 reference line */}
            {minVal <= 100 && maxVal >= 100 && (() => {
              const base100Y = padY + plotH - ((100 - minVal) / range) * plotH;
              return (
                <line
                  x1={padX}
                  y1={base100Y}
                  x2={svgWidth - padX}
                  y2={base100Y}
                  stroke="var(--color-rule-2)"
                  strokeWidth="1"
                  strokeDasharray="4 2"
                  strokeOpacity="0.6"
                />
              );
            })()}

            {/* Render overlay paths */}
            {visibleRuns.map((run) => (
              <path
                key={run.id}
                d={pathMap[run.id]}
                fill="none"
                stroke={run.color}
                strokeWidth={run.id === "run_b" ? "2.5" : "1.75"}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Interactive hover indicator */}
            {hoverIndex !== null && (() => {
              const x = padX + (hoverIndex / Math.max(1, curves.length - 1)) * plotW;
              return (
                <line
                  x1={x}
                  y1={padY}
                  x2={x}
                  y2={padY + plotH}
                  stroke="currentColor"
                  strokeOpacity="0.3"
                  strokeWidth="1"
                />
              );
            })()}
          </svg>

          {/* Hover Value Bar */}
          {hoveredPoint && (
            <div className="flex flex-wrap items-center gap-3 pt-2.5 mt-2 border-t border-rule text-xs">
              {visibleRuns.map((r) => {
                const val = hoveredPoint[r.id];
                return (
                  <div key={`hov-${r.id}`} className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
                    <span className="text-ink-muted truncate max-w-[90px]">{r.name.split(":")[0]}:</span>
                    <span className="font-mono font-tabular num font-semibold text-ink">
                      {typeof val === "number" ? val.toFixed(1) : "--"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Comparative Financial Metrics Matrix */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-display font-semibold text-ink">Comparative Metrics Matrix</span>
          <span className="text-xs text-accent inline-flex items-center gap-1 font-medium">
            <Trophy className="w-3.5 h-3.5 shrink-0" /> Column leader highlighted
          </span>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full text-left text-xs border-y border-rule border-collapse">
            <thead>
              <tr className="border-b border-rule bg-paper-3/60 text-ink-muted font-medium">
                <th className="py-2.5 px-3">Strategy</th>
                <th className="py-2.5 px-3 text-right">CAGR</th>
                <th className="py-2.5 px-3 text-right">Sharpe</th>
                <th className="py-2.5 px-3 text-right">Sortino</th>
                <th className="py-2.5 px-3 text-right">Max DD</th>
                <th className="py-2.5 px-3 text-right">Calmar</th>
                <th className="py-2.5 px-3 text-right">Win Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {data.strategies.map((strat) => {
                const isSelected = activeStrategies[strat.id];
                const bic = strat.best_in_class || {};
                return (
                  <tr
                    key={`row-${strat.id}`}
                    className={`transition-colors duration-150 motion-reduce:transition-none ${
                      isSelected ? "hover:bg-paper/70" : "opacity-40"
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-ink">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: strat.color }} />
                        <span className="truncate max-w-[190px]">{strat.name}</span>
                      </div>
                    </td>

                    {/* CAGR */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-tabular num ${
                          bic.cagr
                            ? "bg-profit-dim text-profit font-semibold"
                            : "text-ink"
                        }`}
                      >
                        {strat.cagr > 0 ? `+${strat.cagr.toFixed(1)}%` : `${strat.cagr.toFixed(1)}%`}
                        {bic.cagr && <Check className="w-3 h-3 text-profit shrink-0" />}
                      </span>
                    </td>

                    {/* Sharpe Ratio */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-tabular num ${
                          bic.sharpe_ratio
                            ? "bg-accent-dim text-accent font-semibold"
                            : "text-ink"
                        }`}
                      >
                        {strat.sharpe_ratio.toFixed(2)}
                        {bic.sharpe_ratio && <Check className="w-3 h-3 text-accent shrink-0" />}
                      </span>
                    </td>

                    {/* Sortino Ratio */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-tabular num ${
                          bic.sortino_ratio
                            ? "bg-accent-dim text-accent font-semibold"
                            : "text-ink"
                        }`}
                      >
                        {strat.sortino_ratio.toFixed(2)}
                        {bic.sortino_ratio && <Check className="w-3 h-3 text-accent shrink-0" />}
                      </span>
                    </td>

                    {/* Max Drawdown */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-tabular num ${
                          bic.max_drawdown
                            ? "bg-profit-dim text-profit font-semibold"
                            : "text-loss"
                        }`}
                      >
                        {strat.max_drawdown_pct.toFixed(1)}%
                        {bic.max_drawdown && <Check className="w-3 h-3 text-profit shrink-0" />}
                      </span>
                    </td>

                    {/* Calmar Ratio */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-tabular num ${
                          bic.calmar_ratio
                            ? "bg-accent-dim text-accent font-semibold"
                            : "text-ink"
                        }`}
                      >
                        {strat.calmar_ratio.toFixed(2)}
                        {bic.calmar_ratio && <Check className="w-3 h-3 text-accent shrink-0" />}
                      </span>
                    </td>

                    {/* Win Rate */}
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-tabular num ${
                          bic.win_rate
                            ? "bg-profit-dim text-profit font-semibold"
                            : "text-ink"
                        }`}
                      >
                        {strat.win_rate_pct.toFixed(0)}%
                        {bic.win_rate && <Check className="w-3 h-3 text-profit shrink-0" />}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
