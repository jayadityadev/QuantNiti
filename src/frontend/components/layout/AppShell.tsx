import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { personaFrom, revalidateSession } from "../../services/authSession";
import { savePersona } from "../../api/endpoints";
import { LandingPage } from "../../pages/LandingPage";
import { AsyncState } from "../ui/AsyncState";
import { LandingOnly, NeedsOnboarding, RequireOnboarded, SignedOutOnly } from "./routeGuards";

// The landing page is the only screen in the first download; every other page loads when its route is visited
const LoginPage = lazy(() => import("../../pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import("../../pages/SignupPage").then((m) => ({ default: m.SignupPage })));
const OnboardingPage = lazy(() => import("../../pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage })));
const AppLayout = lazy(() => import("./AppLayout").then((m) => ({ default: m.AppLayout })));

/** Public pages (landing, log in, sign up, quiz) on their own layouts; everything else is the app. */
export function AppShell() {
  // Once per load: confirm a stored session is still valid, refreshing or dropping it
  useEffect(() => {
    const { token, refreshToken, user } = useAppStore.getState();
    if (!token || !user) return;
    const stored = { accessToken: token, refreshToken, user };
    revalidateSession(stored).then(({ session, persona }) => {
      const state = useAppStore.getState();
      // Signed out, or someone else signed in, while the server was being asked
      if (state.user?.id !== user.id) return;
      if (!session) {
        state.logout();
        return;
      }
      if (session !== stored) state.setSession(session);
      if (persona) {
        // The account's saved persona wins over what this device remembered
        state.setRiskPersona(persona);
        state.setIsOnboarded(true);
      } else if (persona === null && state.isOnboarded) {
        // Onboarded before personas were stored on the server: save the one this device holds
        const local = personaFrom(state.riskPersona);
        if (local) savePersona(local).catch(() => undefined);
      }
    });
  }, []);

  return (
    <Suspense fallback={<AsyncState loading error={null} />}>
      <Routes>
        <Route path="/" element={<LandingOnly><LandingPage /></LandingOnly>} />
        <Route path="/landing" element={<Navigate to="/" replace />} />
        <Route path="/login" element={<SignedOutOnly><LoginPage /></SignedOutOnly>} />
        <Route path="/signup" element={<SignedOutOnly><SignupPage /></SignedOutOnly>} />
        <Route path="/onboarding" element={<NeedsOnboarding><OnboardingPage /></NeedsOnboarding>} />
        <Route path="/*" element={<RequireOnboarded><AppLayout /></RequireOnboarded>} />
      </Routes>
    </Suspense>
  );
}
