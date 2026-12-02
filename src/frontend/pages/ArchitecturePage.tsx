/* Hallmark · dropped onClick={() => setSelectedStageId(stage.id)} · replaced by scrollToStage(id) in sticky scrollytelling diagram */
import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useScroll,
  useMotionValueEvent,
} from "framer-motion";
import { ArrowRight, ShieldCheck, CheckCircle2 } from "lucide-react";
import { PrimaryButton } from "../components/ui/PrimaryButton";

type StageId = "foundation" | "regime" | "forecast" | "portfolio" | "guardrails";

interface SystemNode {
  id: StageId;
  label: string;
  sublabel: string;
}

const SYSTEM_NODES: SystemNode[] = [
  { id: "foundation", label: "Data & Safety Foundation", sublabel: "NSE EOD + T+1 causal boundary" },
  { id: "regime", label: "Stage 1: Market Weather", sublabel: "3-state GMM + Markov transitions" },
  { id: "forecast", label: "Stage 2: Return Ranges", sublabel: "16 signals + Split-Conformal cones" },
  { id: "portfolio", label: "Stage 3: Smart Diversification", sublabel: "LedoitWolf + HRP + MILP" },
  { id: "guardrails", label: "Stage 4: Costs & Guardrails", sublabel: "16.4 bps friction + 3-tier AI shield" },
];

const HORIZON_SCORECARD = [
  { horizon: "1M (21d)", hitRate: 54.88, coverage: 79.39, statRankIc: 0.0421, lgbmRankIc: -0.0129 },
  { horizon: "3M (63d)", hitRate: 59.02, coverage: 81.34, statRankIc: 0.0599, lgbmRankIc: -0.0439 },
  { horizon: "6M (126d)", hitRate: 63.90, coverage: 79.27, statRankIc: 0.0983, lgbmRankIc: -0.0957 },
];

const CRISIS_REPLAYS = [
  {
    period: "2020 COVID",
    segments: [
      { label: "Bear", pct: 70.6, tone: "loss" as const },
      { label: "Sideways", pct: 29.4, tone: "warning" as const },
    ],
  },
  {
    period: "2022 Rate-Hike",
    segments: [{ label: "Bear", pct: 100.0, tone: "loss" as const }],
  },
  {
    period: "2023-24 Rally",
    segments: [
      { label: "Bull", pct: 46.3, tone: "profit" as const },
      { label: "Sideways", pct: 48.0, tone: "warning" as const },
      { label: "Bear", pct: 5.7, tone: "loss" as const },
    ],
  },
];

const TECH_STACK = [
  "FastAPI",
  "React + TypeScript",
  "scikit-learn",
  "scipy",
  "pandas / pyarrow",
  "Gemini 2.5 Flash",
  "SQLite / PostgreSQL",
];

