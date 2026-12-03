import React, { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Radar, Sparkles, ChevronDown, ChevronUp, Clock } from "lucide-react";
import { GlassCard, RegimeBadge, AsyncState } from "../ui";
import { useRegime } from "../../context/RegimeContext";
import type { CurrentRegimeResponse, MarketRegime } from "../../api/types";
import { NOT_AVAILABLE } from "../../utils/formatters";

export interface RegimeRadarProps {
  className?: string;
}

const PROBABILITY_ROWS = [
  { key: "bull", label: "Bull market", text: "text-profit", track: "bg-profit-dim", fill: "bg-profit", delay: 0 },
  { key: "sideways", label: "Sideways range", text: "text-warning", track: "bg-warning-subtle", fill: "bg-warning", delay: 0.08 },
  { key: "bear", label: "Bear market", text: "text-loss", track: "bg-loss-dim", fill: "bg-loss", delay: 0.16 },
] as const;

/** One row per regime the market can start in; `own` is the column where the market stays put. */
const MATRIX_ROWS: Array<{
  regime: MarketRegime;
  label: string;
  text: string;
  own: "bull" | "sideways" | "bear";
  ownTone: string;
}> = [
  { regime: "Low-Volatility Bull", label: "Bull", text: "text-profit", own: "bull", ownTone: "bg-profit-dim text-profit" },
  { regime: "Sideways Consolidation", label: "Sideways", text: "text-warning", own: "sideways", ownTone: "bg-warning-subtle text-warning" },
  { regime: "High-Volatility Bear", label: "Bear", text: "text-loss", own: "bear", ownTone: "bg-loss-dim text-loss" },
];
const MATRIX_COLUMNS = ["bull", "sideways", "bear"] as const;

function pct(value: number | undefined): string {
  return typeof value === "number" ? `${Math.round(value * 100)}%` : NOT_AVAILABLE;
}

function formatDuration(regime: CurrentRegimeResponse): string {
  const days = regime.markov_analysis?.expected_durations_days?.[regime.regime];
  return typeof days === "number" ? `${days}d` : NOT_AVAILABLE;
}

export const RegimeRadar: React.FC<RegimeRadarProps> = ({ className = "" }) => {
  const shouldReduceMotion = useReducedMotion();
  const { regime, loading, error, refetch } = useRegime();
  const [showMarkovDetails, setShowMarkovDetails] = useState<boolean>(false);

  const matrix = regime?.markov_analysis?.transition_matrix;
  const barEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

  return (
    <GlassCard className={`p-5 flex flex-col gap-4 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Radar className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
              Market regime radar
            </h3>
            <span className="font-body text-xs text-ink-muted block truncate">
              3-State Economically Constrained Regime Model
            </span>
          </div>
        </div>

        {regime && <RegimeBadge regime={regime.regime} size="sm" />}
      </div>

      <AsyncState loading={loading} error={error} onRetry={refetch} compact>
        {regime && (
          <>
            {/* Probability Bars */}
            <div className="flex flex-col gap-2.5 pt-1">
              {PROBABILITY_ROWS.map((row) => {
                const value = regime.probabilities?.[row.key];
                return (
                  <div key={row.key} className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs font-medium font-body">
                      <span className={row.text}>{row.label}</span>
                      <span className={`font-mono font-tabular ${row.text}`}>{pct(value)}</span>
                    </div>
                    <div className={`h-2 w-full rounded-full ${row.track} overflow-hidden`}>
                      <motion.div
                        initial={shouldReduceMotion ? false : { width: 0 }}
                        animate={{ width: `${Math.round((value ?? 0) * 100)}%` }}
                        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.42, ease: barEase, delay: row.delay }}
                        className={`h-full rounded-full ${row.fill}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Description Snippet (unbordered well inside GlassCard) */}
            <div className="flex items-start gap-2.5 p-3 rounded-input bg-paper-2 text-xs text-ink-2 leading-relaxed font-body">
              <Sparkles className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>{regime.description}</span>
            </div>

            {/* Advanced Markov Regime & Hurst Exponent Engine */}
            <div className="pt-3 border-t border-rule flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-input bg-accent-dim text-accent font-medium text-xs font-body">
                    Hurst:{" "}
                    {regime.markov_analysis ? (
                      <>
                        <span className="font-mono font-tabular">{regime.markov_analysis.hurst_exponent.toFixed(2)}</span> (
                        {regime.markov_analysis.market_memory})
                      </>
                    ) : (
                      NOT_AVAILABLE
                    )}
                  </span>
                  <span className="text-xs text-ink-muted flex items-center gap-1 font-body">
                    <Clock className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>Duration:</span>
                    <span className="font-mono font-tabular text-ink">{formatDuration(regime)}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMarkovDetails(!showMarkovDetails)}
                  aria-expanded={showMarkovDetails}
                  className="text-xs font-display font-medium text-accent hover:underline active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-0.5 rounded-input px-1.5 py-0.5 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none whitespace-nowrap"
                >
                  <span>Markov transition</span>
                  {showMarkovDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Collapsible Transition Matrix Table (unbordered well inside GlassCard) */}
              <AnimatePresence>
                {showMarkovDetails && (
                  <motion.div
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: shouldReduceMotion ? 0.05 : 0.2 }}
                    className="overflow-hidden rounded-input bg-paper-2 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink font-body">
                      <span>Transition probabilities matrix P(S_t+1 | S_t)</span>
                      <span className="text-accent font-body text-xs whitespace-nowrap">Row stochastic</span>
                    </div>
                    {matrix ? (
                      <div className="grid grid-cols-4 gap-1.5 text-center text-xs font-body">
                        <div className="font-medium text-ink-muted text-left">From \ To</div>
                        <div className="font-medium text-profit">Bull</div>
                        <div className="font-medium text-warning">Sideways</div>
                        <div className="font-medium text-loss">Bear</div>

                        {MATRIX_ROWS.map((row) => (
                          <React.Fragment key={row.regime}>
                            <div className={`text-left font-medium ${row.text}`}>{row.label}</div>
                            {MATRIX_COLUMNS.map((column) => (
                              <div
                                key={column}
                                className={`p-1 rounded font-mono font-tabular ${
                                  column === row.own ? row.ownTone : "bg-[var(--bg-card)] text-ink-muted"
                                }`}
                              >
                                {pct(matrix[row.regime]?.[column])}
                              </div>
                            ))}
                          </React.Fragment>
                        ))}
                      </div>
                    ) : (
                      <p className="text-ink-muted font-body">{NOT_AVAILABLE}</p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        )}
      </AsyncState>
    </GlassCard>
  );
};
