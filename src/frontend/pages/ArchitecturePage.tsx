/* Hallmark · Cobalt tokens only · Variant B "The receipt": one editorial scroll that follows a recommendation from raw prices to your portfolio and ends in an itemised receipt */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { animate, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowDown, ArrowRight, Check, ChevronDown, ShieldCheck } from "lucide-react";
import { DUR, EASE, SPRING, STAGGER } from "../components/architecture/storyMotion";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import {
  DiversificationStoryIllustration,
  FoundationStoryIllustration,
  GuardrailsStoryIllustration,
  RangeStoryIllustration,
  REGIME_DAYS,
  StoryHeroIllustration,
  WeatherStoryIllustration,
  type IllustrationTone,
  type Regime,
} from "../components/architecture/StoryIllustrations";

/* ------------------------------------------------------------------ data */

interface Chapter {
  step: number;
  id: string;
  title: string;
  shortLabel: string;
  does: string;
  protects: string;
  money: string;
  hood: string[];
}

const CHAPTERS: Chapter[] = [
  {
    step: 0,
    id: "chapter-0",
    title: "Data & Safety Foundation",
    shortLabel: "Data",
    does:
      "Pulls daily NSE prices for a 61-stock eligible universe (66 cached files) and cleans them using only information that existed at the time. Illiquid stocks are screened out before anything else runs.",
    protects:
      "Results can not quietly peek at the future, and every stock you see is one you could actually buy and sell without a wide spread.",
    money: "No look-ahead gains that vanish when you invest real money.",
    hood: [
      "Source: yfinance NSE end-of-day data, 66 cached parquet files",
      "Cleaning: .ffill() only, zero .bfill() look-ahead",
      "Fallback: stale-cache-first (_load_real_stale_cache)",
      "Screen: ADTV >= 10 Cr, spread <= 0.15%",
    ],
  },
  {
    step: 1,
    id: "chapter-1",
    title: "Market Weather",
    shortLabel: "Weather",
    does:
      "Before any stock is scored, the engine labels the market as Bull, Bear or Sideways. The label only uses data up to today, and it estimates how long each phase usually lasts.",
    protects:
      "Stocks are judged against the current market mood, so a falling market does not get mistaken for a bad stock, or the reverse.",
    money: "A Bear phase typically lasts about 33 days, so you know how long a rough patch has tended to last.",
    hood: [
      "3-state Gaussian Mixture Model with causal EMA smoothing",
      "Laplace-smoothed Markov transitions for regime persistence",
    ],
  },
  {
    step: 2,
    id: "chapter-2",
    title: "Return Ranges",
    shortLabel: "Ranges",
    does:
      "Sixteen price and market signals feed a drift model. Instead of one target price, you get a low, likely and high path that is calibrated against real past outcomes.",
    protects:
      "A range shows how unsure the engine really is. Out of sample, the real price landed inside the range 79% to 81% of the time across 1M, 3M and 6M.",
    money: "You see the plausible spread of outcomes before you commit money.",
    hood: [
      "16 technical and CAPM signals, Ito-adjusted drift model",
      "Split-Conformal calibration producing Q10, Q50 and Q90 price cones",
    ],
  },
  {
    step: 3,
    id: "chapter-3",
    title: "Smart Diversification",
    shortLabel: "Mix",
    does:
      "Groups stocks that move together, then spreads your money across the groups. No single stock can take more than 22% of the portfolio, and the result is turned into whole shares you can buy.",
    protects:
      "If one holding falls hard, the rest of the portfolio is built to absorb it. Idle cash earns a liquid-fund return instead of sitting still.",
    money: "Only 0.61% cash drag on a ₹1L portfolio.",
    hood: [
      "LedoitWolf covariance shrinkage",
      "Hierarchical Risk Parity clustering",
      "Integer MILP solver for whole shares; idle cash swept into LIQUIDBEES",
    ],
  },
  {
    step: 4,
    id: "chapter-4",
    title: "Costs & Guardrails",
    shortLabel: "Costs",
    does:
      "Every trade pays the real NSE delivery costs, and orders fill at the next day's price rather than the one you could not have known. A 3-tier AI shield fact-checks what the assistant tells you.",
    protects:
      "Returns you see are after costs, not before. The shield also blocks prompt-injection attempts so the assistant stays on your side.",
    money: "16.4 bps (0.164%) on a ₹9L trade, 15.0 bps (0.15%) by default, including STT and GST.",
    hood: [
      "NSE delivery friction incl. STT + GST",
      "T+1 backtester: next-bar execution only",
      "3-tier AI shield on gemini-2.5-flash",
    ],
  },
];

const REGIMES: { key: Regime; label: string; blurb: string }[] = [
  { key: "bull", label: "Bull", blurb: "typical Bull phase" },
  { key: "sideways", label: "Sideways", blurb: "typical Sideways phase" },
  { key: "bear", label: "Bear", blurb: "typical Bear phase" },
];