const SystemDiagramSvg: React.FC<{
  activeId: StageId;
  onSelect: (id: StageId) => void;
  reduceMotion: boolean;
}> = ({ activeId, onSelect, reduceMotion }) => {
  const activeIndex = SYSTEM_NODES.findIndex((n) => n.id === activeId);

  return (
    <svg
      viewBox="0 0 380 430"
      className="w-full h-auto select-none"
      role="img"
      aria-label="QuantNiti 5-step system architecture diagram"
    >
      {SYSTEM_NODES.map((node, idx) => {
        const y = 16 + idx * 82;
        const isActive = node.id === activeId;
        const isPassed = idx < activeIndex;
        const hasNext = idx < SYSTEM_NODES.length - 1;

        return (
          <g key={node.id}>
            {hasNext && (
              <g>
                <line
                  x1="36"
                  y1={y + 56}
                  x2="36"
                  y2={y + 82}
                  stroke={isPassed || isActive ? "var(--color-accent)" : "var(--color-rule-2)"}
                  strokeWidth={isActive ? 2.5 : 1.5}
                  strokeDasharray={isActive && !reduceMotion ? "4 4" : undefined}
                />
                {isActive && !reduceMotion && (
                  <motion.circle
                    cx="36"
                    r="3.5"
                    fill="var(--color-accent)"
                    initial={{ cy: y + 56, opacity: 0.9 }}
                    animate={{ cy: y + 82, opacity: [0.9, 1, 0.2] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </g>
            )}

            <g
              onClick={() => onSelect(node.id)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(node.id);
                }
              }}
            >
              <rect
                x="8"
                y={y}
                width="364"
                height="56"
                rx="10"
                fill={isActive ? "var(--color-accent-wash)" : "var(--color-paper-2)"}
                stroke={isActive ? "var(--color-accent)" : "transparent"}
                strokeWidth={isActive ? 1.5 : 0}
              />

              <circle
                cx="36"
                cy={y + 28}
                r="11"
                fill={isActive ? "var(--color-accent)" : "var(--color-paper-3)"}
              />
              {isActive && !reduceMotion && (
                <motion.circle
                  cx="36"
                  cy={y + 28}
                  r="11"
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth="1.5"
                  initial={{ r: 11, opacity: 0.7 }}
                  animate={{ r: 18, opacity: 0 }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                />
              )}
              <text
                x="36"
                y={y + 32}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--font-mono)"
                fill={isActive ? "var(--color-accent-ink)" : "var(--color-ink-2)"}
              >
                {idx === 0 ? "0" : idx}
              </text>

              <text
                x="60"
                y={y + 24}
                fontSize="15"
                fontWeight="600"
                fontFamily="var(--font-display)"
                fill={isActive ? "var(--color-ink)" : "var(--color-ink-2)"}
              >
                {node.label}
              </text>
              <text
                x="60"
                y={y + 43}
                fontSize="12.5"
                fontFamily="var(--font-body)"
                fill="var(--color-muted)"
              >
                {node.sublabel}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};

const RegimeWaveSvg: React.FC = () => (
  <svg viewBox="0 0 420 120" className="w-full h-auto" role="img" aria-label="3-state GMM regime wave">
    <rect x="0" y="0" width="420" height="120" rx="8" fill="var(--color-paper)" />
    <path
      d="M 16 82 C 55 82, 72 28, 128 28 C 180 28, 195 92, 244 92 C 288 92, 305 56, 354 56 C 378 56, 392 48, 404 42"
      fill="none"
      stroke="var(--color-accent)"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="128" cy="28" r="5" fill="var(--color-profit)" />
    <circle cx="244" cy="92" r="5" fill="var(--color-loss)" />
    <circle cx="354" cy="56" r="5" fill="var(--color-warning)" />
    <text x="128" y="18" textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--color-profit)">
      Bull 52.9d
    </text>
    <text x="244" y="110" textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--color-loss)">
      Bear 32.8d
    </text>
    <text x="354" y="42" textAnchor="middle" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--color-warning)">
      Sideways 73.2d
    </text>
  </svg>
);

const ConformalConeSvg: React.FC = () => (
  <svg viewBox="0 0 420 120" className="w-full h-auto" role="img" aria-label="Split-Conformal Q10 Q50 Q90 price cone">
    <rect x="0" y="0" width="420" height="120" rx="8" fill="var(--color-paper)" />
    <path
      d="M 24 66 L 130 66 L 388 18 L 388 104 L 130 66 Z"
      fill="var(--color-accent-wash)"
      opacity="0.9"
    />
    <line x1="24" y1="66" x2="130" y2="66" stroke="var(--color-ink-2)" strokeWidth="2" />
    <line x1="130" y1="66" x2="388" y2="18" stroke="var(--color-accent)" strokeWidth="1.5" strokeDasharray="4 3" />
    <line x1="130" y1="66" x2="388" y2="54" stroke="var(--color-accent)" strokeWidth="2.5" />
    <line x1="130" y1="66" x2="388" y2="104" stroke="var(--color-accent)" strokeWidth="1.5" strokeDasharray="4 3" />
    <text x="394" y="22" fontSize="10" fontFamily="var(--font-mono)" fill="var(--color-accent)">Q90</text>
    <text x="394" y="58" fontSize="10" fontFamily="var(--font-mono)" fill="var(--color-ink)">Q50</text>
    <text x="394" y="106" fontSize="10" fontFamily="var(--font-mono)" fill="var(--color-accent)">Q10</text>
    <text x="24" y="24" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--color-muted)">
      79% to 81% real-price coverage
    </text>
  </svg>
);

const HrpDendrogramSvg: React.FC = () => (
  <svg viewBox="0 0 420 120" className="w-full h-auto" role="img" aria-label="HRP cluster dendrogram and LIQUIDBEES sweep">
    <rect x="0" y="0" width="420" height="120" rx="8" fill="var(--color-paper)" />
    <path
      d="M 54 68 L 54 44 L 122 44 L 122 68 M 88 44 L 88 22 L 208 22 L 208 44 M 174 68 L 174 44 L 242 44 L 242 68"
      fill="none"
      stroke="var(--color-accent)"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="54" cy="68" r="4" fill="var(--color-accent)" />
    <circle cx="122" cy="68" r="4" fill="var(--color-accent)" />
    <circle cx="174" cy="68" r="4" fill="var(--color-accent-2)" />
    <circle cx="242" cy="68" r="4" fill="var(--color-accent-2)" />
    <rect x="274" y="24" width="130" height="52" rx="6" fill="var(--color-paper-2)" />
    <text x="284" y="44" fontSize="10.5" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--color-ink)">
      LIQUIDBEES
    </text>
    <text x="284" y="62" fontSize="10" fontFamily="var(--font-mono)" fill="var(--color-muted)">
      0.61% drag @ ₹1L
    </text>
    <text x="24" y="102" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--color-muted)">
      Div ratio 1.764 | 22% single-stock cap
    </text>
  </svg>
);

const GuardrailsSvg: React.FC = () => (
  <svg viewBox="0 0 420 120" className="w-full h-auto" role="img" aria-label="Delivery cost breakdown and 3-tier AI shield">
    <rect x="0" y="0" width="420" height="120" rx="8" fill="var(--color-paper)" />
    <rect x="16" y="20" width="184" height="36" rx="6" fill="var(--color-paper-2)" />
    <text x="26" y="36" fontSize="10.5" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--color-ink)">
      16.4 bps on ₹9L
    </text>
    <text x="26" y="50" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--color-muted)">
      15.0 bps default | STT + GST
    </text>
    <rect x="216" y="20" width="188" height="36" rx="6" fill="var(--color-accent-wash)" />
    <text x="226" y="36" fontSize="10.5" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--color-accent)">
      T+1 Backtester
    </text>
    <text x="226" y="50" fontSize="9.5" fontFamily="var(--font-body)" fill="var(--color-ink-2)">
      Next-bar execution only
    </text>
    <rect x="16" y="68" width="388" height="34" rx="6" fill="var(--color-profit-subtle)" />
    <text x="26" y="89" fontSize="10.5" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--color-profit)">
      3-Tier AI Shield (gemini-2.5-flash)
    </text>
  </svg>
);

