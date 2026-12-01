import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Radar, Sparkles, ChevronDown, ChevronUp, Clock } from "lucide-react";
import { GlassCard, RegimeBadge } from "../ui";
import { apiUrl } from "../../config";
import { useAppStore } from "../../store/useAppStore";

export interface RegimeProbabilities {
  bull?: number;
  sideways?: number;
  bear?: number;
  BULL?: number;
  SIDEWAYS?: number;
  BEAR?: number;
}

export interface TransitionMatrixRow {
  bull?: number;
  sideways?: number;
  bear?: number;
}

export interface MarkovAnalysis {
  hurst_exponent?: number;
  market_memory?: string;
  expected_durations_days?: Record<string, number>;
  transition_matrix?: Record<string, TransitionMatrixRow>;
}

export interface RegimeTelemetry {
  regime?: string;
  probabilities?: RegimeProbabilities;
  confidence?: number;
  description?: string;
  markov_analysis?: MarkovAnalysis;
}

export interface RegimeRadarProps {
  className?: string;
}

function resolveProbability(probs: RegimeProbabilities | undefined, lowerKey: "bull" | "sideways" | "bear", upperKey: "BULL" | "SIDEWAYS" | "BEAR"): number {
  if (!probs) return 0;
  const lowerVal = probs[lowerKey];
  if (typeof lowerVal === "number") return lowerVal;
  const upperVal = probs[upperKey];
  if (typeof upperVal === "number") return upperVal;
  return 0;
}

function formatDurationDays(
  durations: Record<string, number> | undefined,
  regimeName: string
): string {
  if (!durations) return "--";
  if (durations[regimeName] != null) return `${durations[regimeName]}d`;
  const matchedKey = Object.keys(durations).find(
    (k) =>
      k.toLowerCase().includes(regimeName.toLowerCase()) ||
      regimeName.toLowerCase().includes(k.toLowerCase())
  );
  if (matchedKey && durations[matchedKey] != null) {
    return `${durations[matchedKey]}d`;
  }
  const firstValue = Object.values(durations)[0];
  return firstValue != null ? `${firstValue}d` : "--";
}

