import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { Wand2 } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { ProgressBar } from "../components/ui/ProgressBar";
import { PrimaryButton } from "../components/ui/PrimaryButton";
import { AsyncState } from "../components/ui/AsyncState";
import { SummaryPills } from "../components/grow/SummaryPills";
import { Step1Capital } from "../components/grow/Step1Capital";
import { Step2Horizon } from "../components/grow/Step2Horizon";
import { Step3Persona } from "../components/grow/Step3Persona";
import { Step4ResultsOverview } from "../components/grow/Step4ResultsOverview";
import { Step5DeepDive } from "../components/grow/Step5DeepDive";
import { GrowSkeleton } from "../components/grow/GrowSkeleton";
import { GrowStepHeader } from "../components/grow/GrowStepHeader";
import { SlideDirection, StepSlide } from "../components/grow/StepSlide";
import { activatePortfolio, recommendBasket, savePersona } from "../api/endpoints";
import type { RiskPersona } from "../store/useAppStore";
import { useAction } from "../hooks/useAction";

export function GrowPage() {
  const navigate = useNavigate();
  const capital = useAppStore((s) => s.capital);
  const setCapital = useAppStore((s) => s.setCapital);
  const horizon = useAppStore((s) => s.horizon);
  const setHorizon = useAppStore((s) => s.setHorizon);
  const riskPersona = useAppStore((s) => s.riskPersona);
  const setRiskPersona = useAppStore((s) => s.setRiskPersona);
  const currentBasket = useAppStore((s) => s.currentBasket);
  const setCurrentBasket = useAppStore((s) => s.setCurrentBasket);
  const setPortfolios = useAppStore((s) => s.setPortfolios);
  const setActivePortfolioId = useAppStore((s) => s.setActivePortfolioId);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);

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
  // The persona chosen here is the account's persona too; the screen already shows it, so a failed save is not blocking
  const handlePersonaChange = (persona: RiskPersona) => {
    setRiskPersona(persona);
    if (isAuthenticated) savePersona(persona).catch(() => undefined);
  };
  const trackLabel = isAuthenticated ? undefined : "Sign up to track this basket";
  const isLoading = generation.loading;
  const error = generation.error ?? activation.error;

  // Guided flow state: 1 (Capital) -> 2 (Horizon) -> 3 (Persona) -> 4 (Results) -> 5 (Deep Dive)
  const [step, setStep] = useState<number>(activeBasket ? 4 : 1);
  const [slideDirection, setSlideDirection] = useState<SlideDirection>("forward");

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
    // Portfolios an account holds live on the server; a guest has no account to hold one
    if (!isAuthenticated) {
      navigate("/signup");
      return;
    }
    if (!activeBasket || activationPending.current) return;
    activationPending.current = true;
    const askingUserId = useAppStore.getState().user?.id;
    const portfolio = await activation.run(activeBasket.basket_id).finally(() => {
      activationPending.current = false;
    });
    if (!portfolio || useAppStore.getState().user?.id !== askingUserId) return;
    setPortfolios([portfolio, ...useAppStore.getState().portfolios.filter((p) => p.portfolio_id !== portfolio.portfolio_id)]);
    setActivePortfolioId(portfolio.portfolio_id);
    navigate("/portfolio");
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col min-h-full p-4 md:p-6 pb-24 space-y-5">
      <h1 className="sr-only">Grow Page</h1>
      {/* Top Header / Progress Area */}
      <div className="space-y-3">
        <GrowStepHeader step={step} onGoToStep={goToStep} />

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
              <StepSlide key="step-1" direction={slideDirection}>
                <Step1Capital
                  capital={capital}
                  onCapitalChange={setCapital}
                  onNext={() => goToStep(2)}
                />
              </StepSlide>
            )}

            {step === 2 && (
              <StepSlide key="step-2" direction={slideDirection}>
                <Step2Horizon
                  horizon={horizon}
                  onHorizonChange={setHorizon}
                  onNext={() => goToStep(3)}
                  onBack={() => goToStep(1)}
                />
              </StepSlide>
            )}

            {step === 3 && (
              <StepSlide key="step-3" direction={slideDirection} className="space-y-4">
                <Step3Persona
                  riskPersona={riskPersona}
                  onPersonaChange={handlePersonaChange}
                  onNext={handleGenerateBasket}
                  onBack={() => goToStep(2)}
                />
              </StepSlide>
            )}

            {step === 4 && activeBasket && (
              <StepSlide key="step-4" direction={slideDirection}>
                <Step4ResultsOverview
                  basket={activeBasket}
                  onTrackInPortfolio={handleTrackInPortfolio}
                  isTracking={activation.loading}
                  trackLabel={trackLabel}
                  onSeeDeepDive={() => goToStep(5)}
                  onBackToWizard={() => goToStep(1)}
                />
              </StepSlide>
            )}

            {step === 5 && activeBasket && (
              <StepSlide key="step-5" direction={slideDirection}>
                <Step5DeepDive
                  basket={activeBasket}
                  onBackToResults={() => goToStep(4)}
                  onTrackInPortfolio={handleTrackInPortfolio}
                  isTracking={activation.loading}
                  trackLabel={trackLabel}
                />
              </StepSlide>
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
          urgent
          compact
        />
      )}
    </div>
  );
}
