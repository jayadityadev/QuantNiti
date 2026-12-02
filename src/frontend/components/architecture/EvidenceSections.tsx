/* Evidence for the architecture story: cobalt, ink and hairlines only. Regimes differ by fill and pattern plus a text label, never by hue alone. */
import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { DUR, EASE } from "./storyMotion";
import { TECH_STACK } from "./storyData";
import { INNER, SECTION_PY, SectionHead, TONES } from "./storyUi";

const BIG_NUM = "font-mono font-tabular font-semibold tracking-tight leading-none";

const HORIZON_SCORECARD = [
  { horizon: "1M (21d)", hitRate: 54.88, coverage: 79.39, statRankIc: 0.0421, lgbmRankIc: -0.0129 },
  { horizon: "3M (63d)", hitRate: 59.02, coverage: 81.34, statRankIc: 0.0599, lgbmRankIc: -0.0439 },
  { horizon: "6M (126d)", hitRate: 63.9, coverage: 79.27, statRankIc: 0.0983, lgbmRankIc: -0.0957 },
];

type RegimeLabel = "Bull" | "Sideways" | "Bear";
const CRISIS_REPLAYS: { period: string; reading: string; segments: { label: RegimeLabel; pct: number }[] }[] = [
  {
    period: "2020 COVID",
    reading: "Mostly Bear, with the rest labelled Sideways.",
    segments: [
      { label: "Bear", pct: 70.6 },
      { label: "Sideways", pct: 29.4 },
    ],
  },
  {
    period: "2022 Rate-Hike",
    reading: "Labelled Bear throughout.",
    segments: [{ label: "Bear", pct: 100.0 }],
  },
  {
    period: "2023-24 Rally",
    reading: "Bull and Sideways in about equal measure, with a brief Bear stretch.",
    segments: [
      { label: "Bull", pct: 46.3 },
      { label: "Sideways", pct: 48.0 },
      { label: "Bear", pct: 5.7 },
    ],
  },
];

const inView = (reduce: boolean) => ({
  initial: reduce ? (false as const) : ("off" as const),
  whileInView: "on" as const,
  viewport: { once: true, amount: 0.4 },
});
const grow = (delay = 0) => ({
  off: { scaleX: 0 },
  on: { scaleX: 1, transition: { duration: DUR.long, delay, ease: EASE } },
});
const fade = (delay = 0) => ({
  off: { opacity: 0 },
  on: { opacity: 1, transition: { duration: DUR.short, delay, ease: EASE } },
});

const Intro: React.FC<{ kicker?: string; title: string; children: React.ReactNode }> = ({ kicker, title, children }) => (
  <div className="max-w-md">
    {kicker && <p className="text-base font-medium text-accent">{kicker}</p>}
    <h3 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h3>
    <div className="mt-4 text-base leading-relaxed text-ink-2">{children}</div>
  </div>
);

const BLOCK = "grid gap-14 border-t border-rule-strong pt-12 sm:pt-16 lg:grid-cols-12 lg:gap-16";

