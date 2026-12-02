import { useEffect } from "react";
import { useLocation, Routes, Route, Navigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Header } from "./Header";
import { BottomNav } from "./BottomNav";
import { DesktopSidebar } from "./DesktopSidebar";
import { useAppStore, NavTab } from "../../store/useAppStore";
import { abortRegistry } from "../../services/abortRegistry";
import { revalidateSession } from "../../services/authSession";
import { OnboardingHero } from "../onboarding/OnboardingHero";
import { LandingPage } from "../landing/LandingPage";
import { GrowPage } from "../grow/GrowPage";
import { HomePage } from "../../pages/HomePage";
import { LearnPage } from "../../pages/LearnPage";
import { ExplorePage } from "../../pages/ExplorePage";
import { ArchitecturePage } from "../../pages/ArchitecturePage";
import { PortfolioPage } from "../portfolio/PortfolioPage";
import { ModalRoot } from "../modals/ModalRoot";
import { IOSInstallBanner } from "../pwa/IOSInstallBanner";
import { ErrorBoundary } from "../ui/ErrorBoundary";

export function AppShell() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { activeTab, setActiveTab, clearActiveAsyncKeys, isOnboarded } = useAppStore();
  const isLandingRoute = location.pathname.toLowerCase() === "/landing";
  const isArchitectureRoute = location.pathname.toLowerCase() === "/architecture";

  // Once per load: confirm a stored session is still valid, refreshing or dropping it
  useEffect(() => {
    const { token, refreshToken, user, setSession } = useAppStore.getState();
    if (!token || !user) return;
    const stored = { accessToken: token, refreshToken, user };
    revalidateSession(stored).then((next) => {
      if (next !== stored) setSession(next);
    });
  }, []);

  useEffect(() => {
    abortRegistry.abortAll("tab-switch");
    clearActiveAsyncKeys?.();

    const rawPath = location.pathname.replace(/^\//, "").toLowerCase();
    const validTabs: NavTab[] = ["home", "learn", "explore", "grow", "portfolio", "architecture"];
    if (validTabs.includes(rawPath as NavTab)) {
      setActiveTab(rawPath as NavTab);
    }
  }, [location.pathname, setActiveTab, clearActiveAsyncKeys]);

  const pageVariants = {
    initial: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 },
    animate: shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 },
    exit: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 },
  };

  const pageTransition = shouldReduceMotion
    ? { duration: 0.08 }
    : { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <div className="min-h-screen bg-paper text-ink flex w-full transition-colors duration-150">
      {/* Full-screen Onboarding Overlay */}
      <AnimatePresence>
        {!isOnboarded && !isLandingRoute && !isArchitectureRoute && (
          <motion.div
            key="onboarding-overlay"
            initial={{ opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="fixed inset-0 z-50 overflow-hidden"
          >
            <OnboardingHero />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar (visible on md: and up, hidden on standalone /landing) */}
      {isOnboarded && !isLandingRoute && <DesktopSidebar />}

      {/* Main Column: Header + Content + Mobile Bottom Nav */}
      <div className="flex-1 flex flex-col min-h-screen w-full min-w-0 relative">
        {isOnboarded && !isLandingRoute && <Header />}

        <main
          className={`flex-1 ${
            isLandingRoute ? "" : "content-bottom-safe pb-28 md:pb-8"
          } relative w-full ${
            !isOnboarded && !isArchitectureRoute ? "invisible pointer-events-none" : ""
          }`}
          aria-hidden={!isOnboarded && !isArchitectureRoute}
        >
          <div className={`w-full ${isLandingRoute ? "" : "max-w-[var(--container)] mx-auto"} min-h-full`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={pageTransition}
                className="w-full h-full"
              >
                <ErrorBoundary>
                  <Routes location={location}>
                    <Route path="/home" element={<HomePage />} />
                    <Route path="/landing" element={<LandingPage />} />
                    <Route path="/learn" element={<LearnPage />} />
                    <Route path="/explore" element={<ExplorePage />} />
                    <Route path="/grow" element={<GrowPage />} />
                    <Route path="/portfolio" element={<PortfolioPage />} />
                    <Route path="/architecture" element={<ArchitecturePage />} />
                    <Route path="*" element={<Navigate to="/home" replace />} />
                  </Routes>
                </ErrorBoundary>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {isOnboarded && !isLandingRoute && (
          <div className="md:hidden">
            <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
          </div>
        )}

        {isOnboarded && !isLandingRoute && <ModalRoot />}

        {isOnboarded && !isLandingRoute && <IOSInstallBanner />}
      </div>
    </div>
  );
}
