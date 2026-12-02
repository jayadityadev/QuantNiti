/* Hallmark · Cobalt tokens only · tablist pipeline replaces the sticky scroll deck so the stage is selectable by tap, click and arrow keys */
import React, { useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { PrimaryButton } from "../components/ui/PrimaryButton";

type StageId = "foundation" | "regime" | "forecast" | "portfolio" | "guardrails";

interface StageFigure {
  value: string;
  label: string;
}

interface Stage {
  id: StageId;
  step: number;
  title: string;
  shortLabel: string;
  oneLiner: string;
  does: string;
  protects: string;
  money: string;
  figures: StageFigure[];
  hood: string[];
  Visual: React.FC;
}

const VisualFrame: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <svg viewBox="0 0 360 132" className="block w-full max-w-[520px] mx-auto h-auto select-none" role="img" aria-label={label}>
    <rect x="0" y="0" width="360" height="132" rx="10" fill="var(--color-paper)" />
    {children}
  </svg>
);

const RegimeVisual: React.FC = () => (
  <VisualFrame label="Market phases: Bull lasts about 52.9 days, Bear 32.8 days, Sideways 73.2 days">
    <path
      d="M 14 96 C 48 96, 62 36, 112 36 C 158 36, 172 104, 214 104 C 252 104, 266 66, 310 66 C 328 66, 340 58, 348 54"
      fill="none"
      stroke="var(--color-accent)"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="112" cy="36" r="5" fill="var(--color-profit)" />
    <circle cx="214" cy="104" r="5" fill="var(--color-loss)" />
    <circle cx="310" cy="66" r="5" fill="var(--color-warning)" />
    <text x="112" y="24" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-profit)">
      Bull 52.9d
    </text>
    <text x="214" y="124" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-loss)">
      Bear 32.8d
    </text>
    <text x="310" y="52" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-warning)">
      Sideways 73.2d
    </text>
  </VisualFrame>
);

const RangeVisual: React.FC = () => (
  <VisualFrame label="A price range widening over time with a likely low, middle and high path">
    <path d="M 20 70 L 110 70 L 300 22 L 300 118 L 110 70 Z" fill="var(--color-accent-wash)" />
    <line x1="20" y1="70" x2="110" y2="70" stroke="var(--color-ink-2)" strokeWidth="2" />
    <line x1="110" y1="70" x2="300" y2="22" stroke="var(--color-accent)" strokeWidth="1.5" strokeDasharray="4 3" />
    <line x1="110" y1="70" x2="300" y2="62" stroke="var(--color-accent)" strokeWidth="2.5" />
    <line x1="110" y1="70" x2="300" y2="118" stroke="var(--color-accent)" strokeWidth="1.5" strokeDasharray="4 3" />
    <text x="308" y="26" fontSize="12" fill="var(--color-accent)">High</text>
    <text x="308" y="66" fontSize="12" fill="var(--color-ink)">Likely</text>
    <text x="308" y="122" fontSize="12" fill="var(--color-accent)">Low</text>
    <text x="20" y="22" fontSize="12" fill="var(--color-muted)">Today</text>
  </VisualFrame>
);

const FlowVisual: React.FC<{ steps: { top: string; bottom: string; tone: "plain" | "accent" | "profit" }[] }> = ({
  steps,
}) => (
  <ol className="grid grid-cols-1 xl:grid-cols-3 gap-2 list-none p-0 m-0">
    {steps.map((s, i) => (
      <li
        key={s.top}
        className={`rounded-input px-3 py-2.5 min-w-0 ${
          s.tone === "accent" ? "bg-accent-dim" : s.tone === "profit" ? "bg-profit-dim" : "bg-paper"
        }`}
      >
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="font-mono font-tabular">{i + 1}</span>
          <span className="h-px flex-1 bg-rule" aria-hidden="true" />
        </div>
        <p className="mt-1 text-sm font-semibold text-ink break-words">{s.top}</p>
        <p className="text-xs text-ink-2 break-words">{s.bottom}</p>
      </li>
    ))}
  </ol>
);

