import React, { useId, useState } from "react";
import { Plus } from "lucide-react";
import { Collapse, INNER, SECTION_PY, SectionHead, TONES } from "../architecture/storyUi";
import { FAQ } from "./landingData";

const t = TONES.light;

const Item: React.FC<{ q: string; a: string }> = ({ q, a }) => {
  const [open, setOpen] = useState(false);
  const id = useId().replace(/:/g, "");
  return (
    <li className="border-b border-rule-strong">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className={`flex min-h-[64px] w-full items-center justify-between gap-6 py-5 text-left font-display text-xl font-semibold tracking-tight sm:text-2xl ${t.focus}`}
        >
          {q}
          <Plus className={`h-5 w-5 shrink-0 text-ink-muted transition-transform duration-[150ms] motion-reduce:transition-none ${open ? "rotate-45" : ""}`} aria-hidden="true" />
        </button>
      </h3>
      <Collapse id={id} open={open}>
        <p className="m-0 max-w-2xl pb-6 text-base leading-relaxed text-ink-2">{a}</p>
      </Collapse>
    </li>
  );
};

export const FaqSection: React.FC = () => (
  <section id="faq" aria-labelledby="faq-title" className={`scroll-mt-[var(--story-top)] ${t.band} ${t.text}`}>
    <div className={`${INNER} ${SECTION_PY}`}>
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4">
          <SectionHead id="faq-title" kicker="Questions" title="Questions people ask" t={t} />
        </div>
        <ul className="m-0 list-none border-t border-rule-strong p-0 lg:col-span-8">
          {FAQ.map((f) => (
            <Item key={f.q} {...f} />
          ))}
        </ul>
      </div>
    </div>
  </section>
);
