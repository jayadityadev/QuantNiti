import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { revalidateSession } from "../../services/authSession";
import { LandingPage } from "../landing/LandingPage";
import { LoginPage } from "../../pages/LoginPage";
import { SignupPage } from "../../pages/SignupPage";
import { OnboardingPage } from "../../pages/OnboardingPage";
import { AppLayout } from "./AppLayout";
import { LandingOnly, NeedsOnboarding, RequireOnboarded, SignedOutOnly } from "./routeGuards";

/** Public pages (landing, log in, sign up, quiz) on their own layouts; everything else is the app. */
export function AppShell() {
  // Once per load: confirm a stored session is still valid, refreshing or dropping it
  useEffect(() => {
    const { token, refreshToken, user, setSession } = useAppStore.getState();
    if (!token || !user) return;
    const stored = { accessToken: token, refreshToken, user };
    revalidateSession(stored).then((next) => {
      if (next !== stored) setSession(next);
    });
  }, []);

  return (
    <Routes>
      <Route path="/" element={<LandingOnly><LandingPage /></LandingOnly>} />
      <Route path="/landing" element={<Navigate to="/" replace />} />
      <Route path="/login" element={<SignedOutOnly><LoginPage /></SignedOutOnly>} />
      <Route path="/signup" element={<SignedOutOnly><SignupPage /></SignedOutOnly>} />
      <Route path="/onboarding" element={<NeedsOnboarding><OnboardingPage /></NeedsOnboarding>} />
      <Route path="/*" element={<RequireOnboarded><AppLayout /></RequireOnboarded>} />
    </Routes>
  );
}