const FoundationVisual: React.FC = () => (
  <FlowVisual
    steps={[
      { top: "NSE daily prices", bottom: "66 files, 61 stocks", tone: "plain" },
      { top: "Past data only", bottom: "Gaps use the last known price", tone: "accent" },
      { top: "Liquid stocks only", bottom: "Daily value 10 Cr or more, spread 0.15% or less", tone: "profit" },
    ]}
  />
);

const PortfolioVisual: React.FC = () => (
  <FlowVisual
    steps={[
      { top: "Spread across clusters", bottom: "22% cap on any one stock", tone: "accent" },
      { top: "Whole shares", bottom: "Weights become real buy orders", tone: "plain" },
      { top: "Idle cash in LIQUIDBEES", bottom: "0.61% drag at ₹1L", tone: "profit" },
    ]}
  />
);

const GuardrailsVisual: React.FC = () => (
  <FlowVisual
    steps={[
      { top: "Real costs deducted", bottom: "16.4 bps (0.164%) on ₹9L, STT + GST", tone: "plain" },
      { top: "Next-day prices", bottom: "Orders fill at the next day's price", tone: "accent" },
      { top: "3-tier AI shield", bottom: "Fact-checks and blocks injection", tone: "profit" },
    ]}
  />
);

const STAGES: Stage[] = [
  {
    id: "foundation",
    step: 0,
    title: "Data & Safety Foundation",
    shortLabel: "Data",
    oneLiner: "Clean past prices, tradable stocks only",
    does:
      "Pulls daily NSE prices for a 61-stock eligible universe (66 cached files) and cleans them using only information that existed at the time. Illiquid stocks are screened out before anything else runs.",
    protects:
      "Results can not quietly peek at the future, and every stock you see is one you could actually buy and sell without a wide spread.",
    money: "No look-ahead gains that vanish when you invest real money.",
    figures: [
      { value: "61", label: "stocks in the eligible universe" },
      { value: "₹10 Cr", label: "minimum average daily traded value" },
      { value: "0.15%", label: "maximum bid-ask spread" },
    ],
    hood: [
      "Source: yfinance NSE end-of-day data, 66 cached parquet files",
      "Cleaning: .ffill() only, zero .bfill() look-ahead",
      "Fallback: stale-cache-first (_load_real_stale_cache)",
      "Screen: ADTV >= 10 Cr, spread <= 0.15%",
    ],
    Visual: FoundationVisual,
  },
  {
    id: "regime",
    step: 1,
    title: "Market Weather",
    shortLabel: "Weather",
    oneLiner: "Is the market rising, falling or flat?",
    does:
      "Before any stock is scored, the engine labels the market as Bull, Bear or Sideways. The label only uses data up to today, and it estimates how long each phase usually lasts.",
    protects:
      "Stocks are judged against the current market mood, so a falling market does not get mistaken for a bad stock, or the reverse.",
    money: "A Bear phase typically lasts about 33 days, so you know how long a rough patch has tended to last.",
    figures: [
      { value: "52.9d", label: "typical Bull phase" },
      { value: "32.8d", label: "typical Bear phase" },
      { value: "73.2d", label: "typical Sideways phase" },
    ],
    hood: [
      "3-state Gaussian Mixture Model with causal EMA smoothing",
      "Laplace-smoothed Markov transitions for regime persistence",
    ],
    Visual: RegimeVisual,
  },
  {
    id: "forecast",
    step: 2,
    title: "Return Ranges",
    shortLabel: "Ranges",
    oneLiner: "A range, not a single guess",
    does:
      "Sixteen price and market signals feed a drift model. Instead of one target price, you get a low, likely and high path that is calibrated against real past outcomes.",
    protects:
      "A range shows how unsure the engine really is. Out of sample, the real price landed inside the range 79% to 81% of the time across 1M, 3M and 6M.",
    money: "You see the plausible spread of outcomes before you commit money.",
    figures: [
      { value: "16", label: "signals feed the model" },
      { value: "79% to 81%", label: "real-price coverage out of sample" },
      { value: "1M, 3M, 6M", label: "horizons checked" },
    ],
    hood: [
      "16 technical and CAPM signals, Ito-adjusted drift model",
      "Split-Conformal calibration producing Q10, Q50 and Q90 price cones",
    ],
    Visual: RangeVisual,
  },
  {
    id: "portfolio",
    step: 3,
    title: "Smart Diversification",
    shortLabel: "Mix",
    oneLiner: "Spread money so one stock can not sink you",
    does:
      "Groups stocks that move together, then spreads your money across the groups. No single stock can take more than 22% of the portfolio, and the result is turned into whole shares you can buy.",
    protects:
      "If one holding falls hard, the rest of the portfolio is built to absorb it. Idle cash earns a liquid-fund return instead of sitting still.",
    money: "Only 0.61% cash drag on a ₹1L portfolio.",
    figures: [
      { value: "22%", label: "cap on any single stock" },
      { value: "1.764", label: "diversification ratio" },
      { value: "0.61%", label: "cash drag at ₹1L" },
    ],
    hood: [
      "LedoitWolf covariance shrinkage",
      "Hierarchical Risk Parity clustering",
      "Integer MILP solver for whole shares; idle cash swept into LIQUIDBEES",
    ],
    Visual: PortfolioVisual,
  },
  {
    id: "guardrails",
    step: 4,
    title: "Costs & Guardrails",
    shortLabel: "Costs",
    oneLiner: "Real fees counted, AI answers checked",
    does:
      "Every trade pays the real NSE delivery costs, and orders fill at the next day's price rather than the one you could not have known. A 3-tier AI shield fact-checks what the assistant tells you.",
    protects:
      "Returns you see are after costs, not before. The shield also blocks prompt-injection attempts so the assistant stays on your side.",
    money: "16.4 bps (0.164%) on a ₹9L trade, 15.0 bps (0.15%) by default, including STT and GST.",
    figures: [
      { value: "16.4 bps", label: "delivery cost on ₹9L (0.164%)" },
      { value: "15.0 bps", label: "default cost (0.15%)" },
      { value: "3 tiers", label: "AI shield checks" },
    ],
    hood: [
      "NSE delivery friction incl. STT + GST",
      "T+1 backtester: next-bar execution only",
      "3-tier AI shield on gemini-2.5-flash",
    ],
    Visual: GuardrailsVisual,
  },
];

