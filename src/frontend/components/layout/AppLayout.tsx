import { lazy, Suspense } from "react";
import { useLocation, Routes, Route, Navigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Header } from "./Header";
import { BottomNav } from "./BottomNav";
import { DesktopSidebar } from "./DesktopSidebar";
import { useAccountPortfolios } from "../../hooks/useAccountPortfolios";
import { RegimeProvider } from "../../context/RegimeContext";
import { ModalRoot } from "../modals/ModalRoot";
import { IOSInstallBanner } from "../pwa/IOSInstallBanner";
import { AsyncState } from "../ui/AsyncState";
import { ErrorBoundary } from "../ui/ErrorBoundary";

// Each page loads when its route is first visited, so the chart code is not part of the first download
const HomePage = lazy(() => import("../../pages/HomePage").then((m) => ({ default: m.HomePage })));
const LearnPage = lazy(() => import("../../pages/LearnPage").then((m) => ({ default: m.LearnPage })));
const ExplorePage = lazy(() => import("../../pages/ExplorePage").then((m) => ({ default: m.ExplorePage })));
const GrowPage = lazy(() => import("../../pages/GrowPage").then((m) => ({ default: m.GrowPage })));
const PortfolioPage = lazy(() => import("../../pages/PortfolioPage").then((m) => ({ default: m.PortfolioPage })));
const ArchitecturePage = lazy(() => import("../../pages/ArchitecturePage").then((m) => ({ default: m.ArchitecturePage })));

/** The signed-in or guest app: sidebar, header, routed pages, bottom nav and modals. */
export function AppLayout() {
  useAccountPortfolios();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const pageVariants = {
    initial: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 },
    animate: shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 },
    exit: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 },
  };
  const pageTransition = shouldReduceMotion ? { duration: 0.08 } : { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <RegimeProvider>
      <div className="min-h-screen bg-paper text-ink flex w-full transition-colors duration-150">
        <DesktopSidebar />
        <div className="flex-1 flex flex-col min-h-screen w-full min-w-0 relative">
          <Header />
          <main className="flex-1 content-bottom-safe pb-28 md:pb-8 relative w-full">
            <div className="w-full max-w-[var(--container)] mx-auto min-h-full">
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
                    <Suspense fallback={<AsyncState loading error={null} />}>
                      <Routes location={location}>
                        <Route path="/home" element={<HomePage />} />
                        <Route path="/learn" element={<LearnPage />} />
                        <Route path="/explore" element={<ExplorePage />} />
                        <Route path="/grow" element={<GrowPage />} />
                        <Route path="/portfolio" element={<PortfolioPage />} />
                        <Route path="/architecture" element={<ArchitecturePage />} />
                        <Route path="*" element={<Navigate to="/home" replace />} />
                      </Routes>
                    </Suspense>
                  </ErrorBoundary>
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
          <div className="md:hidden">
            <BottomNav />
          </div>
          <ModalRoot />
          <IOSInstallBanner />
        </div>
      </div>
    </RegimeProvider>
  );
}
