import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { savePersona } from "../../api/endpoints";
import { Brand } from "../ui/Brand";
import { DUR, EASE, SPRING } from "../architecture/storyMotion";
import { QUIZ_QUESTIONS, calculatePersonaResult } from "./personaScoring";
import { clearDraft, firstOpenQuestion, loadDraft, saveDraft } from "./onboardingDraft";
import { PersonaResult, QuizAnswers } from "./types";

export interface OnboardingHeroProps {
  onComplete?: (result: PersonaResult) => void;
}

const BIG_NUM = "font-mono font-tabular font-semibold tracking-tight leading-none";
const BUTTON_FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper";
const TOTAL = QUIZ_QUESTIONS.length;

const Tick: React.FC<{ on: boolean; reduce: boolean }> = ({ on, reduce }) => (
  <span
    aria-hidden="true"
    className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors duration-[150ms] motion-reduce:transition-none ${
      on ? "border-accent bg-accent text-accent-ink" : "border-rule-strong"
    }`}
  >
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <motion.path
        d="M5 12.5l4.5 4.5L19 7"
        initial={false}
        animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
        transition={reduce ? { duration: 0 } : { duration: DUR.short, ease: EASE }}
      />
    </svg>
  </span>
);

/** The three-question risk quiz and its result. Answers survive a reload for the tab session. */
export const OnboardingHero: React.FC<OnboardingHeroProps> = ({ onComplete }) => {
  const reduce = useReducedMotion() ?? false;
  const setRiskPersona = useAppStore((s) => s.setRiskPersona);
  const setHorizon = useAppStore((s) => s.setHorizon);
  const setIsOnboarded = useAppStore((s) => s.setIsOnboarded);
  const [answers, setAnswers] = useState<QuizAnswers>(loadDraft);
  const [index, setIndex] = useState(() => firstOpenQuestion(answers));
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => saveDraft(answers), [answers]);

  const isResult = index >= TOTAL;
  const question = QUIZ_QUESTIONS[index];
  const answer = question ? answers[question.id] : undefined;
  const result = calculatePersonaResult(answers);
  const stepNumber = Math.min(index + 1, TOTAL);

  const finish = async () => {
    if (saving) return;
    // A signed-in user's result belongs to the account, so it is saved before they go on and follows them to other devices
    if (isAuthenticated) {
      setSaving(true);
      setSaveError(null);
      try {
        await savePersona(result.riskPersona);
      } catch {
        setSaveError("Could not save your profile to your account. Check your connection and try again.");
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    setRiskPersona(result.riskPersona);
    setHorizon(result.horizon);
    clearDraft();
    setIsOnboarded(true);
    onComplete?.(result);
  };

  const slide = reduce ? { opacity: 0 } : { opacity: 0, x: 24 };
  const leave = reduce ? { opacity: 0 } : { opacity: 0, x: -24 };
  const transition = reduce ? { duration: 0.05 } : { duration: DUR.short, ease: EASE };

  return (
    <div data-testid="onboarding-hero" className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-6 pt-6 sm:px-8">
        <Brand />
        <p aria-live="polite" className="text-sm font-medium text-ink-2">
          {isResult ? (
            "Your profile"
          ) : (
            <>
              Question <span className={`${BIG_NUM} text-base text-ink`}>{stepNumber}</span> of{" "}
              <span className={`${BIG_NUM} text-base text-ink`}>{TOTAL}</span>
            </>
          )}
        </p>
      </header>
      <div className="mx-auto mt-5 flex w-full max-w-3xl gap-2 px-6 sm:px-8" role="presentation">
        {QUIZ_QUESTIONS.map((q, i) => (
          <span key={q.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-paper-3">
            <motion.span
              className="block h-full origin-left rounded-full bg-accent"
              initial={false}
              animate={{ scaleX: i < index || isResult ? 1 : i === index ? 0.5 : 0 }}
              transition={reduce ? { duration: 0 } : SPRING}
            />
          </span>
        ))}
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-12 sm:px-8 sm:py-16">
        <AnimatePresence mode="wait" initial={false}>
          {question && (
            <motion.section
              key={question.id}
              initial={slide}
              animate={{ opacity: 1, x: 0 }}
              exit={leave}
              transition={transition}
              aria-labelledby="quiz-prompt"
            >
              <p className="text-base font-medium text-accent">{question.title}</p>
              <h1
                id="quiz-prompt"
                className="mt-3 font-display text-[clamp(1.9rem,5vw,3.25rem)] font-semibold leading-[1.05] tracking-tight text-balance"
              >
                {question.prompt}
              </h1>
              <div role="group" aria-labelledby="quiz-prompt" className="mt-10 border-t border-rule-strong sm:mt-12">
                {question.options.map((option, i) => {
                  const on = answer === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: option.id }))}
                      className={`grid w-full grid-cols-[2.5rem_1fr_auto] items-start gap-x-3 border-b border-rule-strong px-2 py-5 text-left transition-colors duration-[150ms] motion-reduce:transition-none sm:grid-cols-[3.5rem_1fr_auto] sm:px-3 sm:py-6 ${BUTTON_FOCUS} ${
                        on ? "bg-paper-2" : "hover:bg-paper-2"
                      }`}
                    >
                      <span aria-hidden="true" className={`${BIG_NUM} pt-1 text-2xl sm:text-3xl ${on ? "text-accent" : "text-ink-muted"}`}>
                        {i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display text-xl font-semibold tracking-tight sm:text-2xl">{option.title}</span>
                        <span className="mt-1 block text-base leading-relaxed text-ink-2">{option.subtitle}</span>
                      </span>
                      <Tick on={on} reduce={reduce} />
                    </button>
                  );
                })}
              </div>
              <div className="mt-10 flex items-center justify-between gap-3">
                {index > 0 ? (
                  <button
                    type="button"
                    onClick={() => setIndex(index - 1)}
                    className={`inline-flex min-h-[48px] items-center gap-2 rounded-input px-3 text-base font-medium text-ink-2 hover:text-ink ${BUTTON_FOCUS}`}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={!answer}
                  onClick={() => setIndex(index + 1)}
                  className={`inline-flex min-h-[52px] items-center gap-2 rounded-input bg-accent px-6 text-base font-medium text-accent-ink transition-[transform,background-color] duration-[150ms] hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 ${BUTTON_FOCUS}`}
                >
                  {index === TOTAL - 1 ? "See my profile" : "Continue"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          )}

          {isResult && (
            <motion.section key="result" initial={slide} animate={{ opacity: 1, x: 0 }} exit={leave} transition={transition} aria-labelledby="result-title">
              <p className="text-base font-medium text-accent">You are</p>
              <h1
                id="result-title"
                className="mt-3 font-display text-[clamp(2.4rem,7vw,4.75rem)] font-semibold leading-[1] tracking-[-0.03em] text-balance"
              >
                {result.title}
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">{result.description}</p>
              <dl className="mt-12 grid gap-10 border-t border-rule-strong pt-10 sm:grid-cols-2">
                <div>
                  <dd className={`${BIG_NUM} m-0 text-[clamp(3.5rem,11vw,6rem)]`}>{result.horizon}</dd>
                  <dt className="mt-3 text-sm text-ink-2">Recommended horizon</dt>
                </div>
                <div>
                  <dd className="m-0 font-display text-xl font-semibold leading-snug tracking-tight">{result.suggestedAllocation}</dd>
                  <dt className="mt-3 text-sm text-ink-2">Target asset allocation</dt>
                  <dd className="m-0 mt-5 text-base text-ink">{result.drawdownGuidance}</dd>
                </div>
              </dl>
              {saveError && (
                <p role="alert" className="mt-8 text-sm text-loss">
                  {saveError}
                </p>
              )}
              <div className="mt-12 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIndex(TOTAL - 1)}
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-input px-3 text-base font-medium text-ink-2 hover:text-ink ${BUTTON_FOCUS}`}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={finish}
                  disabled={saving}
                  className={`inline-flex min-h-[52px] items-center gap-2 rounded-input bg-accent px-6 text-base font-medium text-accent-ink transition-[transform,background-color] duration-[150ms] hover:bg-accent-hover active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${BUTTON_FOCUS}`}
                >
                  {saving ? "Saving…" : "Enter QuantNiti"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <footer className="mx-auto w-full max-w-3xl px-6 pb-8 sm:px-8">
        <p className="text-sm text-ink-muted">Your risk persona is advisory and can be updated anytime in the Grow tab.</p>
      </footer>
    </div>
  );
};
