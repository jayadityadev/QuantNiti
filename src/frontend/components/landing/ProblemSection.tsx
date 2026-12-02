import React from "react";
import { BIG_NUM, INNER, Reveal, SECTION_PY, SectionHead, TONES } from "../architecture/storyUi";
import { PROBLEM } from "./landingData";

const t = TONES.dark;

export const ProblemSection: React.FC = () => (
  <section id="why" aria-labelledby="why-title" className={`scroll-mt-[var(--story-top)] border-t border-graphite-muted/25 ${t.band} ${t.text}`}>
    <div className={`${INNER} ${SECTION_PY}`}>
      <SectionHead id="why-title" kicker={PROBLEM.kicker} title={PROBLEM.title} t={t} />
      <ol className="m-0 mt-16 list-none border-t border-graphite-muted/40 p-0 sm:mt-24">
        {PROBLEM.options.map((o, i) => (
          <li key={o.name} className="border-b border-graphite-muted/40">
            <Reveal className="grid items-baseline gap-x-8 gap-y-3 py-8 sm:py-10 lg:grid-cols-12">
              <span className={`${BIG_NUM} text-base text-graphite-muted lg:col-span-1`}>{String(i + 1).padStart(2, "0")}</span>
              <h3 className="font-display text-[clamp(1.9rem,5vw,3.5rem)] font-semibold leading-[1.02] tracking-tight lg:col-span-6">{o.name}</h3>
              <div className="lg:col-span-5">
                {o.figure && (
                  <p className={`${BIG_NUM} text-3xl text-accent-secondary sm:text-4xl`}>
                    {o.figure}
                    <span className="mt-2 block font-body text-sm font-normal tracking-normal text-graphite-muted">{o.unit}</span>
                  </p>
                )}
                <p className={`${o.figure ? "mt-3" : ""} max-w-sm text-base leading-relaxed ${t.body}`}>{o.line}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
      <Reveal className="mt-16 sm:mt-24">
        <p className="max-w-3xl font-display text-[clamp(1.5rem,3.4vw,2.5rem)] font-semibold leading-snug tracking-tight text-balance">{PROBLEM.answer}</p>
      </Reveal>
    </div>
  </section>
);