const RECEIPT_LINES = [
  { step: 0, name: "Data & Safety Foundation", figure: "61 stocks", detail: "₹10 Cr minimum daily traded value, 0.15% maximum spread" },
  { step: 1, name: "Market Weather", figure: "3 regimes", detail: "Bull 52.9d, Bear 32.8d, Sideways 73.2d" },
  { step: 2, name: "Return Ranges", figure: "79% to 81%", detail: "16 signals, checked at 1M, 3M and 6M" },
  { step: 3, name: "Smart Diversification", figure: "22% cap", detail: "Diversification ratio 1.764, 0.61% cash drag at ₹1L" },
  { step: 4, name: "Costs & Guardrails", figure: "16.4 bps", detail: "15.0 bps default, 3-tier AI shield" },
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

/* ------------------------------------------------------------------ tone helpers */

interface ToneClasses {
  band: string;
  text: string;
  body: string;
  muted: string;
  accent: string;
  rule: string;
  focus: string;
  chip: string;
  chipOn: string;
  pill: string;
}

const TONES: Record<IllustrationTone, ToneClasses> = {
  light: {
    band: "bg-paper dark:bg-paper-3",
    text: "text-ink",
    body: "text-ink-2",
    muted: "text-ink-muted",
    accent: "text-accent",
    rule: "border-rule-strong",
    focus: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
    chip: "border-rule-strong text-ink hover:bg-paper-2 dark:hover:bg-paper-2",
    chipOn: "border-transparent text-paper dark:text-accent-ink",
    pill: "bg-ink dark:bg-accent",
  },
  dark: {
    band: "bg-graphite",
    text: "text-graphite-ink",
    body: "text-graphite-ink/80",
    muted: "text-graphite-muted",
    accent: "text-accent-secondary",
    rule: "border-graphite-muted/40",
    focus: "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-secondary",
    chip: "border-graphite-muted/50 text-graphite-ink hover:bg-graphite-2",
    chipOn: "border-transparent text-graphite",
    pill: "bg-graphite-ink",
  },
};

const INNER = "mx-auto w-full max-w-6xl px-5 sm:px-8 lg:pl-10 lg:pr-24";
const BIG_NUM = "font-mono font-tabular font-semibold tracking-tight leading-none";

/* ------------------------------------------------------------------ small pieces */

const GhostNumeral: React.FC<{ step: number; tone: IllustrationTone; reduce: boolean; sectionRef: React.RefObject<HTMLElement> }> = ({
  step,
  tone,
  reduce,
  sectionRef,
}) => {
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start end", "end start"], layoutEffect: false });
  const y = useTransform(scrollYProgress, [0, 1], ["-6%", "10%"]);
  return (
    <motion.span
      aria-hidden="true"
      style={reduce ? undefined : { y }}
      className={`pointer-events-none absolute -top-4 right-2 sm:right-8 lg:right-16 select-none ${BIG_NUM} text-[clamp(9rem,30vw,22rem)] opacity-[0.07] ${
        tone === "dark" ? "text-graphite-ink" : "text-ink"
      }`}
    >
      {step}
    </motion.span>
  );
};

const Chapter: React.FC<{
  chapter: Chapter;
  tone: IllustrationTone;
  reduce: boolean;
  ghost?: boolean;
  children: (t: ToneClasses) => React.ReactNode;
}> = ({ chapter, tone, reduce, ghost = true, children }) => {
  const ref = useRef<HTMLElement>(null);
  const t = TONES[tone];
  return (
    <section
      ref={ref}
      id={chapter.id}
      aria-labelledby={`${chapter.id}-title`}
      className={`relative overflow-hidden scroll-mt-[104px] lg:scroll-mt-[53px] ${t.band} ${t.text}`}
    >
      {ghost && <GhostNumeral step={chapter.step} tone={tone} reduce={reduce} sectionRef={ref} />}
      <div className={`${INNER} relative py-16 sm:py-24`}>{children(t)}</div>
    </section>
  );
};

const ChapterHead: React.FC<{ chapter: Chapter; t: ToneClasses; center?: boolean }> = ({
  chapter,
  t,
  center,
}) => (
  <div className={center ? "text-center" : ""}>
    <p className={`text-base font-medium ${t.accent}`}>Stage {chapter.step}</p>
    <h2
      id={`${chapter.id}-title`}
      className="mt-2 font-display font-semibold tracking-tight text-balance break-words min-w-0 text-[clamp(2.1rem,6vw,4.25rem)] leading-[1.02]"
    >
      {chapter.title}
    </h2>
  </div>
);

const Engineers: React.FC<{ lines: string[]; t: ToneClasses }> = ({ lines, t }) => {
  const reduce = useReducedMotion() ?? false;
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const id = useId().replace(/:/g, "");
  const toggle = () => {
    if (!open) setShown(true);
    setOpen((v) => !v);
  };
  return (
    <div className={`mt-10 border-t ${t.rule} pt-2`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className={`-ml-2 inline-flex min-h-[44px] items-center gap-2 rounded-input px-2 text-sm font-medium ${t.muted} ${t.focus}`}
      >
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-[150ms] motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
        For the engineers
      </button>
      <motion.div
        id={id}
        hidden={!shown}
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={reduce ? { duration: 0 } : { duration: DUR.short, ease: EASE }}
        onAnimationComplete={() => {
          if (!open) setShown(false);
        }}
        className="overflow-hidden"
      >
        <ul className="m-0 mt-1 list-none space-y-1.5 p-0">
          {lines.map((h) => (
            <li key={h} className={`font-mono text-xs leading-relaxed ${t.body} [overflow-wrap:anywhere]`}>
              {h}
            </li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
};

const Prose: React.FC<{ chapter: Chapter; t: ToneClasses; layout?: "split" | "three" }> = ({
  chapter,
  t,
  layout = "split",
}) => (
  <div className={`mt-12 grid gap-8 ${layout === "three" ? "lg:grid-cols-3" : "lg:grid-cols-12"}`}>
    <div className={layout === "three" ? "" : "lg:col-span-7"}>
      <p className={`${t.accent} text-sm font-medium`}>For your money</p>
      <p className="mt-2 font-display text-2xl font-semibold leading-snug tracking-tight text-balance sm:text-3xl">
        {chapter.money}
      </p>
    </div>
    <div className={layout === "three" ? "contents" : "grid gap-5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1"}>
      <p className={`text-base leading-relaxed ${t.body}`}>{chapter.does}</p>
      <p className={`text-base leading-relaxed ${t.body}`}>{chapter.protects}</p>
    </div>
  </div>
);

const NUM_RE = /\d+(?:\.\d+)?/g;
const numsOf = (x: string) => (x.match(NUM_RE) ?? []).map(Number);

/** A figure that rolls into place once when it enters view. The final text is always what the DOM holds at rest. */
const CountText: React.FC<{ text: string; className?: string }> = ({ text, className = "" }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion() ?? false;
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const prev = useRef<number[] | null>(null);

  useLayoutEffect(() => {
    if (ref.current) ref.current.textContent = text;
  }, [text]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const to = numsOf(text);
    if (reduce || !inView) {
      el.textContent = text;
      if (inView) prev.current = to;
      return;
    }
    const from = prev.current ?? to.map(() => 0);
    const first = prev.current === null;
    const ctrl = animate(0, 1, {
      duration: first ? DUR.long : DUR.short,
      ease: EASE,
      onUpdate: (p) => {
        let i = 0;
        el.textContent = text.replace(NUM_RE, (m) => {
          const d = (m.split(".")[1] ?? "").length;
          const val = from[i] + (to[i] - from[i]) * p;
          i += 1;
          return val.toFixed(d);
        });
      },
      onComplete: () => {
        el.textContent = text;
      },
    });
    prev.current = to;
    return () => {
      ctrl.stop();
      el.textContent = text;
    };
  }, [text, inView, reduce]);

  return (
    <span
      ref={ref}
      className={`inline-block font-tabular ${className}`}
      style={{ minWidth: `${text.length}ch` }}
    />
  );
};

const Stat: React.FC<{ value: string; label: string; t: ToneClasses; size?: string; className?: string; count?: boolean }> = ({
  value,
  label,
  t,
  size = "text-[clamp(2.25rem,7vw,4.5rem)]",
  className = "",
  count = false,
}) => (
  <div className={`min-w-0 ${className}`}>
    <p className={`${BIG_NUM} ${size} break-words`}>{count ? <CountText text={value} /> : value}</p>
    <p className={`mt-2 text-sm leading-snug ${t.body}`}>{label}</p>
  </div>
);

const Segmented: React.FC<{
  label: string;
  t: ToneClasses;
  options: { key: string; node: React.ReactNode; pressed: boolean; onClick: () => void }[];
  className?: string;
}> = ({ label, t, options, className = "" }) => {
  const reduce = useReducedMotion() ?? false;
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap gap-2 ${className}`}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={o.pressed}
          onClick={o.onClick}
          className={`relative min-h-[44px] rounded-full border px-4 text-sm font-medium transition-[transform,color,background-color] duration-[150ms] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 ${t.focus} ${
            o.pressed ? t.chipOn : t.chip
          }`}
        >
          {o.pressed && (
            <motion.span
              layoutId={`pill-${label}`}
              transition={reduce ? { duration: 0 } : SPRING}
              className={`absolute inset-0 rounded-full ${t.pill}`}
            />
          )}
          <span className="relative">{o.node}</span>
        </button>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ page */

export const ArchitecturePage: React.FC = () => {
  const navigate = useNavigate();
  const reduce = useReducedMotion() ?? false;
  const storyRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(-1);
  const [regime, setRegime] = useState<Regime>("bull");
  const [showRange, setShowRange] = useState(true);

  const { scrollYProgress } = useScroll({ target: storyRef, offset: ["start start", "end end"], layoutEffect: false });
  const smooth = useSpring(scrollYProgress, { stiffness: 220, damping: 32, mass: 0.4 });

  /* which chapter crosses the middle of the viewport */
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const ids = ["story-open", ...CHAPTERS.map((c) => c.id), "receipt"];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const i = ids.indexOf((e.target as HTMLElement).id);
          setActive(i <= 0 ? -1 : i - 1 >= CHAPTERS.length ? CHAPTERS.length : i - 1);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const jump = (i: number) => {
    setActive(i);
    document.getElementById(CHAPTERS[i].id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const current = active >= 0 && active < CHAPTERS.length ? active : -1;
  const light = TONES.light;
  const dark = TONES.dark;
  const focusLight = light.focus;
  const pillTransition = reduce ? { duration: 0 } : SPRING;

  return (
    <div className="bg-paper text-ink">
      <div ref={storyRef} className="relative">
        {/* Desktop chapter rail */}
        <div className="pointer-events-none sticky top-[45vh] z-30 hidden h-0 lg:block">
          <nav
            aria-label="Story chapters"
            className="pointer-events-auto absolute right-4 top-0 flex -translate-y-1/2 flex-col items-center rounded-full border border-rule-strong bg-paper p-1 dark:bg-paper-2"
          >
            <span aria-hidden="true" className="absolute bottom-6 top-6 w-px bg-rule-strong" />
            {CHAPTERS.map((c, i) => {
              const on = i === current;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-current={on ? "location" : undefined}
                  aria-label={`Stage ${c.step}: ${c.title}`}
                  title={c.title}
                  onClick={() => jump(i)}
                  className={`group relative flex h-11 w-11 items-center justify-center rounded-full font-mono text-sm font-semibold transition-colors duration-[120ms] motion-reduce:transition-none ${focusLight} ${
                    on ? "text-paper dark:text-accent-ink" : "bg-paper text-ink-2 hover:bg-paper-3 dark:bg-paper-2 dark:hover:bg-paper-3"
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId="rail-pill"
                      transition={pillTransition}
                      className="absolute inset-0 rounded-full bg-ink dark:bg-accent"
                    />
                  )}
                  <span className="relative">{c.step}</span>
                  <span
                    className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-input bg-ink px-2.5 py-1 font-body text-xs font-medium text-paper opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-accent dark:text-accent-ink"
                  >
                    {c.title}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Mobile top progress and chapter jump */}
        <nav
          aria-label="Story chapters, compact"
          className="sticky top-[53px] z-30 border-b border-rule bg-paper lg:hidden dark:bg-paper-2"
        >
          <div className="h-[3px] w-full bg-paper-3">
            {reduce ? (
              <div className="h-full origin-left bg-accent" style={{ width: `${((current + 1) / CHAPTERS.length) * 100}%` }} />
            ) : (
              <motion.div className="h-full origin-left bg-accent" style={{ scaleX: smooth }} />
            )}
          </div>
          <div className="mx-auto flex max-w-xl px-2">
            {CHAPTERS.map((c, i) => {
              const on = i === current;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-current={on ? "location" : undefined}
                  aria-label={`Stage ${c.step}: ${c.title}`}
                  onClick={() => jump(i)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-input px-1 text-sm ${focusLight} ${
                    on ? "flex-[3] font-medium text-ink" : "flex-1 text-ink-muted"
                  }`}
                >
                  <span
                    className={`relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                      on ? "text-paper dark:text-accent-ink" : "bg-paper-3"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="bar-pill"
                        transition={pillTransition}
                        className="absolute inset-0 rounded-full bg-ink dark:bg-accent"
                      />
                    )}
                    <span className="relative">{c.step}</span>
                  </span>
                  {on && <span className="truncate">{c.shortLabel}</span>}
                </button>
              );
            })}
          </div>
        </nav>

        {/* ---------------------------------------------------------- opening */}
        <section
          id="story-open"
          aria-labelledby="story-title"
          className={`relative flex items-center overflow-hidden md:min-h-[calc(100svh-56px)] ${dark.band} ${dark.text}`}
        >
          <div className={`${INNER} py-10 sm:py-20`}>
            <h1
              id="story-title"
              className="min-w-0 max-w-5xl break-words font-display font-semibold leading-[0.96] tracking-[-0.035em] text-balance text-[clamp(2.6rem,8.4vw,6.75rem)]"
            >
              {[
                <>How QuantNiti turns</>,
                <>
                  <span className="text-graphite-muted">market noise</span> into
                </>,
                <span className="text-accent-secondary">calibrated decisions</span>,
              ].map((line, i) => (
                <span key={i} className="block overflow-hidden pb-[0.1em] -mb-[0.1em]">
                  <motion.span
                    className="block"
                    initial={reduce ? false : { y: "105%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: DUR.enter, delay: i * 0.07, ease: EASE }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h1>
            <div className="mt-6 grid items-end gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-12">
              <p className="max-w-xl text-lg leading-relaxed text-graphite-ink/80 lg:col-span-6">
                Every recommendation passes through a safe data foundation and four checks before it reaches your
                money. Scroll to follow one from raw prices to your portfolio, then read the receipt.
              </p>
              <div className="lg:col-span-6">
                <StoryHeroIllustration tone="dark" />
              </div>
            </div>
            <button
              type="button"
              onClick={() => jump(0)}
              className={`mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-input bg-accent-secondary px-5 text-base font-medium text-graphite transition-transform duration-[150ms] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:mt-8 ${dark.focus}`}
            >
              Follow one recommendation
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* ---------------------------------------------------------- stage 0 */}
        <Chapter chapter={CHAPTERS[0]} tone="light" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[0]} t={t} />
              <div className="mt-10 grid items-center gap-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <Stat count value="61" label="stocks in the eligible universe" t={t} size="text-[clamp(7rem,26vw,13rem)]" />
                </div>
                <div className="lg:col-span-7">
                  <FoundationStoryIllustration tone="light" className="mx-auto max-w-[640px]" />
                </div>
              </div>
              <dl className={`mt-12 grid grid-cols-1 border-y ${t.rule} sm:grid-cols-2 sm:divide-x ${"sm:divide-rule-strong"}`}>
                {[
                  { v: "₹10 Cr", l: "minimum average daily traded value" },
                  { v: "0.15%", l: "maximum bid-ask spread" },
                ].map((f, i) => (
                  <div key={f.l} className={`flex items-baseline gap-4 py-5 sm:block sm:py-6 ${i === 1 ? "border-t sm:border-t-0 sm:pl-8 " + t.rule : ""}`}>
                    <dd className={`${BIG_NUM} m-0 text-4xl sm:text-5xl`}>{f.v}</dd>
                    <dt className={`text-sm ${t.body} sm:mt-2`}>{f.l}</dt>
                  </div>
                ))}
              </dl>
              <Prose chapter={CHAPTERS[0]} t={t} />
              <Engineers lines={CHAPTERS[0].hood} t={t} />
            </>
          )}
        </Chapter>

        {/* ---------------------------------------------------------- stage 1 */}
        <Chapter chapter={CHAPTERS[1]} tone="dark" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[1]} t={t} center />
              <div className="mx-auto mt-10 max-w-2xl">
                <WeatherStoryIllustration tone="dark" active={regime} />
              </div>
              <div className="mx-auto mt-10 max-w-3xl text-center">
                <p className={`text-sm ${t.muted}`}>Pick a phase to see how long it typically lasts</p>
                <Segmented
                  label="Market regime"
                  t={t}
                  className="mt-3 justify-center"
                  options={REGIMES.map((r) => ({
                    key: r.key,
                    pressed: regime === r.key,
                    onClick: () => setRegime(r.key),
                    node: (
                      <span className="inline-flex items-baseline gap-2">
                        {r.label}
                        <span className="font-mono font-tabular text-xs opacity-80">{REGIME_DAYS[r.key].toFixed(1)}d</span>
                      </span>
                    ),
                  }))}
                />
                <p aria-live="polite" className={`${BIG_NUM} mt-6 text-[clamp(5rem,20vw,11rem)]`}>
                  <CountText text={`${REGIME_DAYS[regime].toFixed(1)}d`} />
                </p>
                <p className={`mt-2 text-base ${t.body}`}>{REGIMES.find((r) => r.key === regime)?.blurb}</p>
              </div>
              <Prose chapter={CHAPTERS[1]} t={t} />
              <Engineers lines={CHAPTERS[1].hood} t={t} />
            </>
          )}
        </Chapter>

        {/* ---------------------------------------------------------- stage 2 */}
        <Chapter chapter={CHAPTERS[2]} tone="light" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[2]} t={t} />
              <div className="mt-10 grid items-center gap-10 lg:grid-cols-12">
                <div className="order-2 pr-12 sm:pr-0 lg:order-1 lg:col-span-7">
                  <RangeStoryIllustration tone="light" showRange={showRange} className="mx-auto max-w-[640px]" />
                  <Segmented
                    label="Forecast view"
                    t={t}
                    className="mt-4 justify-center"
                    options={[
                      { key: "one", pressed: !showRange, onClick: () => setShowRange(false), node: "One guess" },
                      { key: "range", pressed: showRange, onClick: () => setShowRange(true), node: "A range" },
                    ]}
                  />
                </div>
                <div className="order-1 space-y-8 lg:order-2 lg:col-span-5">
                  <Stat count value="79% to 81%" label="real-price coverage out of sample" t={t} size="text-[clamp(2.5rem,10.5vw,5rem)] lg:text-[clamp(2.25rem,3.7vw,4rem)]" />
                  <div className={`grid grid-cols-2 gap-6 border-t lg:grid-cols-1 xl:grid-cols-2 ${t.rule} pt-6`}>
                    <Stat value="16" label="signals feed the model" t={t} size="text-5xl" />
                    <Stat value="1M, 3M, 6M" label="horizons checked" t={t} size="text-2xl sm:text-3xl" />
                  </div>
                </div>
              </div>
              <Prose chapter={CHAPTERS[2]} t={t} />
              <Engineers lines={CHAPTERS[2].hood} t={t} />
            </>
          )}
        </Chapter>

        {/* ---------------------------------------------------------- stage 3 */}
        <Chapter chapter={CHAPTERS[3]} tone="dark" reduce={reduce} ghost={false}>
          {(t) => (
            <>
              <div className="grid items-end gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <ChapterHead chapter={CHAPTERS[3]} t={t} />
                </div>
                <div className="lg:col-span-5">
                  <Stat count value="22%" label="cap on any single stock" t={t} size="text-[clamp(6rem,22vw,11rem)]" />
                </div>
              </div>
              <div className="mt-10">
                <DiversificationStoryIllustration tone="dark" className="mx-auto max-w-[720px]" />
              </div>
              <dl className={`mt-10 grid grid-cols-2 border-y ${t.rule} divide-x divide-graphite-muted/40`}>
                {[
                  { v: "1.764", l: "diversification ratio" },
                  { v: "0.61%", l: "cash drag at ₹1L" },
                ].map((f, i) => (
                  <div key={f.l} className={`py-6 ${i === 1 ? "pl-5 sm:pl-8" : "pr-5"}`}>
                    <dd className={`${BIG_NUM} m-0 text-[clamp(2.25rem,8vw,4.5rem)]`}>{f.v}</dd>
                    <dt className={`mt-2 text-sm ${t.body}`}>{f.l}</dt>
                  </div>
                ))}
              </dl>
              <Prose chapter={CHAPTERS[3]} t={t} layout="three" />
              <Engineers lines={CHAPTERS[3].hood} t={t} />
            </>
          )}
        </Chapter>

        {/* ---------------------------------------------------------- stage 4 */}
        <Chapter chapter={CHAPTERS[4]} tone="light" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[4]} t={t} />
              <div className="mt-10">
                <GuardrailsStoryIllustration tone="light" className="mx-auto max-w-[760px]" />
              </div>
              <dl className={`mt-10 grid grid-cols-1 border-y ${t.rule} lg:grid-cols-3 lg:divide-x lg:divide-rule-strong`}>
                {[
                  { v: "16.4 bps", l: "delivery cost on ₹9L (0.164%)" },
                  { v: "15.0 bps", l: "default cost (0.15%)" },
                  { v: "3 tiers", l: "AI shield checks" },
                ].map((f, i) => (
                  <div
                    key={f.l}
                    className={`flex items-baseline justify-between gap-4 py-5 lg:block lg:py-8 ${
                      i > 0 ? `border-t lg:border-t-0 lg:pl-6 ${t.rule}` : "lg:pr-6"
                    }`}
                  >
                    <dd className={`${BIG_NUM} m-0 text-[clamp(1.75rem,7vw,2.75rem)] lg:text-[clamp(1.75rem,3.4vw,3.5rem)] break-words`}>
                      {i === 0 ? <CountText text={f.v} /> : f.v}
                    </dd>
                    <dt className={`text-right text-sm ${t.body} lg:mt-2 lg:text-left`}>{f.l}</dt>
                  </div>
                ))}
              </dl>
              <Prose chapter={CHAPTERS[4]} t={t} />
              <Engineers lines={CHAPTERS[4].hood} t={t} />
            </>
          )}
        </Chapter>

        {/* ---------------------------------------------------------- receipt */}
        <section
          id="receipt"
          aria-labelledby="receipt-title"
          className={`relative overflow-hidden ${dark.band} ${dark.text}`}
        >
          <div className={`${INNER} py-16 sm:py-24`}>
            <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:sticky lg:top-24 lg:col-span-5">
              <p className={`text-base font-medium ${dark.accent}`}>The end of the story</p>
              <h2
                id="receipt-title"
                className="mt-2 font-display text-[clamp(2.1rem,6vw,3.75rem)] font-semibold leading-[1.02] tracking-tight text-balance"
              >
                Your receipt
              </h2>
              <p className={`mt-3 text-base ${dark.body}`}>
                One recommendation, every check it passed, itemised.
              </p>
            </div>

            <div className="mx-auto w-full max-w-xl lg:col-span-7">
              <div className="relative text-ink [--ticket:var(--color-paper)] dark:[--ticket:var(--color-paper-3)]">
                <div
                  aria-hidden="true"
                  className="h-3"
                  style={{ background: "radial-gradient(circle at 8px 0, transparent 5px, var(--ticket) 5.5px) 0 0 / 16px 100% repeat-x" }}
                />
                <div className="bg-[var(--ticket)] px-5 pb-6 pt-4 font-mono sm:px-8">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold">QuantNiti</span>
                    <span className="text-ink-muted">Recommendation check</span>
                  </div>
                  <div className="my-4 border-t-2 border-dashed border-rule-strong" />
                  <motion.ol
                    className="m-0 list-none space-y-5 p-0"
                    initial={reduce ? false : "off"}
                    whileInView="on"
                    viewport={{ once: true, amount: 0.25 }}
                    variants={{ off: {}, on: { transition: { staggerChildren: STAGGER + 0.02, delayChildren: 0.1 } } }}
                  >
                    {RECEIPT_LINES.map((l) => (
                      <motion.li
                        key={l.step}
                        variants={{
                          off: { opacity: 0, y: 8 },
                          on: { opacity: 1, y: 0, transition: { duration: DUR.short, ease: EASE } },
                        }}
                        className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-3 text-sm"
                      >
                        <span className="font-semibold text-ink-muted">{l.step}</span>
                        <span className="min-w-0 font-semibold">{l.name}</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          {l.figure}
                          <svg viewBox="0 0 24 24" className="h-4 w-4 text-profit" role="img" aria-label="Passed" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                            <motion.path
                              d="M5 12.5l4.5 4.5L19 7"
                              variants={{
                                off: { pathLength: 0 },
                                on: { pathLength: 1, transition: { duration: DUR.short, delay: 0.15, ease: EASE } },
                              }}
                            />
                          </svg>
                        </span>
                        <span />
                        <span className="col-span-2 mt-1 text-xs leading-relaxed text-ink-2">{l.detail}</span>
                      </motion.li>
                    ))}
                  </motion.ol>
                  <div className="my-5 border-t-2 border-dashed border-rule-strong" />
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold">Checks passed</span>
                    <motion.span
                      className="text-2xl font-semibold"
                      initial={reduce ? false : { opacity: 0, y: 6 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.25 }}
                      transition={{ duration: DUR.short, delay: 0.1 + 5 * (STAGGER + 0.02) + 0.2, ease: EASE }}
                    >
                      5 of 5
                    </motion.span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-ink-2">
                    All figures are after costs: 16.4 bps (0.164%) on a ₹9L trade, including STT and GST.
                  </p>
                  <div className="my-5 border-t-2 border-dashed border-rule-strong" />
                  <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
                    <span>No future data was used.</span>
                    <span aria-hidden="true" className="tracking-[0.35em]">||| || ||||| ||</span>
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className="h-3"
                  style={{ background: "radial-gradient(circle at 8px 100%, transparent 5px, var(--ticket) 5.5px) 0 0 / 16px 100% repeat-x" }}
                />
              </div>
            </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- evidence */}
        <section aria-labelledby="evidence-title" className={`${light.band} ${light.text}`}>
          <div className={`${INNER} space-y-20 py-16 sm:space-y-24 sm:py-24`}>
            <div>
              <p className={`text-base font-medium ${light.accent}`}>Behind the receipt</p>
              <h2
                id="evidence-title"
                className="mt-2 font-display text-[clamp(2.1rem,6vw,4.25rem)] font-semibold leading-[1.02] tracking-tight"
              >
                The evidence
              </h2>
            </div>

            {/* scorecard */}
            <div className="space-y-8">
              <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
                <div className="lg:col-span-7">
                  <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                    Hit rate and 80% range coverage
                  </h3>
                  <p className={`mt-2 text-base ${light.body}`}>
                    Calibrated across <span className="font-mono font-tabular text-ink">820</span> out-of-sample
                    observations. Hit rate is how often the direction call was right; coverage is how often the real
                    price stayed inside the 80% range.
                  </p>
                </div>
                <p className="flex items-start gap-2 text-sm text-profit lg:col-span-5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>No future data is ever leaked into any historical prediction.</span>
                </p>
              </div>
              <div className={`grid border-t-2 border-ink md:grid-cols-3 md:divide-x md:divide-rule-strong`}>
                {HORIZON_SCORECARD.map((row, i) => (
                  <div key={row.horizon} className={`space-y-5 py-6 md:py-8 ${i > 0 ? "border-t border-rule-strong md:border-t-0 md:pl-6" : "md:pr-6"} ${i === 1 ? "md:px-6" : ""}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono font-tabular text-base font-semibold">{row.horizon}</span>
                      <span className="text-xs text-ink-muted">820 checks</span>
                    </div>
                    <div>
                      <p className={`${BIG_NUM} text-4xl sm:text-5xl`}>{row.hitRate.toFixed(2)}%</p>
                      <p className="mt-1 text-sm text-ink-2">Directional hit rate</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-3 dark:bg-paper">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${row.hitRate}%` }} />
                      </div>
                    </div>
                    <div>
                      <p className={`${BIG_NUM} text-4xl text-profit sm:text-5xl`}>{row.coverage.toFixed(2)}%</p>
                      <p className="mt-1 text-sm text-ink-2">80% range coverage</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-3 dark:bg-paper">
                        <div className="h-full rounded-full bg-profit" style={{ width: `${row.coverage}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-16 xl:grid-cols-2 xl:gap-12">
              {/* crisis */}
              <div className="space-y-6">
                <div className="border-t-2 border-ink pt-4">
                  <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Crisis replay</h3>
                  <p className={`mt-2 text-base ${light.body}`}>
                    How the market-weather stage labelled major NSE market cycles after the fact.
                  </p>
                </div>
                <div className="space-y-6">
                  {CRISIS_REPLAYS.map((crisis) => (
                    <div key={crisis.period} className="space-y-2">
                      <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                        <span className="text-base font-semibold">{crisis.period}</span>
                        <span className="break-words font-mono font-tabular text-xs text-ink-2">
                          {crisis.segments.map((s) => `${s.pct.toFixed(1)}% ${s.label}`).join(" / ")}
                        </span>
                      </div>
                      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-paper-3 dark:bg-paper">
                        {crisis.segments.map((seg) => (
                          <div
                            key={seg.label}
                            style={{ width: `${seg.pct}%` }}
                            className={seg.tone === "profit" ? "h-full bg-profit" : seg.tone === "loss" ? "h-full bg-loss" : "h-full bg-warning"}
                            title={`${seg.label}: ${seg.pct}%`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ablation */}
              <div className="space-y-6">
                <div className="border-t-2 border-ink pt-4">
                  <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">LightGBM ablation</h3>
                  <p className={`mt-2 text-base ${light.body}`}>
                    Rank IC (how well a ranking matches later returns) across{" "}
                    <span className="font-mono font-tabular text-ink">61</span> NSE stocks and{" "}
                    <span className="font-mono font-tabular text-ink">1,235</span> dates. Higher is better.
                  </p>
                </div>
                <div className="space-y-6">
                  {HORIZON_SCORECARD.map((row) => (
                    <div key={row.horizon} className="space-y-2">
                      <div className="flex flex-wrap justify-between gap-x-3 font-mono font-tabular text-xs">
                        <span className="font-semibold">{row.horizon}</span>
                        <span className="text-loss">LightGBM {row.lgbmRankIc.toFixed(4)}</span>
                        <span className="text-profit">Stat ML +{row.statRankIc.toFixed(4)}</span>
                      </div>
                      <div className="grid h-3 grid-cols-2 gap-0.5">
                        <div className="flex justify-end overflow-hidden rounded-l-full bg-paper-3 dark:bg-paper">
                          <div className="h-full rounded-l-full bg-loss" style={{ width: `${Math.min(100, Math.abs(row.lgbmRankIc) * 900)}%` }} />
                        </div>
                        <div className="flex justify-start overflow-hidden rounded-r-full bg-paper-3 dark:bg-paper">
                          <div className="h-full rounded-r-full bg-profit" style={{ width: `${Math.min(100, row.statRankIc * 900)}%` }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* tech stack + calls to action */}
            <div className="space-y-10">
              <div className="border-t-2 border-ink pt-4">
                <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Built with</h3>
                <ul className="m-0 mt-4 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
                  {TECH_STACK.map((tech) => (
                    <li key={tech} className="inline-flex items-center gap-1.5 text-base text-ink-2">
                      <Check className="h-4 w-4 text-accent" strokeWidth={3} aria-hidden="true" />
                      {tech}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={`flex flex-col gap-6 rounded-card bg-graphite p-6 text-graphite-ink sm:p-10 lg:flex-row lg:items-center lg:justify-between`}>
                <p className="max-w-md font-display text-2xl font-semibold leading-tight tracking-tight text-balance sm:text-3xl">
                  Now see it work on your own money.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => navigate("/grow")}
                    className={`min-h-[48px] rounded-input border border-graphite-muted/60 px-5 text-base font-medium text-graphite-ink transition-[transform,background-color] duration-[150ms] hover:bg-graphite-2 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${dark.focus}`}
                  >
                    Build Portfolio
                  </button>
                  <PrimaryButton onClick={() => navigate("/")} className="min-h-[48px] shrink-0">
                    <span className="inline-flex items-center gap-1.5">
                      Explore Live Signals
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </PrimaryButton>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ArchitecturePage;
