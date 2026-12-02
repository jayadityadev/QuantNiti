import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { BIG_NUM, INNER, SECTION_PY, SectionHead, TONES } from "../architecture/storyUi";
import { QUIZ_QUESTIONS } from "../onboarding/personaScoring";
import { loadDraft, saveDraft } from "../onboarding/onboardingDraft";
import { ExploreLink } from "./Cta";
import { PERSONA_TEASER } from "./landingData";

const t = TONES.dark;
const question = QUIZ_QUESTIONS[0];

/** The quiz's first question, answerable on the landing page. The answer is kept and onboarding picks up at question 2. */
export const PersonaTeaser: React.FC = () => {
  const navigate = useNavigate();
  const [choice, setChoice] = useState<string | null>(() => loadDraft()[question.id] ?? null);
  const leaning = question.options.find((o) => o.id === choice)?.riskMapping;

  const keepAnswer = () => {
    if (choice) saveDraft({ ...loadDraft(), [question.id]: choice });
  };

  return (
    <section id="profile" aria-labelledby="profile-title" className={`scroll-mt-[var(--story-top)] ${t.band} ${t.text}`}>
      <div className={`${INNER} ${SECTION_PY}`}>
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <SectionHead id="profile-title" kicker={PERSONA_TEASER.kicker} title={PERSONA_TEASER.title} t={t}>
              {PERSONA_TEASER.lead}
            </SectionHead>
          </div>
          <div className="lg:col-span-7">
            <p className="text-lg text-graphite-ink/80">{question.prompt}</p>
            <div role="group" aria-label={question.prompt} className="mt-4 border-t border-graphite-muted/40">
              {question.options.map((o, i) => {
                const on = choice === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setChoice(o.id)}
                    className={`grid w-full grid-cols-[2.5rem_1fr] items-baseline gap-x-3 border-b border-graphite-muted/40 px-2 py-5 text-left transition-colors duration-[150ms] motion-reduce:transition-none ${t.focus} ${
                      on ? "bg-graphite-2" : "hover:bg-graphite-2"
                    }`}
                  >
                    <span className={`${BIG_NUM} text-2xl ${on ? "text-accent-secondary" : "text-graphite-muted"}`}>{i + 1}</span>
                    <span>
                      <span className="block font-display text-xl font-semibold tracking-tight sm:text-2xl">{o.title}</span>
                      <span className={`mt-1 block text-base leading-relaxed ${t.body}`}>{o.subtitle}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div aria-live="polite" className="mt-8 min-h-[7rem]">
              {choice && (
                <div>
                  <p className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
                    That answer leans <span className="text-accent-secondary">{leaning}</span>. Two more questions finish your profile.
                  </p>
                  <div className="mt-5 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        keepAnswer();
                        navigate("/signup");
                      }}
                      className={`inline-flex min-h-[52px] items-center gap-2 rounded-input bg-accent-secondary px-6 text-base font-medium text-graphite transition-[transform,opacity] duration-[150ms] hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${t.focus}`}
                    >
                      Continue with this answer
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <ExploreLink tone="dark" onClick={keepAnswer} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
