import { useNavigate } from "react-router-dom";
import { OnboardingHero } from "../components/onboarding/OnboardingHero";

export function OnboardingPage() {
  const navigate = useNavigate();
  return <OnboardingHero onComplete={() => navigate("/home", { replace: true })} />;
}
