# Issue 04: 12-Column Bento Grid Refactor (`HomePage` & `PortfolioPage`)

Status: Completed

## Changes
- `src/frontend/pages/HomePage.tsx`: Replaced 3 `lg:grid-cols-2` rows with an explicit `lg:grid-cols-12` Bento grid matching DOM order:
  - Tier 1: `MarketPulse` + `AdaptiveHomeCard` stacked in `lg:col-span-5` beside `RegimeRadar` (`lg:col-span-7`)
  - Tier 2: `TopRecommendations` (`lg:col-span-5`) beside `CompoundingVisualizer` (`lg:col-span-7`)
  - Tier 3: `LearningHub` (`lg:col-span-7`) beside `VideoFacades` (`lg:col-span-5`)
  - Tier 4: `Quant Mastery Lab` gateway (`lg:col-span-12`)
- `src/frontend/components/portfolio/PortfolioPage.tsx`, `DemoPortfolio.tsx`, `PortfolioHeroCard.tsx`, `CompoundingTrajectoryChart.tsx`: Refactored top summary section into a `lg:col-span-5` + `lg:col-span-7` Bento split (`h-full`, `flex flex-col justify-between`), and fixed active portfolio switcher pill Dark Mode contrast (`bg-ink text-paper shadow-card`).

## Verification
- `tsc --noEmit`: exit `0`
- `vite build`: exit `0` (`3.86s`)
- `sloplint --kept`: `0 FAIL, 0 REFLEX, 0 WARN` across 64 files (`links 6/6, fields 1/1, handlers 140/140, test hooks 27/27`)
- `vitest run`: `38/39` files, `159/160` tests passing (sole failure: pre-existing IST-hours assertion in `RiskProvenanceStatStrip.test.tsx:77`)
- Browser QA (`1440×900` Light/Dark & `390×844` Mobile): Flush Bento tier heights (`374.09px`, `394.65px`, `577.69px` on `#/home`; `484.68px` on `#/portfolio`), `0` console errors, `0` HTTP `4xx`/`5xx` errors.
