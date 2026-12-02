/* The scroll story: chapter rail, five chapters and the receipt. Shared by the landing page and /architecture.
   Sticky offsets come from the --story-top CSS variable (height of whichever top bar the page has). */
import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { DUR, EASE, SPRING, STAGGER } from "./storyMotion";
import { CHAPTERS, REGIMES, RECEIPT_LINES } from "./storyData";
import {
  BIG_NUM,
  ChapterHead,
  ChapterSection,
  CountText,
  Engineers,
  Facts,
  GAP_L,
  GAP_M,
  INNER,
  Prose,
  SECTION_PY,
  Segmented,
  Stat,
  TONES,
} from "./storyUi";
import {
  DiversificationStoryIllustration,
  FoundationStoryIllustration,
  GuardrailsStoryIllustration,
  RangeStoryIllustration,
  REGIME_DAYS,
  WeatherStoryIllustration,
  type Regime,
} from "./StoryIllustrations";

export interface StoryProps {
  /** Hero. Receives a function that scrolls to the first chapter. */
  opening: (start: () => void) => React.ReactNode;
  /** Content between the hero and the first chapter (the rail stays hidden over it). */
  before?: React.ReactNode;
  /** Content after the receipt (the rail stays hidden over it). */
  after?: React.ReactNode;
  /** Shown under the receipt title, e.g. a call to action. */
  receiptAction?: React.ReactNode;
  /** Sets --story-top for this story; leave out when an ancestor already sets it. */
  topOffset?: string;
}

