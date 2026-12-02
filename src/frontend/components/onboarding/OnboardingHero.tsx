import React, { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  TrendingUp,
  ShieldCheck,
  Target,
  ArrowRight,
  ChevronLeft,
  CheckCircle2,
  Sliders,
  Sparkles,
} from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { GlassCard } from "../ui/GlassCard";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import { ProgressBar } from "../ui/ProgressBar";
import { AuthModal } from "../auth/AuthModal";
import { QUIZ_QUESTIONS, calculatePersonaResult } from "./personaScoring";
import { QuizAnswers, PersonaResult } from "./types";

export interface OnboardingHeroProps {
  onComplete?: (result: PersonaResult) => void;
}

export const OnboardingHero: React.FC<OnboardingHeroProps> = ({ onComplete }) => {
  const shouldReduceMotion = useReducedMotion();
  const { setRiskPersona, setHorizon, setIsOnboarded } = useAppStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [questionIndex, setQuestionIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  const currentQuestion = QUIZ_QUESTIONS[questionIndex];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionId,
    }));
  };

  const handleNextQuestion = () => {
    if (questionIndex < QUIZ_QUESTIONS.length - 1) {
      setQuestionIndex((prev) => prev + 1);
    } else {
      setStep(3);
    }
  };

  const handlePrevQuestion = () => {
    if (questionIndex > 0) {
      setQuestionIndex((prev) => prev - 1);
    } else {
      setStep(1);
    }
  };

  const personaResult = calculatePersonaResult(answers);

  const handleFinishOnboarding = () => {
    setRiskPersona(personaResult.riskPersona);
    setHorizon(personaResult.horizon);
    setIsOnboarded(true);
    onComplete?.(personaResult);
  };

  // Motion transitions
  const stepTransition = shouldReduceMotion
    ? { duration: 0.05 }
    : { duration: 0.22, ease: [0.16, 1, 0.3, 1] as const };

  const contentVariants = {
    initial: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -20 },
  };

  return (
    <div
      data-testid="onboarding-hero"
      className="fixed inset-0 z-50 overflow-y-auto flex flex-col justify-between bg-paper text-ink"
    >
      {/* Top Header / Progress Bar */}
      <div className="w-full max-w-[520px] mx-auto px-6 pt-6 pb-2">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-input bg-accent text-accent-ink flex items-center justify-center shadow-card">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-display font-semibold tracking-tight text-ink text-base">
              QuantNiti
            </span>
          </div>
          <span className="font-body text-xs font-medium text-accent">
            Step <span className="font-mono font-tabular">{step}</span> of{" "}
            <span className="font-mono font-tabular">3</span>
          </span>
        </div>

        <ProgressBar totalSteps={3} currentStep={step} />
      </div>

      {/* Main Step Container */}
      <div className="w-full max-w-[520px] mx-auto px-6 py-4 flex-1 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {/* STEP 1: Welcome Splash */}
          {step === 1 && (
            <motion.div
              key="step-1"
              variants={contentVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={stepTransition}
              className="flex flex-col items-center text-center space-y-6 my-auto"
            >
              {/* Hero Badge */}
              <motion.div
                initial={shouldReduceMotion ? false : { scale: 0.88, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={stepTransition}
                className="w-16 h-16 rounded-card bg-accent text-accent-ink flex items-center justify-center shadow-card"
              >
                <TrendingUp className="w-8 h-8" />
              </motion.div>

              {/* Headings */}
              <div className="space-y-3">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                  Intelligent investing, made simple
                </h1>
                <p className="font-body text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
                  AI-driven portfolio intelligence for Indian retail investors. Quantitative asset allocation,
                  regime-aware risk guardrails, and automated compounding defense.
                </p>
              </div>

              {/* Value Highlights */}
              <div className="w-full grid grid-cols-1 gap-2.5 pt-2 text-left">
                <GlassCard className="p-3.5 flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-profit shrink-0" />
                  <div className="font-body text-xs">
                    <p className="font-semibold text-ink">Regime-adaptive guardrails</p>
                    <p className="text-ink-muted">
                      Protects your capital across bull, bear, and sideways regimes.
                    </p>
                  </div>
                </GlassCard>

                <GlassCard className="p-3.5 flex items-center gap-3">
                  <Target className="w-5 h-5 text-accent shrink-0" />
                  <div className="font-body text-xs">
                    <p className="font-semibold text-ink">Personalized persona calibrations</p>
                    <p className="text-ink-muted">
                      Tailored risk tolerance and compounding horizons.
                    </p>
                  </div>
                </GlassCard>
              </div>

              {/* CTA Button */}
              <div className="w-full pt-4">
                <p className="sr-only">Begin onboarding questionnaire</p>
                <PrimaryButton
                  fullWidth
                  onClick={() => setStep(2)}
                  icon={<ArrowRight className="w-4 h-4" />}
                >
                  Get started
                </PrimaryButton>
                {/* Returning users sign in here; success marks them onboarded */}
                <button
                  type="button"
                  onClick={() => setIsAuthOpen(true)}
                  className="mt-3 font-body text-xs text-ink-muted hover:text-ink underline rounded-input px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Already have an account? Sign in
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: Persona Quiz */}
          {step === 2 && currentQuestion && (
            <motion.div
              key={`question-${questionIndex}`}
              variants={contentVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={stepTransition}
              className="flex flex-col space-y-6 my-auto"
            >
              {/* Question Meta & Prompt */}
              <div className="space-y-2">
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center justify-between font-body text-xs font-medium text-accent"
                >
                  <span>{currentQuestion.title}</span>
                  <span>
                    Question <span className="font-mono font-tabular">{questionIndex + 1}</span> of{" "}
                    <span className="font-mono font-tabular">{QUIZ_QUESTIONS.length}</span>
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-ink tracking-tight leading-snug">
                  {currentQuestion.prompt}
                </h2>
              </div>

              {/* Option Cards */}
              <div className="space-y-3">
                {currentQuestion.options.map((option) => {
                  const isSelected = currentAnswer === option.id;
                  return (
                    <motion.button
                      key={option.id}
                      type="button"
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                      onClick={() => handleSelectOption(option.id)}
                      className={`w-full text-left p-4 rounded-card border transition-colors duration-150 flex items-start justify-between gap-3 active:bg-paper-2 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper focus-visible:outline-none ${
                        isSelected
                          ? "border-accent bg-accent-dim shadow-card"
                          : "border-rule bg-[var(--bg-card)] hover:border-rule-strong hover:bg-paper-2"
                      }`}
                    >
                      <div className="space-y-1 pr-2">
                        <p className="font-display font-semibold text-sm sm:text-base text-ink">
                          {option.title}
                        </p>
                        <p className="font-body text-xs text-ink-muted leading-relaxed">
                          {option.subtitle}
                        </p>
                      </div>

                      <div
                        className={`w-5 h-5 mt-0.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-rule bg-paper-2"
                        }`}
                      >
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-accent-ink" />}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Action Controls */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <GhostButton
                  onClick={handlePrevQuestion}
                  icon={<ChevronLeft className="w-4 h-4" />}
                >
                  Back
                </GhostButton>

                <PrimaryButton
                  disabled={!currentAnswer}
                  onClick={handleNextQuestion}
                  icon={<ArrowRight className="w-4 h-4" />}
                >
                  {questionIndex === QUIZ_QUESTIONS.length - 1 ? "See My Profile" : "Continue"}
                </PrimaryButton>
              </div>
            </motion.div>
          )}

          {/* STEP 3: Personalized Result */}
          {step === 3 && (
            <motion.div
              key="step-3"
              variants={contentVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={stepTransition}
              className="flex flex-col items-center text-center space-y-6 my-auto"
            >
              {/* Badge Reveal */}
              <motion.div
                initial={shouldReduceMotion ? false : { scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={stepTransition}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-input bg-accent-dim border border-accent/25 text-accent font-body text-xs font-medium shadow-card"
              >
                <Sliders className="w-4 h-4 text-accent" />
                <span>Personalized profile</span>
              </motion.div>

              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold text-ink">
                  You’re a {personaResult.title}
                </h2>
                <p className="font-body text-sm text-ink-muted leading-relaxed max-w-sm mx-auto">
                  {personaResult.description}
                </p>
              </div>

              {/* Suggested Setup Card */}
              <GlassCard className="w-full p-4 space-y-3 text-left">
                <div className="flex justify-between items-center text-xs pb-2 border-b border-rule font-body">
                  <span className="text-ink-muted font-medium">Recommended horizon:</span>
                  <span className="font-mono font-tabular font-semibold text-accent">
                    {personaResult.horizon}
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="font-body text-xs text-ink-muted">Target asset allocation:</p>
                  <p className="font-body text-xs font-semibold text-ink">
                    {personaResult.suggestedAllocation}
                  </p>
                </div>
                <div className="font-body text-xs text-profit font-medium flex items-center gap-1.5 pt-1">
                  <ShieldCheck className="w-4 h-4 text-profit shrink-0" />
                  <span>{personaResult.drawdownGuidance}</span>
                </div>
              </GlassCard>

              {/* Finish CTA */}
              <div className="w-full pt-2">
                <PrimaryButton
                  fullWidth
                  onClick={handleFinishOnboarding}
                  icon={<ArrowRight className="w-4 h-4" />}
                >
                  Enter QuantNiti
                </PrimaryButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer reassurance */}
      <div className="w-full max-w-[520px] mx-auto px-6 pb-6 text-center">
        <p className="font-body text-xs text-ink-muted">
          Your risk persona is advisory and can be updated anytime in the Grow tab.
        </p>
      </div>
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
};
