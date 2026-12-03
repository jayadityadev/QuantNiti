import React, { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BIG_NUM, INNER, Reveal, SECTION_PY, SectionHead, TONES } from "../architecture/storyUi";
import { SPRING } from "../architecture/storyMotion";
import { COSTS } from "./landingData";
import { formatRupees } from "../../utils/formatters";

const t = TONES.light;
const tradePct = COSTS.tradeBps / 100;

const ROWS = [
  { key: "high", label: "Adviser, high end", pct: COSTS.adviserPctMax, unit: "per year" },
  { key: "low", label: "Adviser, low end", pct: COSTS.adviserPctMin, unit: "per year" },
  { key: "trade", label: "One delivery trade in the engine", pct: tradePct, unit: "per trade" },
] as const;

/** Slide an amount and read the three cost figures from the docs in rupees. Only stated percentages are used. */
export const CostSlider: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  const [amount, setAmount] = useState<number>(COSTS.amountDefault);
  const id = useId();
  const widest = COSTS.adviserPctMax;
  return (
    <section id="costs" aria-labelledby="costs-title" className={`scroll-mt-[var(--story-top)] ${t.band} ${t.text}`}>
      <div className={`${INNER} ${SECTION_PY}`}>
        <SectionHead id="costs-title" kicker="Costs" title="What the percentages mean in rupees" t={t}>
          Slide an amount. The figures below come from the project documentation: what bank advisers charge, and what the engine counts for a trade.
        </SectionHead>
        <div className="mt-16 grid gap-14 sm:mt-24 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <label htmlFor={id} className="text-sm font-medium text-ink-2">
              Amount invested
            </label>
            <p className={`${BIG_NUM} mt-2 text-[clamp(2.75rem,8vw,4.5rem)]`} aria-live="polite">
              {formatRupees(amount)}
            </p>
            <input
              id={id}
              type="range"
              min={COSTS.amountMin}
              max={COSTS.amountMax}
              step={COSTS.amountStep}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              aria-valuetext={formatRupees(amount)}
              className="mt-6 h-11 w-full cursor-pointer accent-[var(--color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            <div className={`${BIG_NUM} mt-1 flex justify-between text-xs font-normal text-ink-muted`}>
              <span>{formatRupees(COSTS.amountMin)}</span>
              <span>{formatRupees(COSTS.amountMax)}</span>
            </div>
          </div>
          <div className="lg:col-span-7">
            <ul className="m-0 list-none space-y-8 p-0">
              {ROWS.map((r) => (
                <li key={r.key}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <p className="text-base text-ink-2">{r.label}</p>
                    <p className={`${BIG_NUM} text-3xl sm:text-4xl`}>
                      {formatRupees((amount * r.pct) / 100)}
                      <span className="ml-2 font-body text-sm font-normal tracking-normal text-ink-muted">{r.unit}</span>
                    </p>
                  </div>
                  <div className="mt-3 h-2 w-full bg-paper-3" aria-hidden="true">
                    <motion.div
                      className="h-full origin-left bg-accent"
                      initial={reduce ? false : { scaleX: 0 }}
                      whileInView={{ scaleX: r.pct / widest }}
                      viewport={{ once: true, amount: 0.8 }}
                      transition={reduce ? { duration: 0 } : SPRING}
                      style={reduce ? { scaleX: r.pct / widest } : undefined}
                    />
                  </div>
                  <p className={`${BIG_NUM} mt-2 text-xs font-normal text-ink-muted`}>{r.pct}% of the amount</p>
                </li>
              ))}
            </ul>
            <Reveal>
              <p className="mt-10 max-w-xl border-t border-rule-strong pt-6 text-sm leading-relaxed text-ink-2">
                Different units, on purpose. An adviser's fee recurs every year. The {COSTS.tradeBps.toFixed(1)} bps is what one delivery trade costs in the engine, including STT and GST.
              </p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
};
