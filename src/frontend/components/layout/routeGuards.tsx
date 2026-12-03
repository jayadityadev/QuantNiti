import React from "react";
import { Navigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";

const Gate: React.FC<{ allow: boolean; otherwise: string; children: React.ReactNode }> = ({ allow, otherwise, children }) =>
  allow ? <>{children}</> : <Navigate to={otherwise} replace />;

/** Landing page: only for a visitor with no session who has not onboarded. Everyone else belongs in the app. */
export const LandingOnly: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isOnboarded = useAppStore((s) => s.isOnboarded);
  return <Gate allow={!isAuthenticated && !isOnboarded} otherwise="/home">{children}</Gate>;
};

/** Log in and sign up: closed to a signed-in user. A guest may still create an account. */
export const SignedOutOnly: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return <Gate allow={!isAuthenticated} otherwise="/home">{children}</Gate>;
};

/** The quiz: only until the visitor has onboarded. */
export const NeedsOnboarding: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnboarded = useAppStore((s) => s.isOnboarded);
  return <Gate allow={!isOnboarded} otherwise="/home">{children}</Gate>;
};

/** The app: needs onboarding done. Someone signed in finishes the quiz; a visitor with no session goes to the landing page. */
export const RequireOnboarded: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isOnboarded = useAppStore((s) => s.isOnboarded);
  return (
    <Gate allow={isOnboarded} otherwise={isAuthenticated ? "/onboarding" : "/"}>
      {children}
    </Gate>
  );
};
