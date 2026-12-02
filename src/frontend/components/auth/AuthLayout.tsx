import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Brand } from "../ui/Brand";
import { DUR, EASE, STAGGER } from "../architecture/storyMotion";
import { RECEIPT_LINES } from "../architecture/storyData";

/** A small receipt that ticks itself once: the landing story's closing image, repeated as a quiet motif. */
const MiniReceipt: React.FC = () => {
  const reduce = useReducedMotion() ?? false;
  return (
    <motion.ol
      aria-hidden="true"
      className="m-0 w-full max-w-sm list-none space-y-3 bg-paper p-6 font-mono text-sm text-ink dark:bg-paper-3"
      initial={reduce ? false : "off"}
      animate="on"
      variants={{ off: {}, on: { transition: { staggerChildren: STAGGER, delayChildren: 0.3 } } }}
    >
      {RECEIPT_LINES.map((l) => (
        <motion.li
          key={l.step}
          className="flex items-center justify-between gap-4 border-b border-dashed border-rule-strong pb-3 last:border-b-0 last:pb-0"
          variants={{ off: { opacity: 0, y: 6 }, on: { opacity: 1, y: 0, transition: { duration: DUR.short, ease: EASE } } }}
        >
          <span className="font-semibold">{l.name}</span>
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-profit" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <motion.path d="M5 12.5l4.5 4.5L19 7" variants={{ off: { pathLength: 0 }, on: { pathLength: 1, transition: { duration: DUR.short, delay: 0.1, ease: EASE } } }} />
          </svg>
        </motion.li>
      ))}
    </motion.ol>
  );
};

/** Split layout for log in and sign up: a dark band with one line and the receipt, the form beside it. */
export const AuthLayout: React.FC<{ title: string; lead: string; line: React.ReactNode; children: React.ReactNode }> = ({ title, lead, line, children }) => (
  <div className="grid min-h-screen bg-paper text-ink lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <aside className="flex flex-col justify-between gap-10 bg-graphite px-6 py-6 text-graphite-ink sm:px-10 lg:px-14 lg:py-10">
      <Brand tone="dark" />
      <div className="py-6 lg:py-0">
        <p className="max-w-md font-display text-[clamp(1.9rem,4.4vw,3.5rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-balance">{line}</p>
        <div className="mt-12 hidden lg:block">
          <MiniReceipt />
        </div>
      </div>
      <p className="hidden text-sm text-graphite-muted lg:block">One recommendation, every check it passed, itemised.</p>
    </aside>
    <main className="flex flex-col px-6 py-8 sm:px-10 lg:px-16 lg:py-10">
      <Link
        to="/"
        className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-input text-sm font-medium text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to home
      </Link>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10 lg:py-16">
        <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-3 text-base leading-relaxed text-ink-2">{lead}</p>
        <div className="mt-10">{children}</div>
      </div>
    </main>
  </div>
);
