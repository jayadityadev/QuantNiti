/* One small crafted preview per product area. Facts only: figures come from the story data or the docs. */
import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { DUR, EASE, STAGGER } from "../architecture/storyMotion";
import { REGIME_DAYS } from "../architecture/StoryIllustrations";
import { REGIMES } from "../architecture/storyData";
import { GROW_STEPS, LEARNING_TRACKS, NITIBOT_SAMPLE_QUESTION, type ProductAreaId } from "./landingData";

const LABEL = "text-xs font-medium text-graphite-muted";
const MONO = "font-mono font-tabular";

/** Entrance for the parts of a preview: they appear once each time the preview is shown. */
const useEnter = () => {
  const reduce = useReducedMotion() ?? false;
  return (i: number, from: Record<string, number | string> = { opacity: 0, y: 8 }) => ({
    initial: reduce ? (false as const) : from,
    animate: { opacity: 1, y: 0, scaleX: 1 },
    transition: { duration: DUR.enter, delay: i * STAGGER, ease: EASE },
  });
};

const Market: React.FC = () => {
  const enter = useEnter();
  const total = REGIMES.reduce((sum, r) => sum + REGIME_DAYS[r.key], 0);
  return (
    <div>
      <p className={LABEL}>Typical length of each market phase, in days</p>
      <div className="mt-6 flex h-16 gap-1.5" role="img" aria-label={REGIMES.map((r) => `${r.label} ${REGIME_DAYS[r.key]} days`).join(", ")}>
        {REGIMES.map((r, i) => (
          <motion.div
            key={r.key}
            {...enter(i, { scaleX: 0 })}
            style={{ width: `${(REGIME_DAYS[r.key] / total) * 100}%`, transformOrigin: "left" }}
            className={i === 0 ? "bg-accent-secondary" : i === 1 ? "bg-graphite-muted" : "bg-graphite-ink/80"}
          />
        ))}
      </div>
      <div className="mt-4 flex gap-1.5">
        {REGIMES.map((r) => (
          <div key={r.key} style={{ width: `${(REGIME_DAYS[r.key] / total) * 100}%` }} className="min-w-0">
            <p className={`${MONO} text-xl font-semibold text-graphite-ink sm:text-2xl`}>{REGIME_DAYS[r.key].toFixed(1)}d</p>
            <p className="mt-1 truncate text-sm text-graphite-muted">{r.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

const Universe: React.FC = () => {
  const enter = useEnter();
  const rows = [
    { lo: 8, mid: 38, hi: 70 },
    { lo: 22, mid: 52, hi: 84 },
    { lo: 4, mid: 26, hi: 58 },
    { lo: 30, mid: 56, hi: 78 },
  ];
  return (
    <div>
      <p className={LABEL}>Each asset gets a low, likely and high path</p>
      <div className="mt-6 space-y-5">
        {rows.map((r, i) => (
          <div key={i} className="relative h-6">
            <span className="absolute inset-x-0 top-1/2 h-px bg-graphite-muted/40" />
            <motion.span
              {...enter(i, { scaleX: 0 })}
              style={{ left: `${r.lo}%`, width: `${r.hi - r.lo}%`, transformOrigin: "left" }}
              className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-accent-secondary/50"
            />
            <motion.span {...enter(i + 2)} style={{ left: `${r.mid}%` }} className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-graphite-ink" />
          </div>
        ))}
      </div>
      <p className="mt-6 text-sm text-graphite-muted">
        <span className={`${MONO} text-graphite-ink`}>61</span> stocks in the eligible universe
      </p>
    </div>
  );
};

const Grow: React.FC = () => {
  const enter = useEnter();
  return (
    <div>
      <p className={LABEL}>Step 1: Capital</p>
      <p className={`${MONO} mt-4 text-[clamp(2.5rem,7vw,3.75rem)] font-semibold leading-none text-graphite-ink`}>₹50,000</p>
      <p className="mt-2 text-sm text-graphite-muted">Fifty Thousand Only</p>
      <ol className="m-0 mt-8 flex list-none items-start p-0">
        {GROW_STEPS.map((s, i) => (
          <motion.li key={s} {...enter(i)} className="relative min-w-0 flex-1">
            {i > 0 && <span className="absolute right-1/2 top-[5px] h-px w-full bg-graphite-muted/50" />}
            <span className={`relative mx-auto block h-3 w-3 rounded-full ${i === 0 ? "bg-accent-secondary" : "border border-graphite-muted bg-graphite-2"}`} />
            <span className={`mt-2 block truncate text-center text-xs ${i === 0 ? "text-graphite-ink" : "text-graphite-muted"}`}>{s}</span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
};

const Holdings: React.FC = () => {
  const enter = useEnter();
  const target = [34, 26, 22, 18];
  const current = [38, 24, 20, 18];
  const tones = ["bg-accent-secondary", "bg-graphite-ink/80", "bg-graphite-muted", "bg-graphite-muted/50"];
  const row = (label: string, widths: number[], offset: number) => (
    <div>
      <p className={LABEL}>{label}</p>
      <div className="mt-2 flex h-8 gap-1">
        {widths.map((w, i) => (
          <motion.span key={i} {...enter(offset + i, { scaleX: 0 })} style={{ width: `${w}%`, transformOrigin: "left" }} className={tones[i]} />
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-6">
      {row("Target weights", target, 0)}
      {row("Weights today", current, 2)}
      <p className="text-sm text-graphite-muted">An alert fires when the weights drift by more than 5%.</p>
    </div>
  );
};

const Learning: React.FC = () => {
  const enter = useEnter();
  return (
    <div>
      <p className={LABEL}>Four learning tracks</p>
      <ul className="m-0 mt-6 grid list-none grid-cols-2 gap-3 p-0">
        {LEARNING_TRACKS.map((track, i) => (
          <motion.li key={track} {...enter(i)} className="border-t border-graphite-muted/50 pt-3">
            <span className={`${MONO} text-sm text-graphite-muted`}>{String(i + 1).padStart(2, "0")}</span>
            <span className="mt-1 block font-display text-xl font-semibold text-graphite-ink sm:text-2xl">{track}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
};

const NitiBot: React.FC = () => {
  const enter = useEnter();
  return (
    <div>
      <motion.p {...enter(0)} className="ml-auto w-fit max-w-[85%] rounded-card bg-accent-secondary px-4 py-3 text-base text-graphite">
        {NITIBOT_SAMPLE_QUESTION}
      </motion.p>
      <motion.div {...enter(1)} className="mt-3 max-w-[90%] space-y-2 rounded-card bg-graphite px-4 py-4" aria-hidden="true">
        <span className="block h-2 w-full rounded-full bg-graphite-muted/50" />
        <span className="block h-2 w-11/12 rounded-full bg-graphite-muted/50" />
        <span className="block h-2 w-2/3 rounded-full bg-graphite-muted/50" />
      </motion.div>
      <p className="mt-5 text-sm text-graphite-muted">Grounded in your regime, portfolio and backtest data.</p>
    </div>
  );
};

export const PRODUCT_PREVIEWS: Record<ProductAreaId, React.FC> = {
  market: Market,
  universe: Universe,
  grow: Grow,
  holdings: Holdings,
  learning: Learning,
  nitibot: NitiBot,
};
