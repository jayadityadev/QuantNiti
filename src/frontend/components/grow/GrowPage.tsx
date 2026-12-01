import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Sparkles, Wand2 } from "lucide-react";
import { useAppStore, RiskPersona, TimeHorizon } from "../../store/useAppStore";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { ProgressBar } from "../ui/ProgressBar";
import { PrimaryButton } from "../ui/PrimaryButton";
import { SummaryPills } from "./SummaryPills";
import { Step1Capital } from "./Step1Capital";
import { Step2Horizon } from "./Step2Horizon";
import { Step3Persona } from "./Step3Persona";
import {
  Step4ResultsOverview,
  GrowBasketResponse,
  BasketHoldingRef,
} from "./Step4ResultsOverview";
import { Step5DeepDive } from "./Step5DeepDive";
import { GrowSkeleton } from "./GrowSkeleton";
import { apiUrl } from "../../config";

export interface ActivatedPortfolioPayload {
  portfolio_id: string;
  name: string;
  initial_capital: number;
  current_value: number;
  total_pnl: number;
  total_pnl_pct: number;
  day_pnl: number;
  day_pnl_pct: number;
  holdings: BasketHoldingRef[];
  risk_persona: RiskPersona;
  horizon: TimeHorizon;
  created_at: string;
}

function createFallbackPortfolio(
  basket: GrowBasketResponse,
  capital: number,
  horizon: TimeHorizon,
  riskPersona: RiskPersona
): ActivatedPortfolioPayload {
  const initialCapital = capital || 100000;
  return {
    portfolio_id: `port_${Date.now()}`,
    name: `AI Basket (${riskPersona})`,
    initial_capital: initialCapital,
    current_value: initialCapital,
    total_pnl: 0,
    total_pnl_pct: 0,
    day_pnl: 0,
    day_pnl_pct: 0,
    holdings: basket.holdings ?? [],
    risk_persona: riskPersona,
    horizon: horizon || "6M",
    created_at: new Date().toISOString(),
  };
}

export function GrowPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const {
    capital,
    setCapital,
    horizon,
    setHorizon,
    riskPersona,
    setRiskPersona,
    currentBasket,
    setCurrentBasket,
    setActiveTab,
    portfolios,
    setPortfolios,
    setActivePortfolioId,
    setActivePortfolio,
  } = useAppStore();

  const activeBasket: GrowBasketResponse | null = currentBasket ?? null;

  const { request, isLoading, error } = useAbortableRequest();

  // Guided flow state: 1 (Capital) -> 2 (Horizon) -> 3 (Persona) -> 4 (Results) -> 5 (Deep Dive)
  const [step, setStep] = useState<number>(activeBasket ? 4 : 1);
  const [slideDirection, setSlideDirection] = useState<"forward" | "backward">("forward");

  const goToStep = (nextStep: number) => {
    setSlideDirection(nextStep > step ? "forward" : "backward");
    setStep(nextStep);
  };

  const handleGenerateBasket = async () => {
    setSlideDirection("forward");
    try {
      const response = await request<GrowBasketResponse>(
        "basket-generation",
        apiUrl("/api/v1/grow/recommend"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            capital,
            horizon,
            risk_persona: riskPersona,
          }),
        }
      );

      if (response) {
        setCurrentBasket(response);
        setStep(4);
      }
    } catch (err) {
      console.error("Failed to generate AI basket:", err);
    }
  };

  const activateFallbackPortfolio = (basket: GrowBasketResponse) => {
    const fallbackPortfolio = createFallbackPortfolio(basket, capital, horizon, riskPersona);
    setPortfolios([fallbackPortfolio, ...portfolios]);
    setActivePortfolioId(fallbackPortfolio.portfolio_id);
    setActivePortfolio(fallbackPortfolio);
  };

  const handleTrackInPortfolio = async () => {
    if (activeBasket) {
      try {
        const response = await request<ActivatedPortfolioPayload>(
          "portfolio-activation",
          apiUrl("/api/v1/portfolios/activate"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              basket_id: activeBasket.basket_id,
              name: `AI Basket (${riskPersona})`,
              capital: capital || 100000,
              horizon: horizon || "6M",
              risk_persona: riskPersona,
            }),
          }
        );

        if (response && response.portfolio_id) {
          const updated = [
            response,
            ...portfolios.filter((p) => p.portfolio_id !== response.portfolio_id),
          ];
          setPortfolios(updated);
          setActivePortfolioId(response.portfolio_id);
          setActivePortfolio(response);
        } else {
          activateFallbackPortfolio(activeBasket);
        }
      } catch {
        activateFallbackPortfolio(activeBasket);
      }
    }
    setActiveTab("portfolio");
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
        <div className="p-3 rounded-input bg-loss-dim border border-loss/30 text-loss font-body text-xs">
          {error.message || "Failed to generate basket. Please retry."}
        </div>
      )}
    </div>
  );
}