export const RegimeRadar: React.FC<RegimeRadarProps> = ({ className = "" }) => {
  const shouldReduceMotion = useReducedMotion();
  const activeRegime = useAppStore((state) => state.activeRegime) as RegimeTelemetry | null;
  const setActiveRegime = useAppStore((state) => state.setActiveRegime);
  const [showMarkovDetails, setShowMarkovDetails] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(!activeRegime);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;
    const fetchRegime = async () => {
      if (activeRegime) return;
      setIsLoading(true);
      setFetchError(null);
      try {
        const response = await fetch(apiUrl("/api/regime/current"));
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data: RegimeTelemetry = await response.json();
        if (!isCancelled && data) {
          setActiveRegime(data);
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (isCancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        // Try fallback to /api/v1/regime/current
        try {
          const respV1 = await fetch(apiUrl("/api/v1/regime/current"));
          if (respV1.ok) {
            const dataV1: RegimeTelemetry = await respV1.json();
            if (!isCancelled && dataV1) {
              setActiveRegime(dataV1);
              setIsLoading(false);
              return;
            }
          }
        } catch {
          // Both failed
        }
        if (!isCancelled) {
          setIsLoading(false);
          setFetchError("Unable to load live regime");
        }
      }
    };
    fetchRegime();

    return () => {
      isCancelled = true;
    };
  }, [activeRegime, setActiveRegime]);

  const regimeName = activeRegime?.regime || "BULL";
  const bullPct = Math.round(resolveProbability(activeRegime?.probabilities, "bull", "BULL") * 100);
  const sidewaysPct = Math.round(resolveProbability(activeRegime?.probabilities, "sideways", "SIDEWAYS") * 100);
  const bearPct = Math.round(resolveProbability(activeRegime?.probabilities, "bear", "BEAR") * 100);
  const description =
    activeRegime?.description ||
    (isLoading
      ? "Calibrating macroeconomic regime model against live market telemetry…"
      : fetchError || "Market regime telemetry currently calibrating.");

  const matrix = activeRegime?.markov_analysis?.transition_matrix;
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

        <RegimeBadge regime={regimeName} size="sm" />
      </div>

      {/* Probability Bars */}
      <div className="flex flex-col gap-2.5 pt-1">
        {/* Bull Bar */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs font-medium font-body">
            <span className="text-profit">Bull market</span>
            <span className="font-mono font-tabular text-profit">{bullPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-profit-dim overflow-hidden">
            <motion.div
              initial={shouldReduceMotion ? false : { width: 0 }}
              animate={{ width: `${bullPct}%` }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.42, ease: barEase }}
              className="h-full rounded-full bg-profit"
            />
          </div>
        </div>

        {/* Sideways Bar */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs font-medium font-body">
            <span className="text-warning font-semibold">Sideways range</span>
            <span className="font-mono font-tabular text-warning">{sidewaysPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-warning-subtle overflow-hidden">
            <motion.div
              initial={shouldReduceMotion ? false : { width: 0 }}
              animate={{ width: `${sidewaysPct}%` }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.42, ease: barEase, delay: 0.08 }}
              className="h-full rounded-full bg-warning"
            />
          </div>
        </div>

        {/* Bear Bar */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs font-medium font-body">
            <span className="text-loss">Bear market</span>
            <span className="font-mono font-tabular text-loss">{bearPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-loss-dim overflow-hidden">
            <motion.div
              initial={shouldReduceMotion ? false : { width: 0 }}
              animate={{ width: `${bearPct}%` }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.42, ease: barEase, delay: 0.16 }}
              className="h-full rounded-full bg-loss"
            />
          </div>
        </div>
      </div>

      {/* Description Snippet (unbordered well inside GlassCard) */}
      <div className="flex items-start gap-2.5 p-3 rounded-input bg-paper-2 text-xs text-ink-2 leading-relaxed font-body">
        <Sparkles className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <span>{description}</span>
      </div>

      {/* Advanced Markov Regime & Hurst Exponent Engine */}
      <div className="pt-3 border-t border-rule flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-input bg-accent-dim text-accent font-medium text-xs font-body">
              Hurst:{" "}
              <span className="font-mono font-tabular">
                {activeRegime?.markov_analysis?.hurst_exponent?.toFixed(2) || "0.52"}
              </span>{" "}
              ({activeRegime?.markov_analysis?.market_memory || "Random walk"})
            </span>
            <span className="text-xs text-ink-muted flex items-center gap-1 font-body">
              <Clock className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>Duration:</span>
              <span className="font-mono font-tabular text-ink">
                {formatDurationDays(activeRegime?.markov_analysis?.expected_durations_days, regimeName)}
              </span>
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
              <div className="grid grid-cols-4 gap-1.5 text-center text-xs font-body">
                <div className="font-medium text-ink-muted text-left">From \ To</div>
                <div className="font-medium text-profit">Bull</div>
                <div className="font-medium text-warning">Sideways</div>
                <div className="font-medium text-loss">Bear</div>

                <div className="text-left font-medium text-profit">Bull</div>
                <div className="p-1 rounded bg-profit-dim text-profit font-mono font-tabular">
                  {Math.round((matrix?.["Low-Volatility Bull"]?.bull ?? 0.92) * 100)}%
                </div>
                <div className="p-1 rounded bg-[var(--bg-card)] text-ink-muted font-mono font-tabular">
                  {Math.round((matrix?.["Low-Volatility Bull"]?.sideways ?? 0.06) * 100)}%
                </div>
                <div className="p-1 rounded bg-[var(--bg-card)] text-ink-muted font-mono font-tabular">
                  {Math.round((matrix?.["Low-Volatility Bull"]?.bear ?? 0.02) * 100)}%
                </div>

                <div className="text-left font-medium text-warning">Sideways</div>
                <div className="p-1 rounded bg-[var(--bg-card)] text-ink-muted font-mono font-tabular">
                  {Math.round((matrix?.["Sideways Consolidation"]?.bull ?? 0.08) * 100)}%
                </div>
                <div className="p-1 rounded bg-warning-subtle text-warning font-mono font-tabular">
                  {Math.round((matrix?.["Sideways Consolidation"]?.sideways ?? 0.86) * 100)}%
                </div>
                <div className="p-1 rounded bg-[var(--bg-card)] text-ink-muted font-mono font-tabular">
                  {Math.round((matrix?.["Sideways Consolidation"]?.bear ?? 0.06) * 100)}%
                </div>

                <div className="text-left font-medium text-loss">Bear</div>
                <div className="p-1 rounded bg-[var(--bg-card)] text-ink-muted font-mono font-tabular">
                  {Math.round((matrix?.["High-Volatility Bear"]?.bull ?? 0.04) * 100)}%
                </div>
                <div className="p-1 rounded bg-[var(--bg-card)] text-ink-muted font-mono font-tabular">
                  {Math.round((matrix?.["High-Volatility Bear"]?.sideways ?? 0.08) * 100)}%
                </div>
                <div className="p-1 rounded bg-loss-dim text-loss font-mono font-tabular">
                  {Math.round((matrix?.["High-Volatility Bear"]?.bear ?? 0.88) * 100)}%
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GlassCard>
  );
};