const FoundationSvg: React.FC = () => (
  <svg viewBox="0 0 420 120" className="w-full h-auto" role="img" aria-label="NSE data ingestion and causal cleaning boundary">
    <rect x="0" y="0" width="420" height="120" rx="8" fill="var(--color-paper)" />
    <rect x="16" y="20" width="118" height="38" rx="6" fill="var(--color-paper-2)" />
    <text x="26" y="37" fontSize="11" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--color-ink)">
      yfinance NSE
    </text>
    <text x="26" y="51" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--color-muted)">
      66 files / 61 stocks
    </text>
    <line x1="134" y1="39" x2="152" y2="39" stroke="var(--color-accent)" strokeWidth="2" />
    <rect x="152" y="20" width="118" height="38" rx="6" fill="var(--color-accent-wash)" />
    <text x="162" y="37" fontSize="11" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--color-accent)">
      .ffill() only
    </text>
    <text x="162" y="51" fontSize="9.5" fontFamily="var(--font-body)" fill="var(--color-ink-2)">
      Zero .bfill() leakage
    </text>
    <line x1="270" y1="39" x2="288" y2="39" stroke="var(--color-accent)" strokeWidth="2" />
    <rect x="288" y="20" width="116" height="38" rx="6" fill="var(--color-profit-subtle)" />
    <text x="298" y="37" fontSize="11" fontWeight="600" fontFamily="var(--font-mono)" fill="var(--color-profit)">
      ADTV ≥ ₹10 Cr
    </text>
    <text x="298" y="51" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--color-ink-2)">
      Spread ≤ 0.15%
    </text>
    <rect x="16" y="72" width="388" height="30" rx="6" fill="var(--color-paper-2)" />
    <text x="26" y="91" fontSize="10.5" fontFamily="var(--font-mono)" fill="var(--color-muted)">
      Stale-cache-first fallback (_load_real_stale_cache)
    </text>
  </svg>
);

