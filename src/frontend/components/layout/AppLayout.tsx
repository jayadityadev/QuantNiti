import { useEffect } from "react";
import { useLocation, Routes, Route, Navigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Header } from "./Header";
import { BottomNav } from "./BottomNav";
import { DesktopSidebar } from "./DesktopSidebar";
import { useAppStore, NavTab } from "../../store/useAppStore";
import { RegimeProvider } from "../../context/RegimeContext";
import { abortRegistry } from "../../services/abortRegistry";
import { GrowPage } from "../grow/GrowPage";
import { HomePage } from "../../pages/HomePage";
import { LearnPage } from "../../pages/LearnPage";
import { ExplorePage } from "../../pages/ExplorePage";
import { ArchitecturePage } from "../../pages/ArchitecturePage";
import { PortfolioPage } from "../portfolio/PortfolioPage";
import { ModalRoot } from "../modals/ModalRoot";
import { IOSInstallBanner } from "../pwa/IOSInstallBanner";
import { ErrorBoundary } from "../ui/ErrorBoundary";

const VALID_TABS: NavTab[] = ["home", "learn", "explore", "grow", "portfolio", "architecture"];

/** The signed-in or guest app: sidebar, header, routed pages, bottom nav and modals. */
export function AppLayout() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { activeTab, setActiveTab, clearActiveAsyncKeys } = useAppStore();

  useEffect(() => {
    abortRegistry.abortAll("tab-switch");
    clearActiveAsyncKeys?.();

    const rawPath = location.pathname.replace(/^\//, "").toLowerCase();
    if (VALID_TABS.includes(rawPath as NavTab)) setActiveTab(rawPath as NavTab);
  }, [location.pathname, setActiveTab, clearActiveAsyncKeys]);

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
                    <Routes location={location}>
                      <Route path="/home" element={<HomePage />} />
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
          <div className="md:hidden">
            <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
          </div>
          <ModalRoot />
          <IOSInstallBanner />
        </div>
      </div>
    </RegimeProvider>
  );
}