const HORIZON_SCORECARD = [
  { horizon: "1M (21d)", hitRate: 54.88, coverage: 79.39, statRankIc: 0.0421, lgbmRankIc: -0.0129 },
  { horizon: "3M (63d)", hitRate: 59.02, coverage: 81.34, statRankIc: 0.0599, lgbmRankIc: -0.0439 },
  { horizon: "6M (126d)", hitRate: 63.9, coverage: 79.27, statRankIc: 0.0983, lgbmRankIc: -0.0957 },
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

const tabId = (base: string, id: StageId) => `${base}-tab-${id}`;
const panelId = (base: string, id: StageId) => `${base}-panel-${id}`;

export const ArchitecturePage: React.FC = () => {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion() ?? false;
  const base = useId().replace(/:/g, "");
  const [index, setIndex] = useState(0);
  const [hoodOpen, setHoodOpen] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const stage = STAGES[index];
  const last = STAGES.length - 1;

  const select = (i: number, focus = false) => {
    const next = Math.min(last, Math.max(0, i));
    setIndex(next);
    setHoodOpen(false);
    if (focus) tabRefs.current[next]?.focus();
  };

  const onTabKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        select(index === last ? 0 : index + 1, true);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        select(index === 0 ? last : index - 1, true);
        break;
      case "Home":
        e.preventDefault();
        select(0, true);
        break;
      case "End":
        e.preventDefault();
        select(last, true);
        break;
    }
  };

  const reveal = (delay = 0) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: { duration: 0.35, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

  return (
    <div className="min-h-screen bg-paper text-ink pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
        <header className="space-y-5">
          <div className="max-w-3xl space-y-3">
            <h1 className="text-3xl sm:text-4xl font-display font-semibold tracking-tight text-ink text-balance break-words min-w-0">
              How QuantNiti turns market noise into calibrated decisions
            </h1>
            <p className="text-base text-ink-2 leading-relaxed">
              Every recommendation passes through a safe data foundation and four checks before it reaches your
              money. Pick a step to see what it does and why it protects you.
            </p>
          </div>
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { v: "61", l: "NSE stocks screened for liquidity" },
              { v: "820", l: "out-of-sample checks behind the scorecard" },
              { v: "79% to 81%", l: "real prices inside the forecast range" },
              { v: "16.4 bps", l: "trading cost counted on a ₹9L trade (0.164%)" },
            ].map((f) => (
              <div key={f.l} className="bg-paper-2 rounded-card px-4 py-3 min-w-0 flex flex-col-reverse justify-end">
                <dt className="text-xs text-ink-2 leading-snug">{f.l}</dt>
                <dd className="m-0 font-mono font-tabular text-lg font-semibold text-ink">{f.v}</dd>
              </div>
            ))}
          </dl>
        </header>

        <section aria-labelledby={`${base}-pipeline`} className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <h2 id={`${base}-pipeline`} className="text-xl font-display font-semibold text-ink">
              The pipeline
            </h2>
            <p className="text-sm text-ink-2" aria-live="polite">
              Step <span className="font-mono font-tabular text-ink">{index + 1}</span> of{" "}
              <span className="font-mono font-tabular text-ink">{STAGES.length}</span>
            </p>
          </div>

          <div
            className="h-1.5 rounded-full bg-paper-3 overflow-hidden"
            role="progressbar"
            aria-label="Pipeline progress"
            aria-valuemin={1}
            aria-valuemax={STAGES.length}
            aria-valuenow={index + 1}
          >
            <div
              className="h-full w-full origin-left bg-accent rounded-full transition-transform duration-[220ms] ease-out motion-reduce:transition-none"
              style={{ transform: `scaleX(${(index + 1) / STAGES.length})` }}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 xl:gap-6 xl:items-start">
            <div
              role="tablist"
              aria-label="QuantNiti pipeline stages"
              aria-orientation="horizontal"
              onKeyDown={onTabKeyDown}
              className="xl:col-span-4 grid grid-cols-5 xl:grid-cols-1 xl:content-start gap-1.5 xl:gap-2 xl:bg-paper-2 xl:rounded-card xl:p-2 xl:sticky xl:top-20"
            >
              {STAGES.map((s, i) => {
                const active = i === index;
                const passed = i < index;
                return (
                  <button
                    key={s.id}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    id={tabId(base, s.id)}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    aria-controls={panelId(base, s.id)}
                    tabIndex={active ? 0 : -1}
                    onClick={() => select(i)}
                    className={`min-h-[56px] xl:min-h-[44px] min-w-0 rounded-input px-1 py-2 xl:px-3 xl:py-3 flex flex-col xl:flex-row items-center gap-1 xl:gap-3 text-center xl:text-left transition-colors duration-[120ms] ${focusRing} ${
                      active
                        ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink"
                        : "bg-paper-2 xl:bg-transparent text-ink hover:bg-paper-3"
                    }`}
                  >
                    <span
                      className={`shrink-0 w-7 h-7 rounded-full inline-flex items-center justify-center font-mono font-tabular text-xs font-semibold ${
                        active
                          ? "bg-paper text-ink dark:bg-accent-ink dark:text-accent"
                          : passed
                            ? "bg-accent text-accent-ink"
                            : "bg-paper-3 text-ink-2"
                      }`}
                    >
                      {s.step}
                    </span>
                    <span className="min-w-0 block">
                      <span className="block text-xs xl:hidden font-medium leading-tight">{s.shortLabel}</span>
                      <span className="hidden xl:block text-sm font-semibold font-display leading-snug">
                        {s.title}
                      </span>
                      <span
                        className={`hidden xl:block text-xs leading-snug ${
                          active ? "opacity-80" : "text-ink-2"
                        }`}
                      >
                        {s.oneLiner}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="xl:col-span-8 min-w-0">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={stage.id}
                  role="tabpanel"
                  id={panelId(base, stage.id)}
                  aria-labelledby={tabId(base, stage.id)}
                  tabIndex={0}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className={`bg-[var(--bg-card)] border border-rule shadow-card dark:shadow-none rounded-card p-5 sm:p-6 space-y-5 ${focusRing}`}
                >
                  <div className="space-y-1">
                    <p className="text-sm text-accent font-medium">
                      {stage.step === 0 ? "Foundation" : `Stage ${stage.step}`}
                    </p>
                    <h3 className="text-2xl font-display font-semibold text-ink break-words">{stage.title}</h3>
                    <p className="text-base text-ink-2">{stage.oneLiner}</p>
                  </div>

                  <stage.Visual />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-ink">What it does</h4>
                      <p className="text-sm text-ink-2 leading-relaxed">{stage.does}</p>
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-ink">Why it protects you</h4>
                      <p className="text-sm text-ink-2 leading-relaxed">{stage.protects}</p>
                    </div>
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 list-none p-0 m-0">
                    {stage.figures.map((f) => (
                      <li
                        key={f.label}
                        className="bg-[var(--bg-card-subtle)] rounded-input px-3 py-2.5 min-w-0 flex items-baseline gap-3 sm:block"
                      >
                        <span className="block shrink-0 font-mono font-tabular text-lg font-semibold text-ink break-words">
                          {f.value}
                        </span>
                        <span className="block text-xs text-ink-2 leading-snug">{f.label}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-start gap-3 rounded-input bg-accent-dim px-4 py-3">
                    <Wallet className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-sm text-ink leading-relaxed">
                      <span className="font-semibold">For your money: </span>
                      {stage.money}
                    </p>
                  </div>

                  <div>
                    <button
                      type="button"
                      aria-expanded={hoodOpen}
                      aria-controls={`${base}-hood`}
                      onClick={() => setHoodOpen((v) => !v)}
                      className={`min-h-[44px] inline-flex items-center gap-2 rounded-input px-2 -ml-2 text-sm font-medium text-accent hover:bg-accent-dim ${focusRing}`}
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-[120ms] motion-reduce:transition-none ${
                          hoodOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                      Under the hood
                    </button>
                    <ul
                      id={`${base}-hood`}
                      hidden={!hoodOpen}
                      className="mt-1 space-y-1.5 list-none p-0 m-0"
                    >
                      {stage.hood.map((h) => (
                        <li
                          key={h}
                          className="text-xs font-mono text-ink-2 bg-[var(--bg-card-subtle)] rounded-input px-3 py-2 break-words [overflow-wrap:anywhere]"
                        >
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-rule pt-4">
                    <button
                      type="button"
                      onClick={() => select(index - 1)}
                      disabled={index === 0}
                      className={`min-h-[44px] inline-flex items-center gap-2 px-4 rounded-input border border-rule text-sm font-medium text-ink hover:bg-paper-2 disabled:opacity-40 disabled:pointer-events-none ${focusRing}`}
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => select(index + 1)}
                      disabled={index === last}
                      className={`min-h-[44px] inline-flex items-center gap-2 px-4 rounded-input bg-accent text-accent-ink text-sm font-medium hover:bg-accent-hover disabled:opacity-40 disabled:pointer-events-none ${focusRing}`}
                    >
                      <span>Next stage</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <motion.div {...reveal()} className="bg-paper-2 rounded-card p-5 sm:p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h2 className="text-xl font-display font-semibold text-ink">Hit rate and 80% range coverage</h2>
                <p className="text-sm text-ink-2">
                  Calibrated across <span className="font-mono font-tabular text-ink">820</span> out-of-sample
                  observations. Hit rate is how often the direction call was right; coverage is how often the real
                  price stayed inside the 80% range.
                </p>
              </div>
              <div className="flex items-start gap-2 text-sm text-profit bg-profit-dim px-3 py-2 rounded-input lg:max-w-sm">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>No future data is ever leaked into any historical prediction.</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {HORIZON_SCORECARD.map((row) => (
                <div key={row.horizon} className="bg-paper rounded-input p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-tabular text-sm font-semibold text-ink">{row.horizon}</span>
                    <span className="text-xs text-ink-muted">820 checks</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="text-ink-2">Directional hit rate</span>
                      <span className="font-mono font-tabular font-semibold text-ink">{row.hitRate.toFixed(2)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-paper-3 overflow-hidden">
                      <div className="h-full bg-accent rounded-full" style={{ width: `${row.hitRate}%` }} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="text-ink-2">80% range coverage</span>
                      <span className="font-mono font-tabular font-semibold text-profit">
                        {row.coverage.toFixed(2)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-paper-3 overflow-hidden">
                      <div className="h-full bg-profit rounded-full" style={{ width: `${row.coverage}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <motion.div {...reveal(0.05)} className="bg-paper-2 rounded-card p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-xl font-display font-semibold text-ink">Crisis replay</h2>
                <p className="text-sm text-ink-2">
                  How the market-weather stage labelled major NSE market cycles after the fact.
                </p>
              </div>
              <div className="space-y-4">
                {CRISIS_REPLAYS.map((crisis) => (
                  <div key={crisis.period} className="space-y-1.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-xs">
                      <span className="font-semibold text-ink">{crisis.period}</span>
                      <span className="font-mono font-tabular text-ink-muted break-words">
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
            </motion.div>

            <motion.div {...reveal(0.1)} className="bg-paper-2 rounded-card p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-xl font-display font-semibold text-ink">LightGBM ablation</h2>
                <p className="text-sm text-ink-2">
                  Rank IC (how well a ranking matches later returns) across{" "}
                  <span className="font-mono font-tabular text-ink">61</span> NSE stocks and{" "}
                  <span className="font-mono font-tabular text-ink">1,235</span> dates. Higher is better.
                </p>
              </div>
              <div className="space-y-3">
                {HORIZON_SCORECARD.map((row) => (
                  <div key={row.horizon} className="space-y-1">
                    <div className="flex flex-wrap justify-between gap-x-3 text-xs font-mono font-tabular">
                      <span className="text-ink">{row.horizon}</span>
                      <span className="text-loss">LightGBM {row.lgbmRankIc.toFixed(4)}</span>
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
            </motion.div>
          </div>

          <div className="bg-paper-2 rounded-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {TECH_STACK.map((tech) => (
                <span
                  key={tech}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-paper text-xs font-medium text-ink-2"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  {tech}
                </span>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate("/grow")}
                className={`min-h-[44px] px-4 rounded-input border border-rule text-sm font-medium text-ink hover:bg-paper-3 ${focusRing}`}
              >
                Build Portfolio
              </button>
              <PrimaryButton onClick={() => navigate("/")} className="shrink-0 min-h-[44px]">
                <span className="inline-flex items-center gap-1.5">
                  Explore Live Signals
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </PrimaryButton>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ArchitecturePage;
