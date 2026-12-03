import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Sparkles, Wand2 } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { ProgressBar } from "../ui/ProgressBar";
import { PrimaryButton } from "../ui/PrimaryButton";
import { AsyncState } from "../ui/AsyncState";
import { SummaryPills } from "./SummaryPills";
import { Step1Capital } from "./Step1Capital";
import { Step2Horizon } from "./Step2Horizon";
import { Step3Persona } from "./Step3Persona";
import { Step4ResultsOverview } from "./Step4ResultsOverview";
import { Step5DeepDive } from "./Step5DeepDive";
import { GrowSkeleton } from "./GrowSkeleton";
import { activatePortfolio, recommendBasket } from "../../api/endpoints";
import { useAction } from "../../hooks/useAction";

export function GrowPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const capital = useAppStore((s) => s.capital);
  const setCapital = useAppStore((s) => s.setCapital);
  const horizon = useAppStore((s) => s.horizon);
  const setHorizon = useAppStore((s) => s.setHorizon);
  const riskPersona = useAppStore((s) => s.riskPersona);
  const setRiskPersona = useAppStore((s) => s.setRiskPersona);
  const currentBasket = useAppStore((s) => s.currentBasket);
  const setCurrentBasket = useAppStore((s) => s.setCurrentBasket);
  const portfolios = useAppStore((s) => s.portfolios);
  const setPortfolios = useAppStore((s) => s.setPortfolios);
  const setActivePortfolioId = useAppStore((s) => s.setActivePortfolioId);

  const activeBasket = currentBasket;

  const generation = useAction((_: void, signal) =>
    recommendBasket({ capital, horizon, risk_persona: riskPersona }, signal)
  );
  const activation = useAction((basketId: string, signal) =>
    activatePortfolio(
      { basket_id: basketId, name: `AI Basket (${riskPersona})`, capital, horizon, risk_persona: riskPersona },
      signal
    )
  );
  const isLoading = generation.loading;
  const error = generation.error ?? activation.error;

  // Guided flow state: 1 (Capital) -> 2 (Horizon) -> 3 (Persona) -> 4 (Results) -> 5 (Deep Dive)
  const [step, setStep] = useState<number>(activeBasket ? 4 : 1);
  const [slideDirection, setSlideDirection] = useState<"forward" | "backward">("forward");

  const goToStep = (nextStep: number) => {
    setSlideDirection(nextStep > step ? "forward" : "backward");
    setStep(nextStep);
  };

  const handleGenerateBasket = async () => {
    setSlideDirection("forward");
    const basket = await generation.run();
    if (basket) {
      setCurrentBasket(basket);
      setStep(4);
    }
  };

  // The server creates a portfolio per call, so a second press while one is pending must not send another
  const activationPending = useRef(false);
  const handleTrackInPortfolio = async () => {
    if (!activeBasket || activationPending.current) return;
    activationPending.current = true;
    const portfolio = await activation.run(activeBasket.basket_id).finally(() => {
      activationPending.current = false;
    });
    if (!portfolio) return;
    setPortfolios([portfolio, ...portfolios.filter((p) => p.portfolio_id !== portfolio.portfolio_id)]);
    setActivePortfolioId(portfolio.portfolio_id);
    navigate("/portfolio");
  };

  // Motion variants for horizontal slide
  const slideVariants = {
    enter: (direction: string) => ({
      x: shouldReduceMotion ? 0 : direction === "forward" ? 24 : -24,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (direction: string) => ({
      x: shouldReduceMotion ? 0 : direction === "forward" ? -24 : 24,
      opacity: 0,
    }),
  };

  const slideTransition = shouldReduceMotion
    ? { duration: 0.1 }
    : { type: "spring" as const, stiffness: 320, damping: 28 };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col min-h-full p-4 md:p-6 pb-24 space-y-5">
      <h1 className="sr-only">Grow Page</h1>
      {/* Top Header / Progress Area */}
      <div className="space-y-3">
        {/* Step indicator & Results toggle */}
        <div className="flex items-center justify-between gap-2 text-xs font-display font-medium">
          <span className="text-accent flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
            <span>
              Grow •{" "}
              {step <= 3 ? (
                <>
                  Wizard step <span className="font-mono font-tabular">{step}</span> of{" "}
                  <span className="font-mono font-tabular">3</span>
                </>
              ) : step === 4 ? (
                "Results overview"
              ) : (
                "Deep dive"
              )}
            </span>
          </span>

          {step >= 4 && (
            <div className="flex items-center gap-1 bg-paper-3 border border-rule rounded-full p-0.5 text-xs">
              <button
                type="button"
                onClick={() => goToStep(4)}
                className={`px-3 py-1 rounded-full font-display font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
                  step === 4
                    ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => goToStep(5)}
                className={`px-3 py-1 rounded-full font-display font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
                  step === 5
                    ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Deep Dive
              </button>
            </div>
          )}
        </div>

        {/* Cohesive Cobalt Segmented Progress Bar */}
        <ProgressBar totalSteps={step <= 3 ? 3 : 5} currentStep={step} />

        {/* Collapsed summary pills for completed wizard steps */}
        <SummaryPills
          currentStep={step}
          capital={capital}
          horizon={horizon}
          riskPersona={riskPersona}
          onEditStep={goToStep}
        />
      </div>

      {/* Main Slideable Content */}
      <div className="relative min-h-[360px]">
        {isLoading ? (
          <GrowSkeleton />
        ) : (
          <AnimatePresence mode="wait" custom={slideDirection}>
            {step === 1 && (
              <motion.div
                key="step-1"
                custom={slideDirection}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={slideTransition}
              >
                <Step1Capital
                  capital={capital}
                  onCapitalChange={setCapital}
                  onNext={() => goToStep(2)}
                />
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                custom={slideDirection}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={slideTransition}
              >
                <Step2Horizon
                  horizon={horizon}
                  onHorizonChange={setHorizon}
                  onNext={() => goToStep(3)}
                  onBack={() => goToStep(1)}
                />
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                custom={slideDirection}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={slideTransition}
                className="space-y-4"
              >
                <Step3Persona
                  riskPersona={riskPersona}
                  onPersonaChange={setRiskPersona}
                  onNext={handleGenerateBasket}
                  onBack={() => goToStep(2)}
                />
              </motion.div>
            )}

            {step === 4 && activeBasket && (
              <motion.div
                key="step-4"
                custom={slideDirection}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={slideTransition}
              >
                <Step4ResultsOverview
                  basket={activeBasket}
                  onTrackInPortfolio={handleTrackInPortfolio}
                  isTracking={activation.loading}
                  onSeeDeepDive={() => goToStep(5)}
                  onBackToWizard={() => goToStep(1)}
                />
              </motion.div>
            )}

            {step === 5 && activeBasket && (
              <motion.div
                key="step-5"
                custom={slideDirection}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={slideTransition}
              >
                <Step5DeepDive
                  basket={activeBasket}
                  onBackToResults={() => goToStep(4)}
                  onTrackInPortfolio={handleTrackInPortfolio}
                  isTracking={activation.loading}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Sticky Bottom "Generate AI Basket" CTA for Step 3 */}
      {step === 3 && !isLoading && (
        <div className="sticky bottom-0 inset-x-0 pt-3 pb-2 bg-paper border-t border-rule -mx-4 px-4 md:-mx-6 md:px-6 z-20">
          <PrimaryButton
            fullWidth
            onClick={handleGenerateBasket}
            disabled={isLoading}
            loading={isLoading}
            icon={<Wand2 className="w-4 h-4" />}
          >
            Generate AI Basket
          </PrimaryButton>
        </div>
      )}

      {error && (
        <AsyncState
          loading={false}
          error={error}
          onRetry={generation.error ? handleGenerateBasket : handleTrackInPortfolio}
          compact
        />
      )}
    </div>
  );
}