export const Story: React.FC<StoryProps> = ({ opening, before, after, receiptAction, topOffset }) => {
  const reduce = useReducedMotion() ?? false;
  const storyRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(-1);
  const [regime, setRegime] = useState<Regime>("bull");
  const [showRange, setShowRange] = useState(true);

  const { scrollYProgress } = useScroll({ target: storyRef, offset: ["start start", "end end"], layoutEffect: false });
  const smooth = useSpring(scrollYProgress, { stiffness: 220, damping: 32, mass: 0.4 });

  /* which part of the story crosses the middle of the viewport: -1 outside the chapters, 0..4 a chapter, 5 the receipt and after */
  useEffect(() => {
    const root = storyRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.story));
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    root.querySelectorAll("[data-story]").forEach((el) => io.observe(el));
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
    <div ref={storyRef} className="relative" style={topOffset ? ({ "--story-top": topOffset } as React.CSSProperties) : undefined}>
        {/* Desktop chapter rail: only present while a chapter is being read (not over the opening or after the receipt) */}
        <div className="pointer-events-none sticky top-[45vh] z-30 hidden h-0 lg:block">
          <div className="absolute right-4 top-0 -translate-y-1/2">
                          {current >= 0 && (
                <motion.nav
                  key="rail"
                  aria-label="Story chapters"
                  initial={reduce ? false : { opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={reduce ? { duration: 0 } : { duration: DUR.short, ease: EASE }}
                  className="pointer-events-auto relative flex flex-col items-center rounded-full border border-rule-strong bg-paper p-1 dark:bg-paper-2"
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
                        <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-input bg-ink px-2.5 py-1 font-body text-xs font-medium text-paper opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-accent dark:text-accent-ink">
                          {c.title}
                        </span>
                      </button>
                    );
                  })}
                </motion.nav>
              )}
                      </div>
        </div>

        {/* Mobile chapter bar: same rule, overlaid so it never pushes content */}
        <div className="sticky top-[var(--story-top,53px)] z-30 h-0 lg:hidden">
                      {current >= 0 && (
              <motion.nav
                key="bar"
                aria-label="Story chapters, compact"
                initial={reduce ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduce ? { duration: 0 } : { duration: DUR.short, ease: EASE }}
                className="border-b border-rule bg-paper dark:bg-paper-2"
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
              </motion.nav>
            )}
                  </div>


      <div data-story="-1">{opening(() => jump(0))}</div>
      {before && <div data-story="-1">{before}</div>}

        {/* ---------------------------------------------------------- stage 0 */}
        <ChapterSection chapter={CHAPTERS[0]} tone="light" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[0]} t={t} />
              <div className={`${GAP_L} grid items-center gap-12 lg:grid-cols-12 lg:gap-16`}>
                <div className="lg:col-span-4">
                  <Stat count value="61" label="stocks in the eligible universe" t={t} size="text-[clamp(5.5rem,17vw,9.5rem)]" />
                </div>
                <div className="lg:col-span-8">
                  <FoundationStoryIllustration tone="light" className="mx-auto max-w-[620px]" />
                </div>
              </div>
              <Facts
                className={GAP_L}
                t={t}
                items={[
                  { v: "₹10 Cr", l: "minimum average daily traded value" },
                  { v: "0.15%", l: "maximum bid-ask spread" },
                ]}
              />
              <Prose chapter={CHAPTERS[0]} t={t} />
              <Engineers lines={CHAPTERS[0].hood} t={t} />
            </>
          )}
        </ChapterSection>

        {/* ---------------------------------------------------------- stage 1 */}
        <ChapterSection chapter={CHAPTERS[1]} tone="dark" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[1]} t={t} center />
              <div className={`mx-auto ${GAP_L} max-w-xl`}>
                <WeatherStoryIllustration tone="dark" active={regime} />
              </div>
              <div className={`mx-auto ${GAP_M} max-w-3xl text-center`}>
                <p className={`text-sm ${t.muted}`}>Pick a phase to see how long it typically lasts</p>
                <Segmented
                  label="Market regime"
                  t={t}
                  className="mt-4 justify-center"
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
                <p aria-live="polite" className={`${BIG_NUM} mt-10 text-[clamp(4rem,14vw,8.5rem)]`}>
                  <CountText text={`${REGIME_DAYS[regime].toFixed(1)}d`} />
                </p>
                <p className={`mt-3 text-base ${t.body}`}>{REGIMES.find((r) => r.key === regime)?.blurb}</p>
              </div>
              <Prose chapter={CHAPTERS[1]} t={t} />
              <Engineers lines={CHAPTERS[1].hood} t={t} />
            </>
          )}
        </ChapterSection>

        {/* ---------------------------------------------------------- stage 2 */}
        <ChapterSection chapter={CHAPTERS[2]} tone="light" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[2]} t={t} />
              <div className={`${GAP_L} grid items-center gap-12 lg:grid-cols-12 lg:gap-16`}>
                <div className="order-2 pr-12 sm:pr-0 lg:order-1 lg:col-span-7">
                  <RangeStoryIllustration tone="light" showRange={showRange} className="mx-auto max-w-[620px]" />
                  <Segmented
                    label="Forecast view"
                    t={t}
                    className="mt-6 justify-center"
                    options={[
                      { key: "one", pressed: !showRange, onClick: () => setShowRange(false), node: "One guess" },
                      { key: "range", pressed: showRange, onClick: () => setShowRange(true), node: "A range" },
                    ]}
                  />
                </div>
                <div className="order-1 lg:order-2 lg:col-span-5">
                  <Stat count value="79% to 81%" label="real-price coverage out of sample" t={t} size="text-[clamp(2.5rem,10.5vw,5rem)] lg:text-[clamp(2.25rem,3.7vw,4rem)]" />
                </div>
              </div>
              <Facts
                className={GAP_L}
                t={t}
                items={[
                  { v: "16", l: "signals feed the model" },
                  { v: "1M, 3M, 6M", l: "horizons checked" },
                ]}
              />
              <Prose chapter={CHAPTERS[2]} t={t} />
              <Engineers lines={CHAPTERS[2].hood} t={t} />
            </>
          )}
        </ChapterSection>

        {/* ---------------------------------------------------------- stage 3 */}
        <ChapterSection chapter={CHAPTERS[3]} tone="dark" reduce={reduce} ghost={false}>
          {(t) => (
            <>
              <div className="grid items-end gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <ChapterHead chapter={CHAPTERS[3]} t={t} />
                </div>
                <div className="lg:col-span-5">
                  <Stat count value="22%" label="cap on any single stock" t={t} size="text-[clamp(5rem,16vw,9rem)]" />
                </div>
              </div>
              <div className={GAP_L}>
                <DiversificationStoryIllustration tone="dark" className="mx-auto max-w-[680px]" />
              </div>
              <Facts
                className={GAP_L}
                t={t}
                items={[
                  { v: "1.764", l: "diversification ratio" },
                  { v: "0.61%", l: "cash drag at ₹1L" },
                ]}
              />
              <Prose chapter={CHAPTERS[3]} t={t} layout="three" />
              <Engineers lines={CHAPTERS[3].hood} t={t} />
            </>
          )}
        </ChapterSection>

        {/* ---------------------------------------------------------- stage 4 */}
        <ChapterSection chapter={CHAPTERS[4]} tone="light" reduce={reduce}>
          {(t) => (
            <>
              <ChapterHead chapter={CHAPTERS[4]} t={t} />
              <div className={GAP_L}>
                <GuardrailsStoryIllustration tone="light" className="mx-auto max-w-[680px]" />
              </div>
              <div className={`${GAP_L} max-w-xl`}>
                <Stat count value="16.4 bps" label="delivery cost on ₹9L (0.164%)" t={t} size="text-[clamp(3rem,9vw,5.5rem)]" />
              </div>
              <Facts
                className={GAP_M}
                t={t}
                items={[
                  { v: "15.0 bps", l: "default cost (0.15%)" },
                  { v: "3 tiers", l: "AI shield checks" },
                ]}
              />
              <Prose chapter={CHAPTERS[4]} t={t} />
              <Engineers lines={CHAPTERS[4].hood} t={t} />
            </>
          )}
        </ChapterSection>

        {/* ---------------------------------------------------------- receipt */}
        <section
          id="receipt"
          data-story="5"
          aria-labelledby="receipt-title"
          className={`relative overflow-hidden ${dark.band} ${dark.text}`}
        >
          <div className={`${INNER} ${SECTION_PY}`}>
            <div className="grid items-start gap-14 lg:grid-cols-12 lg:gap-16">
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
              {receiptAction && <div className="mt-8">{receiptAction}</div>}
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

      {after && <div data-story="5">{after}</div>}
    </div>
  );
};
