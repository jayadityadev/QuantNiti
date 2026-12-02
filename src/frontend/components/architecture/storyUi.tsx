/* Shared building blocks of the story: tones, spacing scale and the small typographic pieces. */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { COUNT, DUR, EASE, SPRING } from "./storyMotion";
import type { Chapter as ChapterData } from "./storyData";
import type { IllustrationTone } from "./StoryIllustrations";

/* ------------------------------------------------------------------ tone helpers */

export interface ToneClasses {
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

export const TONES: Record<IllustrationTone, ToneClasses> = {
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

export const INNER = "mx-auto w-full max-w-6xl px-5 sm:px-8 lg:pl-10 lg:pr-24";
/* one spacing scale: section padding and the two gaps used between a chapter's parts */
export const SECTION_PY = "py-24 sm:py-32 lg:py-40";
export const GAP_L = "mt-16 sm:mt-24";
export const GAP_M = "mt-14 sm:mt-16";
export const BIG_NUM = "font-mono font-tabular font-semibold tracking-tight leading-none";

/* ------------------------------------------------------------------ small pieces */

export const GhostNumeral: React.FC<{ step: number; tone: IllustrationTone; reduce: boolean; sectionRef: React.RefObject<HTMLElement> }> = ({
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
      className={`pointer-events-none absolute top-4 right-3 sm:right-8 lg:right-20 select-none ${BIG_NUM} text-[clamp(6rem,16vw,12rem)] opacity-[0.045] ${
        tone === "dark" ? "text-graphite-ink" : "text-ink"
      }`}
    >
      {step}
    </motion.span>
  );
};

export const ChapterSection: React.FC<{
  chapter: ChapterData;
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
      data-story={chapter.step}
      className={`relative overflow-hidden scroll-mt-[calc(var(--story-top,53px)+51px)] lg:scroll-mt-[var(--story-top,53px)] ${t.band} ${t.text}`}
    >
      {ghost && <GhostNumeral step={chapter.step} tone={tone} reduce={reduce} sectionRef={ref} />}
      <div className={`${INNER} relative ${SECTION_PY}`}>{children(t)}</div>
    </section>
  );
};

export const ChapterHead: React.FC<{ chapter: ChapterData; t: ToneClasses; center?: boolean }> = ({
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

/** Height-animated panel. Stays out of the tab order and accessibility tree while closed. */
export const Collapse: React.FC<{ id: string; open: boolean; children: React.ReactNode }> = ({ id, open, children }) => {
  const reduce = useReducedMotion() ?? false;
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) setShown(true);
  }, [open]);
  return (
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
      {children}
    </motion.div>
  );
};

export const Engineers: React.FC<{ lines: string[]; t: ToneClasses }> = ({ lines, t }) => {
  const [open, setOpen] = useState(false);
  const id = useId().replace(/:/g, "");
  return (
    <div className={`${GAP_M} border-t ${t.rule} pt-2`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`-ml-2 inline-flex min-h-[44px] items-center gap-2 rounded-input px-2 text-sm font-medium ${t.muted} ${t.focus}`}
      >
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-[150ms] motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
        For the engineers
      </button>
      <Collapse id={id} open={open}>
        <ul className="m-0 mt-1 list-none space-y-1.5 p-0">
          {lines.map((h) => (
            <li key={h} className={`font-mono text-xs leading-relaxed ${t.body} [overflow-wrap:anywhere]`}>
              {h}
            </li>
          ))}
        </ul>
      </Collapse>
    </div>
  );
};

export const Prose: React.FC<{ chapter: ChapterData; t: ToneClasses; layout?: "split" | "three" }> = ({
  chapter,
  t,
  layout = "split",
}) => (
  <div className={`${GAP_L} grid gap-10 ${layout === "three" ? "lg:grid-cols-3" : "lg:grid-cols-12 lg:gap-16"}`}>
    <div className={layout === "three" ? "" : "lg:col-span-7"}>
      <p className={`${t.accent} text-sm font-medium`}>For your money</p>
      <p className="mt-2 font-display text-2xl font-semibold leading-snug tracking-tight text-balance sm:text-3xl">
        {chapter.money}
      </p>
    </div>
    <div className={layout === "three" ? "contents" : "grid max-w-prose gap-6 lg:col-span-5"}>
      <p className={`text-base leading-relaxed ${t.body}`}>{chapter.does}</p>
      <p className={`text-base leading-relaxed ${t.body}`}>{chapter.protects}</p>
    </div>
  </div>
);

const NUM_RE = /\d+(?:\.\d+)?/g;
const numsOf = (x: string) => (x.match(NUM_RE) ?? []).map(Number);

export const Facts: React.FC<{ items: { v: string; l: string }[]; t: ToneClasses; className?: string }> = ({ items, t, className = "" }) => (
  <dl className={`grid grid-cols-2 gap-x-10 gap-y-8 border-t ${t.rule} pt-8 ${items.length === 3 ? "sm:grid-cols-3" : ""} ${className}`}>
    {items.map((f) => (
      <div key={f.l} className="min-w-0">
        <dd className={`${BIG_NUM} m-0 text-3xl sm:text-4xl`}>{f.v}</dd>
        <dt className={`mt-2 max-w-[22ch] text-sm leading-snug ${t.body}`}>{f.l}</dt>
      </div>
    ))}
  </dl>
);

/** A figure that rolls into place once when it enters view. The final text is always what the DOM holds at rest. */
export const CountText: React.FC<{ text: string; className?: string }> = ({ text, className = "" }) => {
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
      duration: first ? COUNT.enter : COUNT.toggle,
      ease: COUNT.ease,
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

export const Stat: React.FC<{ value: string; label: string; t: ToneClasses; size?: string; className?: string; count?: boolean }> = ({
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

export const Segmented: React.FC<{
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

/** The approved three-line headline. Each line rises into place once. */
export const StoryHeadline: React.FC<{ id: string; className?: string }> = ({ id, className = "" }) => {
  const reduce = useReducedMotion() ?? false;
  const lines = [
    <>How QuantNiti turns</>,
    <>
      <span className="text-graphite-muted">market noise</span> into
    </>,
    <span className="text-accent-secondary">calibrated decisions</span>,
  ];
  return (
    <h1
      id={id}
      className={`min-w-0 max-w-5xl break-words font-display font-semibold leading-[0.96] tracking-[-0.035em] text-balance text-[clamp(2.6rem,7.2vw,6.25rem)] ${className}`}
    >
      {lines.map((line, i) => (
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
  );
};

/** Fades and lifts its children once when they enter view. */
export const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({ children, delay = 0, className = "" }) => {
  const reduce = useReducedMotion() ?? false;
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: DUR.enter, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
};

/** Kicker plus section title, the head of every non-chapter section. */
export const SectionHead: React.FC<{ id: string; kicker: string; title: React.ReactNode; t: ToneClasses; children?: React.ReactNode; className?: string }> = ({
  id,
  kicker,
  title,
  t,
  children,
  className = "",
}) => (
  <div className={`max-w-2xl ${className}`}>
    <p className={`text-base font-medium ${t.accent}`}>{kicker}</p>
    <h2 id={id} className="mt-2 font-display text-[clamp(2.1rem,6vw,4.25rem)] font-semibold leading-[1.02] tracking-tight text-balance">
      {title}
    </h2>
    {children && <p className={`mt-5 max-w-xl text-lg leading-relaxed ${t.body}`}>{children}</p>}
  </div>
);
