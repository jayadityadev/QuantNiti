import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BIG_NUM, INNER, SECTION_PY, SectionHead, TONES } from "../architecture/storyUi";
import { DUR, EASE } from "../architecture/storyMotion";
import { PRODUCT_AREAS } from "./landingData";
import { PRODUCT_PREVIEWS } from "./ProductPreviews";

const t = TONES.dark;

/** A list of the product's areas on the left, a preview of the chosen one on the right. */
export const ProductTour: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  const [active, setActive] = useState(0);
  const area = PRODUCT_AREAS[active];
  const Preview = PRODUCT_PREVIEWS[area.id];
  return (
    <section id="product" aria-labelledby="product-title" className={`scroll-mt-[var(--story-top)] ${t.band} ${t.text}`}>
      <div className={`${INNER} ${SECTION_PY}`}>
        <SectionHead id="product-title" kicker="What you get" title="Six parts, one way of working" t={t}>
          Each part of the app is built on the checks you just read. Pick one to see what it does for you.
        </SectionHead>
        <div className="mt-16 grid gap-12 sm:mt-24 lg:grid-cols-12 lg:gap-16">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <ul role="list" className="m-0 list-none border-t border-graphite-muted/40 p-0">
              {PRODUCT_AREAS.map((a, i) => {
                const on = i === active;
                return (
                  <li key={a.id} className="border-b border-graphite-muted/40">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-controls="product-preview"
                      onClick={() => setActive(i)}
                      onMouseEnter={() => setActive(i)}
                      className={`grid w-full grid-cols-[2.5rem_1fr] items-baseline gap-x-3 px-1 py-5 text-left transition-colors duration-[150ms] motion-reduce:transition-none ${t.focus} ${
                        on ? "text-graphite-ink" : "text-graphite-muted hover:text-graphite-ink"
                      }`}
                    >
                      <span className={`${BIG_NUM} text-base ${on ? "text-accent-secondary" : ""}`}>{String(i + 1).padStart(2, "0")}</span>
                      <span className="min-w-0">
                        <span className="block font-display text-2xl font-semibold tracking-tight sm:text-3xl">{a.name}</span>
                        <span className={`mt-2 block max-w-md text-base leading-relaxed ${on ? "text-graphite-ink/80" : ""}`}>{a.line}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="order-1 lg:sticky lg:top-[calc(var(--story-top)+2rem)] lg:order-2 lg:col-span-6 lg:self-start">
            <div id="product-preview" role="region" aria-label={`${area.name} preview`} aria-live="polite" className="min-h-[260px] rounded-card border border-graphite-muted/40 bg-graphite-2 p-6 sm:p-8">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={area.id}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0 }}
                  transition={{ duration: reduce ? 0 : DUR.micro, ease: EASE }}
                >
                  <p className="mb-6 font-display text-xl font-semibold tracking-tight">{area.name}</p>
                  <Preview />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