const STAGE_DECK: {
  id: StageId;
  title: string;
  badge: string;
  summary: string;
  renderVisual: () => React.ReactNode;
}[] = [
  {
    id: "foundation",
    title: "Stage 0: Data & Safety Foundation",
    badge: "Zero Leakage",
    summary:
      "Live NSE data via yfinance (66 cached parquet files, 61-stock eligible universe) passes through strict time-ordered .ffill() cleaning with zero .bfill() look-ahead, stale-cache fallback, and an ADTV ≥ ₹10 Cr / spread ≤ 0.15% liquidity screen.",
    renderVisual: () => <FoundationSvg />,
  },
  {
    id: "regime",
    title: "Stage 1: Market Weather",
    badge: "3-state GMM",
    summary:
      "A 3-state Gaussian Mixture Model with causal EMA smoothing classifies the market into Bull, Bear, or Sideways phases before any stock is scored. Laplace-smoothed Markov transitions estimate regime persistence at 52.9d Bull, 32.8d Bear, and 73.2d Sideways.",
    renderVisual: () => <RegimeWaveSvg />,
  },
  {
    id: "forecast",
    title: "Stage 2: Return Ranges",
    badge: "Split-Conformal",
    summary:
      "Sixteen technical and CAPM signals feed an Ito-adjusted drift model, wrapped in Split-Conformal calibration to output Q10, Q50, and Q90 price cones. Out-of-sample real-price coverage holds steady at 79% to 81% across 1M, 3M, and 6M horizons.",
    renderVisual: () => <ConformalConeSvg />,
  },
  {
    id: "portfolio",
    title: "Stage 3: Smart Diversification",
    badge: "HRP + MILP",
    summary:
      "LedoitWolf covariance shrinkage and Hierarchical Risk Parity cluster uncorrelated stocks with a 22% single-stock cap and a 1.764 diversification ratio. An integer MILP solver converts weights into whole shares and sweeps idle cash into LIQUIDBEES for 0.61% cash drag at ₹1L.",
    renderVisual: () => <HrpDendrogramSvg />,
  },
  {
    id: "guardrails",
    title: "Stage 4: Costs & Guardrails",
    badge: "T+1 + AI Shield",
    summary:
      "Every trade deducts NSE delivery friction (16.4 bps on ₹9L, 15.0 bps default) and executes at T+1 next-bar prices to prevent look-ahead bias. A 3-tier AI shield powered by gemini-2.5-flash fact-checks outputs and blocks prompt injection.",
    renderVisual: () => <GuardrailsSvg />,
  },
];