export const Scorecard: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className={BLOCK}>
      <div className="lg:col-span-5">
        <Intro kicker="Did the ranges hold?" title="Hit rate and 80% range coverage">
          <p className="m-0">
            Calibrated across <span className="font-mono font-tabular text-ink">820</span> out-of-sample observations.
            Hit rate is how often the direction call was right; coverage is how often the real price stayed inside the
            80% range.
          </p>
          <p className="mt-6 flex items-start gap-2 text-sm">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>No future data is ever leaked into any historical prediction.</span>
          </p>
        </Intro>
      </div>
      <ol className="m-0 list-none p-0 lg:col-span-7">
        {HORIZON_SCORECARD.map((row) => {
          const pos = ((row.coverage - 70) / 20) * 100;
          return (
            <motion.li key={row.horizon} {...inView(reduce)} className="border-t border-rule-strong py-8 first:border-t-0 first:pt-0">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-mono text-sm font-semibold">{row.horizon}</span>
                <span className="text-sm text-ink-2">
                  <span className="font-mono font-tabular text-ink">{row.hitRate.toFixed(2)}%</span> directional hit rate
                </span>
              </div>
              <p className="m-0 mt-4 flex flex-wrap items-baseline gap-x-4">
                <span className={`${BIG_NUM} text-[clamp(2.5rem,6vw,4rem)] text-accent`}>{row.coverage.toFixed(2)}%</span>
                <span className="text-sm text-ink-2">80% range coverage</span>
              </p>
              <div className="relative mt-6 h-12" aria-hidden="true">
                <div className="absolute inset-x-0 top-3 h-px bg-rule-strong" />
                <div className="absolute left-1/2 top-0 h-6 w-px bg-ink" />
                <motion.span
                  variants={grow(0.1)}
                  className="absolute top-[11px] h-[2px] bg-accent"
                  style={{ left: `${Math.min(50, pos)}%`, width: `${Math.abs(pos - 50)}%`, originX: pos >= 50 ? 0 : 1 }}
                />
                <motion.span
                  variants={fade(0.55)}
                  className="absolute top-[6px] h-3 w-3 -translate-x-1/2 rounded-full bg-accent"
                  style={{ left: `${pos}%` }}
                />
                <span className="absolute left-0 top-8 text-xs text-ink-muted">70%</span>
                <span className="absolute left-1/2 top-8 -translate-x-1/2 text-xs text-ink">80% target</span>
                <span className="absolute right-0 top-8 text-xs text-ink-muted">90%</span>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
};

const regimeFill = (label: RegimeLabel): { className: string; style?: React.CSSProperties } =>
  label === "Bull"
    ? { className: "bg-accent" }
    : label === "Bear"
      ? { className: "bg-ink" }
      : {
          className: "bg-accent/15",
          style: { backgroundImage: "repeating-linear-gradient(135deg, var(--color-accent) 0 2px, transparent 2px 7px)" },
        };

export const CrisisReplay: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className={BLOCK}>
      <div className="lg:col-span-5">
        <Intro title="Crisis replay">
          <p className="m-0">How the market-weather stage labelled major NSE market cycles after the fact.</p>
        </Intro>
      </div>
      <div className="space-y-14 lg:col-span-7">
        {CRISIS_REPLAYS.map((crisis) => (
          <motion.div key={crisis.period} {...inView(reduce)}>
            <h4 className="m-0 font-display text-xl font-semibold tracking-tight">{crisis.period}</h4>
            <p className="m-0 mt-1 text-sm text-ink-2">{crisis.reading}</p>
            <div className="mt-5 flex h-3 gap-[3px]" aria-hidden="true">
              {crisis.segments.map((seg, i) => {
                const f = regimeFill(seg.label);
                return (
                  <motion.div
                    key={seg.label}
                    variants={grow(i * 0.12)}
                    className={`h-full rounded-[2px] ${f.className}`}
                    style={{ width: `${seg.pct}%`, originX: 0, ...f.style }}
                  />
                );
              })}
            </div>
            <ul className="m-0 mt-4 flex list-none flex-wrap gap-x-7 gap-y-2 p-0 text-sm">
              {crisis.segments.map((seg) => {
                const f = regimeFill(seg.label);
                return (
                  <li key={seg.label} className="flex items-center gap-2">
                    <span aria-hidden="true" className={`h-2.5 w-5 rounded-[2px] ${f.className}`} style={f.style} />
                    <span className="font-mono font-tabular text-ink">{seg.pct.toFixed(1)}%</span>
                    <span className="text-ink-2">{seg.label}</span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export const Ablation: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  const at = (v: number) => 50 + (v / 0.11) * 50;
  return (
    <div className={BLOCK}>
      <div className="lg:col-span-5">
        <Intro title="LightGBM ablation">
          <p className="m-0">
            Rank IC (how well a ranking matches later returns) across{" "}
            <span className="font-mono font-tabular text-ink">61</span> NSE stocks and{" "}
            <span className="font-mono font-tabular text-ink">1,235</span> dates. Higher is better.
          </p>
          <p className="mt-4 text-ink">
            In plain words: the simpler statistical model ranked better than LightGBM at every horizon.
          </p>
        </Intro>
      </div>
      <div className="lg:col-span-7">
        <p className="m-0 flex flex-wrap gap-x-8 gap-y-2 text-sm text-ink-2">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-ink-muted" />
            LightGBM
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-accent" />
            Stat ML
          </span>
        </p>
        <ol className="m-0 mt-6 list-none p-0">
          {HORIZON_SCORECARD.map((row) => {
            const marks = [
              { key: "lgbm", v: row.lgbmRankIc, name: "LightGBM", text: row.lgbmRankIc.toFixed(4), win: false },
              { key: "stat", v: row.statRankIc, name: "Stat ML", text: `+${row.statRankIc.toFixed(4)}`, win: true },
            ];
            return (
              <motion.li key={row.horizon} {...inView(reduce)} className="border-t border-rule-strong py-6 first:border-t-0 first:pt-0">
                <span className="font-mono text-sm font-semibold">{row.horizon}</span>
                <div className="relative mt-2 h-14">
                  <div className="absolute inset-x-0 top-[34px] h-px bg-rule" />
                  <div className="absolute left-1/2 top-[24px] h-[22px] w-px bg-ink" />
                  <span className="absolute left-1/2 top-[48px] -translate-x-1/2 text-xs leading-none text-ink-muted" aria-hidden="true">
                    0
                  </span>
                  {marks.map((m, i) => (
                    <React.Fragment key={m.key}>
                      <motion.span
                        variants={grow(0.1 + i * 0.1)}
                        aria-hidden="true"
                        className={`absolute top-[33px] h-[2px] ${m.win ? "bg-accent" : "bg-ink-muted/50"}`}
                        style={{ left: `${Math.min(50, at(m.v))}%`, width: `${Math.abs(at(m.v) - 50)}%`, originX: m.v >= 0 ? 0 : 1 }}
                      />
                      <motion.span
                        variants={fade(0.5 + i * 0.1)}
                        aria-hidden="true"
                        className={`absolute top-[28px] h-3 w-3 -translate-x-1/2 rounded-full ${
                          m.win ? "bg-accent" : "border-2 border-ink-muted bg-paper dark:bg-paper-3"
                        }`}
                        style={{ left: `${at(m.v)}%` }}
                      />
                      <motion.span
                        variants={fade(0.5 + i * 0.1)}
                        className={`absolute top-[4px] -translate-x-1/2 whitespace-nowrap font-mono font-tabular text-xs ${
                          m.win ? "font-semibold text-accent" : "text-ink-2"
                        }`}
                        style={{ left: `${at(m.v)}%` }}
                      >
                        <span className="sr-only">{m.name} </span>
                        {m.text}
                      </motion.span>
                    </React.Fragment>
                  ))}
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};

/** The evidence band: scorecard, crisis replay, ablation and the tech list. Children render at the end. */
export const EvidenceSection: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <section id="evidence" aria-labelledby="evidence-title" data-story="5" className={`${TONES.light.band} ${TONES.light.text}`}>
    <div className={`${INNER} ${SECTION_PY}`}>
      <SectionHead id="evidence-title" kicker="Behind the receipt" title="The evidence" t={TONES.light} />
      <div className="mt-20 space-y-24 sm:mt-28 sm:space-y-36">
        <Scorecard />
        <CrisisReplay />
        <Ablation />
        <div className="border-t border-rule-strong pt-12 sm:pt-16">
          <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Built with</h3>
          <ul className="m-0 mt-6 flex list-none flex-wrap gap-x-8 gap-y-3 p-0">
            {TECH_STACK.map((tech) => (
              <li key={tech} className="text-base text-ink-2">
                {tech}
              </li>
            ))}
          </ul>
        </div>
        {children}
      </div>
    </div>
  </section>
);
