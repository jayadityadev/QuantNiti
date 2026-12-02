# Issue 02: Phase A Foundation & Phase B Page Batches

Status: Completed

## Phase A — Cobalt Design System & App Shell (Batch 0)
- Generated locked `design.md` (`Cobalt`, `modern-minimal`, `app screen`, `restrained`, `light+dark`).
- Added OKLCH channel tokens (`src/frontend/tokens.css`), floor CSS (`src/frontend/base.css`), Tailwind CSS-variable opacity channels + legacy test aliases (`tailwind.config.js`), font links (`index.html`), and `src/frontend/vite-env.d.ts`.
- Revamped core UI primitives (`GlassCard`, `PrimaryButton`, `GhostButton`, `ChipButton`, `SegmentedControl`, `ModalSheet` with `createPortal` + `--color-scrim`, `ProgressBar`, `RegimeBadge`, `LearnChip`, `ErrorBoundary`, `transitions`) and layout chrome (`AppShell`, `Header`, `DesktopSidebar`, `BottomNav`, `IOSInstallBanner`).
- Fixed base-path asset URL (`${import.meta.env.BASE_URL}icon.svg`), `#/landing` chrome isolation, and desktop FAB hiding (`md:hidden`).

## Phase B — Parallel Page Batches (Batches 1–5)
- **Batch 1 (`HomePage`, `LandingPage`, `OnboardingHero`, `AuthModal`):** Asymmetric 12-col desktop workspace (`MarketPulse`, `RegimeRadar`, `AdaptiveHomeCard`, `TopRecommendations`), crisp step onboarding and modal auth.
- **Batch 2 (`ExplorePage`, `StockCard`, `StockProfileModal`):** Widened desktop workspace (`max-w-7xl`), horizontal sector/horizon filters, flat Cobalt stock cards, type-guarded `/api/explore/stocks` parsing.
- **Batch 3 (`LearnPage`, `LearningHub`, `StrategyShootout`, `VideoFacades`):** 12-col split layout (`lg:col-span-5` + `lg:col-span-7`) eliminating horizontal compression, verified learning chips and shootout table.
- **Batch 4 (`GrowPage`, `Step1Capital`–`Step5DeepDive`, `AllocationDonut`, `CompoundingVisualizer`):** Explicit `Step X of 3` progress indicators, full ESG/regime labels, reactive `[theme]` Chart.js palette updates via `useEffect`.
- **Batch 5 (`PortfolioPage`, `PortfolioHeroCard`, `HoldingsTable`, `CompoundingTrajectoryChart`, `ProToolsBacktester`, `NitiBotModal`, `NotificationDrawer`, remaining modals):** Responsive 2x2 hero KPIs without overlap, signed `-₹...` / `Alpha (Ann)` formatting, flexible wrapping portfolio switcher, 3-column mobile `HoldingsTable`, reactive `[isDark]` Chart.js palette updates, and `apiUrl(...)` consistency.