export const ArchitecturePage: React.FC = () => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [activeId, setActiveId] = useState<StageId>("foundation");
  const runwayRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const idx = Math.min(
      STAGE_DECK.length - 1,
      Math.max(0, Math.floor(latest * STAGE_DECK.length))
    );
    const nextId = STAGE_DECK[idx]?.id;
    if (nextId && nextId !== activeId) {
      setActiveId(nextId);
    }
  });

  const scrollToStage = (id: StageId) => {
    const idx = STAGE_DECK.findIndex((s) => s.id === id);
    const targetIdx = idx >= 0 ? idx : 0;
    setActiveId(STAGE_DECK[targetIdx].id);

    const runway = runwayRef.current;
    if (runway) {
      const runwayTop = runway.getBoundingClientRect().top + window.scrollY;
      const maxScroll = Math.max(0, runway.offsetHeight - window.innerHeight);
      const targetTop = runwayTop + (targetIdx / STAGE_DECK.length) * maxScroll + 8;
      window.scrollTo({
        top: targetTop,
        behavior: shouldReduceMotion ? "auto" : "smooth",
      });
    }
  };

  const activeStage = STAGE_DECK.find((s) => s.id === activeId) ?? STAGE_DECK[0];

  const revealProps = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.3 },
          transition: { duration: 0.4, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="min-h-screen bg-paper text-ink pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
        <header className="max-w-3xl space-y-3">
          <h1 className="text-3xl sm:text-4xl font-display font-semibold tracking-tight text-ink">
            How QuantNiti turns market noise into calibrated decisions
          </h1>
          <p className="text-base text-ink-2 leading-relaxed">
            Every recommendation passes through four deterministic stages: regime detection,
            conformal return ranges, risk-parity sizing, and statutory cost guardrails.
          </p>
        </header>

        {/* Desktop: Viewport-Pinned Sticky Scroll Deck (1 card visible at a time) */}
        <section ref={runwayRef} className="hidden lg:block relative h-[320vh]">
          <div className="sticky top-16 pt-2">
            <div className="w-full grid grid-cols-12 gap-6 items-start">
              <aside className="col-span-5 bg-paper-2 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-display font-semibold text-ink">System Pipeline</span>
                  <span className="text-sm font-mono font-tabular text-accent">5-step flow</span>
                </div>
                <SystemDiagramSvg
                  activeId={activeId}
                  onSelect={scrollToStage}
                  reduceMotion={shouldReduceMotion}
                />
              </aside>

              <div className="col-span-7 flex">
                <AnimatePresence mode="wait">
                  <motion.article
                    key={activeStage.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 28, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -28, scale: 0.98 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
                    }
                    className="w-full bg-paper-2 rounded-xl p-5 space-y-4 shadow-card"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl sm:text-2xl font-display font-semibold text-ink">
                        {activeStage.title}
                      </h2>
                      <span className="text-sm font-mono font-tabular text-accent">
                        {activeStage.badge}
                      </span>
                    </div>
                    {activeStage.renderVisual()}
                    <p className="text-base text-ink-2 leading-relaxed">
                      {activeStage.summary}
                    </p>
                  </motion.article>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile / Tablet: Clean Vertical Stack */}
        <section className="lg:hidden space-y-5">
          {STAGE_DECK.map((stage, idx) => (
            <motion.article
              key={stage.id}
              {...revealProps(idx * 0.04)}
              className="bg-paper-2 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-semibold text-ink">
                  {stage.title}
                </h2>
                <span className="text-xs font-mono font-tabular text-accent">
                  {stage.badge}
                </span>
              </div>
              {stage.renderVisual()}
              <p className="text-sm text-ink-2 leading-relaxed">{stage.summary}</p>
            </motion.article>
          ))}
        </section>

        <section className="space-y-8">
          <div className="bg-paper-2 rounded-xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-xl font-display font-semibold text-ink">
                  Hit Rate & 80% Cone Coverage
                </h2>
                <p className="text-sm text-ink-2">
                  Calibrated across <span className="font-mono font-tabular text-ink">820</span> out-of-sample observations.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-profit bg-profit-subtle px-3 py-1.5 rounded-full">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>“No future data is ever leaked into any historical prediction.”</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HORIZON_SCORECARD.map((row) => (
                <div key={row.horizon} className="bg-paper rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-tabular text-sm font-semibold text-ink">
                      {row.horizon}
                    </span>
                    <span className="text-xs text-muted">OOS 820 obs</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-2">Directional Hit Rate</span>
                      <span className="font-mono font-tabular font-semibold text-ink">
                        {row.hitRate.toFixed(2)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-paper-3 overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full"
                        style={{ width: `${row.hitRate}%` }}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-2">80% Cone Coverage</span>
                      <span className="font-mono font-tabular font-semibold text-profit">
                        {row.coverage.toFixed(2)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-paper-3 overflow-hidden">
                      <div
                        className="h-full bg-profit rounded-full"
                        style={{ width: `${row.coverage}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-paper-2 rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-xl font-display font-semibold text-ink">Crisis Replay</h2>
                <p className="text-sm text-ink-2">
                  Historical regime classification across major NSE market cycles.
                </p>
              </div>
              <div className="space-y-4">
                {CRISIS_REPLAYS.map((crisis) => (
                  <div key={crisis.period} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-tabular font-semibold text-ink">
                        {crisis.period}
                      </span>
                      <span className="font-mono font-tabular text-muted">
                        {crisis.segments.map((s) => `${s.pct.toFixed(1)}% ${s.label}`).join(" / ")}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-paper-3 overflow-hidden flex">
                      {crisis.segments.map((seg) => (
                        <div
                          key={seg.label}
                          style={{ width: `${seg.pct}%` }}
                          className={
                            seg.tone === "profit"
                              ? "bg-profit h-full"
                              : seg.tone === "loss"
                                ? "bg-loss h-full"
                                : "bg-warning h-full"
                          }
                          title={`${seg.label}: ${seg.pct}%`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-paper-2 rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-xl font-display font-semibold text-ink">
                  LightGBM Ablation
                </h2>
                <p className="text-sm text-ink-2">
                  Rank IC across <span className="font-mono font-tabular text-ink">61</span> NSE stocks and{" "}
                  <span className="font-mono font-tabular text-ink">1,235</span> dates.
                </p>
              </div>
              <div className="space-y-3">
                {HORIZON_SCORECARD.map((row) => (
                  <div key={row.horizon} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono font-tabular">
                      <span className="text-ink">{row.horizon}</span>
                      <span className="text-loss">LGBM {row.lgbmRankIc.toFixed(4)}</span>
                      <span className="text-profit">Stat ML +{row.statRankIc.toFixed(4)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 h-2.5">
                      <div className="bg-paper-3 rounded-l-full flex justify-end overflow-hidden">
                        <div
                          className="bg-loss h-full rounded-l-full"
                          style={{ width: `${Math.min(100, Math.abs(row.lgbmRankIc) * 900)}%` }}
                        />
                      </div>
                      <div className="bg-paper-3 rounded-r-full flex justify-start overflow-hidden">
                        <div
                          className="bg-profit h-full rounded-r-full"
                          style={{ width: `${Math.min(100, row.statRankIc * 900)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-paper-2 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {TECH_STACK.map((tech) => (
                <span
                  key={tech}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-paper text-xs font-medium text-ink-2"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                  {tech}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate("/grow")}
                className="px-4 py-2 rounded-lg bg-paper text-sm font-medium text-ink hover:bg-paper-3 transition-colors"
              >
                Build Portfolio
              </button>
              <PrimaryButton onClick={() => navigate("/")} className="shrink-0">
                <span>Explore Live Signals</span>
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </PrimaryButton>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ArchitecturePage;
