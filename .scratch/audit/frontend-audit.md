# QuantNiti frontend audit and restructure plan

Scope: `src/frontend`, `tests/frontend` and frontend config (`vite.config.ts`, `tailwind.config.js`, `tsconfig*.json`, `package.json`, `index.html`, `public/`, `capacitor.config.ts`) in worktree `.claude/worktrees/agent-a4f5d8382bc939630`, branch `feat/architecture-variant-b`.

All `file:line` references are to commit `2a953bd`, the clean tree when the audit started. While I worked, another engineer committed `78f50df` and began editing `AppShell.tsx`, `Header.tsx`, `useAppStore.ts`, `authSession.ts`, `OnboardingHero.tsx`, `ArchitecturePage.tsx` and `components/architecture/*`. They also deleted `AuthModal.tsx` and `landing/LandingPage.tsx` and added `AppLayout.tsx`, `routeGuards.tsx`, `pages/LoginPage.tsx`, `pages/SignupPage.tsx` and `pages/OnboardingPage.tsx`. Treat line numbers in those files as approximate and re-run the inventories in section 2 before executing a step.

Areas treated lightly because they are in flight: landing, architecture, auth, onboarding, AppShell/AppLayout routing, `services/authSession.ts`.

---

## 0. The ten findings that matter most

1. **When the API is slow or down, the app shows invented numbers as if they were real, in at least 14 places.** Examples:
   - NIFTY starts at ₹23,010.00 / +73.25 under a "Live" label (`MarketPulse.tsx:45-48`).
   - The regime defaults to BULL with a hardcoded Markov matrix and Hurst 0.52 (`RegimeRadar.tsx:125,222,268-296`).
   - Explore shows 10 made-up quotes with "Strong Buy" badges (`ExplorePage.tsx:26-197,228-250`), and that fake list is written into the shared store, so Home's "Top Regime Picks" shows it too.
   - Learn shows a made-up backtest table that names "RSI Mean Reversion" as the winner (`LearnPage.tsx:72-88,109,112`).
   - Grow invents −4 % / +8.2 % / +16.5 % projections when they are missing (`Step4ResultsOverview.tsx:145-163`). It also shows three invented named testimonials ("Arjun M. (Bengaluru)") with a 4.9 rating (`Step5DeepDive.tsx:49-80,338-340`) and invented ESG and benchmark figures (`Step5DeepDive.tsx:124-136`).
   - The stock profile fills missing fields with RSI 55, beta 1.00, alpha 3.5, vol 18 %, drawdown −12.5 % and ESG 75/70/75/80, and cites the source as "BRSR / CRISIL ESG / NSE Sustainability" (`StockProfileModal.tsx` render, 14 literals).
   - Notifications open with three fabricated alerts, one saying "Risk controls automatically activated" (`NotificationDrawer.tsx:47-75`).
   - A real portfolio gets invented beta 0.94, VaR −1.38 % and drift 0.8 % "in bounds" (`RiskProvenanceStatStrip.tsx:44-111`).
   - The Home portfolio card invents ₹420.5 day P&L, 0.8 % and alpha 2.8 (`AdaptiveHomeCard.tsx:35-41`).
   - The Header says "Bull market" while the Sidebar says "Sideways / Range" when no regime has loaded (`Header.tsx:51`, `DesktopSidebar.tsx:83`).

   The regime is only fetched by `RegimeRadar`, which only mounts on Home, so any deep link to another page shows both of these contradictory placeholders.
2. **There is no API layer.** I counted 27 network call sites in 17 files, using six different cancellation styles: a global `abortRegistry` keyed by string, `useAbortableRequest`, a local `AbortController` plus a ref guard, an `isCancelled` flag, an `isMounted` flag, and none at all. Endpoints mix `/api/...` and `/api/v1/...`. The backend mounts every router under both (`src/app/api/app.py:205-223`), so the "retry on /api/v1" fallbacks in `MarketPulse.tsx:66-80` and `RegimeRadar.tsx:98-111` call the same handler twice. The same stock list comes from two different endpoints (`TopRecommendations.tsx:40` `/api/v1/stocks/explore` and `ExplorePage.tsx:218` `/api/explore/stocks`). Nothing except auth sends `Authorization`, and nothing calls `/api/workspace/*`, the only routes that require a user (`routes/workspace.py`; 0 `Depends(...user)` in other route files). Portfolios are therefore device-local, not user data.
3. **Portfolios are mostly simulated on the client.**
   - "New Goal" builds a portfolio from `DEMO_HOLDINGS` with a hardcoded `pnl_1d = invested × 0.008` and regime `"BULL_TRENDING"`, which is not a backend enum value (`PortfolioPage.tsx:173-233`; the enum is in `models.py:103-106`).
   - "Apply rebalance" waits 600 ms and clears the banner without calling `/portfolio/{id}/rebalance/apply` (`PortfolioPage.tsx:250-268`).
   - Delete is local only, although `DELETE /portfolios/{id}` exists (`PortfolioPage.tsx:236-247`).
   - If activation fails, the app makes a `port_${Date.now()}` portfolio and tracks it as if it had been activated (`GrowPage.tsx:118-157`).
   - The order sheet and report card fall back to the demo portfolio (`ModalRoot.tsx:52-54`), so a user with no portfolio can copy a broker order sheet of demo holdings.
4. **Several navigation buttons do nothing.** `setActiveTab("grow")` is called without `navigate()` in three places: `PortfolioPage.tsx:347` (both "Build Your Own" buttons in DemoPortfolio), `PortfolioPage.tsx:391` (the Grow-wizard link in the create modal) and `ModalRoot.tsx:90` (the competitor modal CTA). Routes are driven by the URL, so the page stays put and the sidebar highlights two items (`DesktopSidebar.tsx:120-123`). The test at `tests/frontend/portfolio/PortfolioPage.test.tsx:27-33` asserts the store value, so it passes while the feature is broken. The header's "Toggle viewport" item calls a prop that nobody passes (`Header.tsx:224`, `AppShell.tsx:82`).
5. **The live-tick path has real bugs.**
   - `PortfolioPage`'s tick subscription captures `typedPortfolios` from the render that created it (deps at `:124`). Every tick therefore rebuilds portfolios from a stale snapshot, which drops earlier ticks and any edits.
   - Every tick calls `setPortfolios`, which runs `JSON.stringify` on all portfolios into localStorage (`useAppStore.ts:225-228`).
   - The compounding effect depends on `current_value` (`PortfolioPage.tsx:170`), so every tick POSTs `/api/portfolio/compounding` again.
   - `marketStream.connect()` runs on every Home or Portfolio mount and is never disconnected (`MarketPulse.tsx:115`, `PortfolioPage.tsx:119`). With the backend down it reconnects forever.
   - Every tick and every error writes `lastTickTimestamp` / `isResyncing` to the store. Eleven components subscribe to the whole store with `useAppStore()` and no selector, including `AppShell` and `Header`, so the shell re-renders on every tick.
   - The SSE URL skips `apiUrl()` (`marketStream.ts:28`). In the APK build (`VITE_API_URL` set in `.github/workflows/build-apk.yml`) the stream points at the WebView origin and can never connect.
6. **The store is a god object, and half of it is dead or duplicated.** `useAppStore.ts` (304 lines) has 29 state fields and 29 actions.
   - Never read: `theme`, `activeBacktest`, `charts`, `activeConceptKey`, `selectedStockSymbol` (written by two components, read by none) and `activeAsyncKeys` (written on every request, read by none).
   - `setUser` and `setToken` are never called.
   - The two wrapper hooks `store/uiStore.ts` and `store/portfolioStore.ts` have no importers.
   - `activeTab` duplicates the URL.
   - `activePortfolio` duplicates `portfolios.find(activePortfolioId)` and is only set by `GrowPage`, so the Home card goes stale or empty.
   - Theme exists twice (store plus `ThemeContext`). Only the context is used.
   - About 90 lines of hand-written localStorage load/save code reimplement `zustand/middleware` `persist`, which is already installed.
7. **The frontend's API types drift from the backend contract.** About 35 hand-written response types are spread over 17 component files. The domain types `Portfolio`/`PortfolioHolding` live inside the demo fixture file `components/portfolio/demoPortfolioData.ts`, under two names each (`:76-77`). `BenchmarkComparison` is defined twice with different meanings (`Step4ResultsOverview.tsx:53`, `demoPortfolioData.ts:24`), and there are three portfolio shapes (`PortfolioData`, `ActivatedPortfolioPayload`, `PortfolioSnapshot`). The components accept shapes the backend never sends: `assets`/`allocations`, `base_q50`/`base`, `BULL`/`bull` probability keys, `alert_id`/`alert_type`, a `{stocks: []}` wrapper. Pydantic declares these fields as required (`models.py:298-313`, `:109-113`, `:370-380`, `:849-864`). The uppercase keys exist because a test fixture uses them (`HomePage.test.tsx:12-13`).
8. **Dead dependencies and config.**
   - `clsx` and `tailwind-merge`: 0 importers.
   - `@capacitor/android`, `@capacitor/core` and `@capacitor/cli` (with `capacitor.config.ts` and the `cap:sync`/`cap:open` scripts) are unused. The Android project is a plain WebView app with no Capacitor dependency (`android/settings.gradle` includes only `:app`; `android/app/build.gradle:42-48`), and the CI APK build uses `scripts/build_apk.py`, not `cap sync`.
   - `puppeteer-core` (8.3 MB) is a runtime dependency used only by `.agents/skills/hallmark/scripts/*.mjs`, so the Docker image installs it (`Dockerfile:15`).
   - Six source files are unreachable from `main.tsx`.
   - Two modals are mounted but can never open: `ConceptDetailModal` (`"concept"`) and the lazily loaded `PortfolioReportCard` (`"reportCard"`). No code calls `openModal` with either name.
9. **The custom Vite plugin rewrites a tracked source file on every build.** `vite.config.ts:6-242` holds the whole service worker as a 190-line template string. On build it writes `src/app/static/sw.js`, which is tracked in git, with a new `Date.now()` cache version, so every production build dirties the repo. It precaches `/static/icons/*` and `/static/manifest.json`, but the built `index.html` links `/static/dist/icon-*.png` and `/static/dist/manifest.json`. Every icon and the manifest exist twice, in `public/` and `src/app/static/` (the files are byte-identical).
10. **The test suite is not a reliable safety net yet.**
    - One test fails on every NSE trading day because it depends on the wall clock: `RiskProvenanceStatStrip.test.tsx:75-78` expects `/NSE:/`, which only the CLOSED state prints (`marketClock.ts:155`).
    - `tsc --noEmit` does not type-check `tests/` (`tsconfig.json` `include: ["src/frontend"]`). Doing so gives 27 TS6133 unused-symbol errors.
    - Tests seed the store directly in 12 files (62 `setState`/`getState` calls) and assert class strings in 2. The Tailwind config keeps fake `emerald`/`rose`/`slate`/`rounded-3xl` aliases only so those class-string tests pass (`tailwind.config.js` comment "used in existing test assertions"; `SharedComponents.test.tsx:38,98`).
    - Nothing tests error, offline or empty states, and there are no route assertions.

---

## 1. Baseline (commit 2a953bd, clean tree, run with `nice -n 10`)

| Check | Command | Result | Time |
|---|---|---|---|
| Types (src only) | `npx --no-install tsc --noEmit` | exit 0, 0 errors | 2.3 s wall |
| Types incl. tests | scratch tsconfig extending root, `include` src + tests, `types: vitest/globals, jest-dom` | 27 × TS6133 (unused imports/vars) in 17 test files. At HEAD 78f50df there are also 3 × TS2307 from the in-flight deletion of `AuthModal`/`LandingPage` | — |
| Tests | `npx --no-install vitest run` | **42 files, 182 tests: 181 passed, 1 failed** (`RiskProvenanceStatStrip.test.tsx` "displays 5-state market clock provenance…", run at 01:01 IST on a Thursday). The log has 84 "not wrapped in act" warning lines | 8.3 s (collect 20.4 s CPU) |
| Build | `npx --no-install vite build --outDir <scratch>` | exit 0, 2042 modules | 1.7 s |

The suite has 182 tests, not the ~130 in the brief or the "132 tests / 31 suites" in `docs/ARCHITECTURE.md:207`. `ARCHITECTURE.md:205` also cites `tests/frontend/pwa/serviceWorker.test.ts`, which does not exist.

Treat the failing test as pre-existing and time-dependent: it passes only on weekends and NSE holidays. Step 0 pins the clock so that "green" means the same thing every day.

### Bundle composition (production build, no route splitting)

| Chunk | raw | gzip |
|---|---|---|
| `index` (all app code) | 342.3 kB | 82.6 kB |
| `vendor-react` | 181.0 kB | 59.6 kB |
| `vendor-charts` (chart.js + react-chartjs-2) | 175.3 kB | 61.3 kB |
| `vendor-motion` | 128.7 kB | 43.3 kB |
| `vendor-icons` | 34.5 kB | 7.4 kB |
| `PortfolioReportCard` (the only lazy chunk, and it never opens) | 5.0 kB | 1.4 kB |
| CSS | 53.0 kB | 10.3 kB |
| **JS total** | **866.8 kB** | **255.7 kB** |

The built `index.html` modulepreloads every vendor chunk, including charts, on every route. `manualChunks` plus eager imports means no page is code-split.

Share of the `index` chunk by source folder (from the sourcemap):

| Folder | Share |
|---|---|
| `components/explore` | 12.6 % |
| `pages` | 12.6 % |
| `components/grow` | 11.6 % |
| `components/home` | 11.4 % |
| `components/portfolio` | 11.0 % |
| `components/modals` | 9.7 % |
| `components/architecture` | 5.8 % |
| `components/layout` | 5.0 % |
| everything else | the rest |

Size of the code itself: 90 files and 16,347 lines in `src/frontend` at 2a953bd; 43 test files and 4,565 lines.

---

## 2. Dead code (with proof)

Method:
- An import-graph walk from `main.tsx` that resolves relative imports, the `@/` alias, CSS `@import` and dynamic `import()`. `index.html` loads only `/src/frontend/main.tsx`. The SW and PWA entry points are `public/*`, `src/app/static/*` and `main.tsx:12-23`.
- An export scan that counts, for every exported symbol, the src and test files that mention it.
- grep for each store field, CSS utility, Tailwind token and package.

`knip` and `ts-prune` are not installed and not in the npx cache. Running them would need a network install, so I did not. Dynamic and string-keyed usage checked:
- The modal names in `ModalRoot` are string keys. All `openModal(` call sites are listed below.
- Route paths are strings in `AppShell`.
- `PortfolioReportCard` is the only dynamic import.

### 2.1 Unreachable files (delete)

| File | Lines | Proof |
|---|---|---|
| `store/uiStore.ts` | 18 | Unreachable from `main.tsx`; `useUIStore` has 0 importers in src or tests |
| `store/portfolioStore.ts` | 20 | Unreachable; `usePortfolioStore` has 0 importers |
| `hooks/useAlertPolling.ts` | 43 | Unreachable; only `tests/frontend/unit/hooks/useAlertPolling.test.tsx` imports it. `NotificationDrawer.tsx:79-110` reimplements it inline |
| `utils/asyncGuards.ts` | 27 | Unreachable; only `tests/frontend/unit/asyncLifecycleIntegration.test.tsx` imports `createStaleGuard` |
| `components/architecture/StageIllustrations.tsx` | 159 | Unreachable; all 6 exports have 1 self-reference each. **In-flight area: tell the landing engineer, do not delete from this plan** |

### 2.2 Reachable but never used

| Item | Proof | Action |
|---|---|---|
| `components/ui/LearnChip.tsx` (30 lines) + `ui/index.ts:11` re-export | 0 importers outside `ui/` in src or tests | delete |
| `ui/transitions.ts`: `snappyTransition`, `smoothTransition`, `transitions` object | 0 src importers; only `SharedComponents.test.tsx:20-24` asserts `toBeDefined()` | delete them and those 5 assertions |
| `ConceptDetailModal.tsx` (116 lines) | Mounted in `ModalRoot.tsx:80`; nothing calls `openModal("concept")`. `LearningHub.tsx:102,258-300` has its own concept ModalSheet instead | **owner**: wire one of the two, delete the other |
| `PortfolioReportCard.tsx` (158 lines, the only lazy chunk) | Mounted in `ModalRoot.tsx:101-107`; nothing calls `openModal("reportCard")`. It matches the glossary's "Portfolio Report Card", so it was built and never wired | **owner**: add a button on Portfolio, or delete |
| `MarketPulse.isIndianMarketOpen` | Reimplements `utils/marketClock.ts` without holidays; exported, 0 external users | replace with `useMarketClock()` |
| `Header` props `onCompareClick`, `onInstallClick`, `onViewportToggle`, and the "Toggle viewport" menu item | `AppShell` renders `<Header />` with no props; the item calls `undefined` | delete the props and the item (the Header is in flight, so coordinate) |
| Store fields `theme`/`setTheme`, `activeBacktest`/setter, `charts`, `activeConceptKey`/setter, `setUser`, `setToken` | 0 reads outside `store/` (only the dead `uiStore` reads `theme`) | delete |
| Store `selectedStockSymbol` | Written by `ExplorePage.tsx:299,306` and `TopRecommendations.tsx:31`, read nowhere | delete with its writes |
| Store `activeAsyncKeys` + add/remove/clear | Written by `useAbortableRequest` and `AppShell`, read nowhere | delete in step 3 together with `useAbortableRequest` |
| `pwaService.getDeferredInstallPrompt`, `config.API_BASE_URL` export, `marketClock.getNextTradingDay`/`NSE_HOLIDAYS_YYYY_MM_DD` exports | Exported, only used internally or in tests | drop `export` only where tests don't need it (trivial) |
| About 60 exported `*Props` and response interfaces with no external importer | Export-scan list | **Not worth it**: harmless, and the API types move in step 2 anyway |

### 2.3 Dependencies (`package.json`)

| Package | Importers (src, tests, configs) | Action |
|---|---|---|
| `clsx` | 0 | remove |
| `tailwind-merge` | 0 | remove |
| `puppeteer-core` (runtime dep) | 0 in app; used by `.agents/skills/hallmark/scripts/{capture,picture,sloplint-render}.mjs` | move to `devDependencies` (keeps the skill working, drops it from the Docker runtime install) |
| `@capacitor/core`, `@capacitor/android` | 0 | remove, **owner confirm** (the brief lists Capacitor as part of the stack, but the Android build does not use it, see finding 8) |
| `@capacitor/cli` | only `capacitor.config.ts` type import | remove with `capacitor.config.ts` and scripts `cap:sync` and `cap:open` (same owner confirmation) |
| `chart.js`, `react-chartjs-2` | 2 files (`AllocationDonut`, `CompoundingTrajectoryChart`) | keep. Note that `StrategyShootout.tsx` (500 lines) hand-draws an SVG multi-line chart that chart.js already does (see 4.4) |
| `@types/node`, `autoprefixer` | used by `vite.config.ts` and `postcss.config.js` | keep |

### 2.4 CSS, Tailwind, assets, config

- **Tailwind aliases that exist only for tests:** `emerald.*`, `rose.*`, `slate.900`, `borderRadius.3xl` (remapped to the card radius), `squircle-*`. Used by `RegimeBadge.tsx:26,29`, `ChipButton.tsx:32` and `GlassCard.tsx:26`, and asserted by `SharedComponents.test.tsx:38,98`. design.md forbids `emerald-*`/`rose-*`/`slate-*`. Replace them with `text-profit`/`text-loss`/`bg-ink`/`rounded-card`, then fix the assertions and delete the aliases.
- **Tokens never used:** `surface.*`, `profit.hover`, `loss.hover`, `warning.dim`, `transitionTimingFunction.spring`.
- **Utilities never used** (`index.css:26-44`): `.pt-safe`, `.pb-safe`, `.pl-safe`, `.pr-safe`, `.mb-safe`. Also `.keep-motion` in `base.css:113-115` and `.figure` in `base.css:86`; the only `figure` hits are in in-flight `architecture/story*`.
- **`tokens.css`:** 118 custom properties, of which 57 are never read through `var(...)` anywhere in `src/frontend` or `tailwind.config.js`. Examples: all `--z-*`, `--text-*` except `--text-md`, `--space-*` except `--space-sm`/`--space-2xl`/`--space-3xl`, `--shadow-key*`, `--accent-primary`, `--bg-primary`. **Defer**: the in-flight landing work is actively consuming tokens, and design.md calls this file the source of truth generated by Hallmark. Prune once landing has merged.
- **Duplicate static assets:** `public/{favicon.svg,icon.svg,icon-192.png,icon-512.png,icon-maskable-*.png,manifest.json}` are byte-identical to `src/app/static/` and `src/app/static/icons/`. Keep one set (see step 11).
- **Stale config:**
  - `vite.config.ts:271` uses `as any` to sneak in the `test` block; use `defineConfig` from `vitest/config` instead.
  - `config.ts:12` and `main.tsx:12` use `(import.meta as any).env`, although `vite-env.d.ts` already types `import.meta.env`.
  - The `eslint-disable-next-line react-hooks/exhaustive-deps` at `LearnPage.tsx:121` refers to a linter the repo does not have (no ESLint config or dependency).

---

## 3. Duplication (DRY)

### 3.1 Fetch, error and cancellation code

Raw `fetch` call sites:
- `RegimeRadar` ×2
- `ExplorePage` ×1
- `StockProfileModal` ×2
- `StrategyShootout` ×1
- `ProToolsBacktester` ×1
- `LearnPage` ×1
- `PortfolioPage` ×1
- `NitiBotModal` ×1 (status)
- `Step5DeepDive` ×1
- `pwaService` ×2
- in-flight: `LandingPage` ×2, `AuthModal` ×1, `authSession` ×2

`useAbortableRequest` call sites:
- `MarketPulse` ×2
- `TopRecommendations` ×1
- `LearningHub` ×1
- `GrowPage` ×2
- `PortfolioPage` ×1
- `NitiBotModal` ×1
- `NotificationDrawer` ×1
- `WriteReviewModal` ×1

Plus SSE in `marketStream.ts`.

Each site repeats the same 10–25 lines: build URL → `res.ok` check → `json()` → `AbortError` swallow → `console.warn` or silent catch → setState fallback. Error text reaches users unformatted (`"HTTP error! status: 422"` via `useAbortableRequest.ts:61` → `WriteReviewModal.tsx:99-104`, `GrowPage.tsx:368`).

### 3.2 Formatting

`utils/formatters.ts` has `formatRupees`, `formatCompactRupees` (used only in tests) and `numberToIndianWords`. Only 6 files import it. Inline instead:
- 31 `toLocaleString(...)` calls in 12 files.
- 42 inline `x.toFixed(n)%` percent renderings.
- 19 `? "+" : ""` sign ternaries in 10 files.
- 13 `text-profit` / `text-loss` sign-colour ternaries.
- Lakh/crore compaction reimplemented in `CompoundingTrajectoryChart.tsx:242-243`.
- Times formatted three ways: `toLocaleTimeString("en-IN")` in MarketPulse, `[]` locale in NitiBot, `marketClock.istTimeStr`.

Bug on the way: `numberToIndianWords` uses `twoDigits` for crores, so any amount ≥ ₹100 Cr gives `undefined` words (`formatters.ts:99`).

### 3.3 Hardcoded data repeated across files

- **Investment universe, as four different lists:**
  - `ExplorePage.DEFAULT_STOCKS` (10, with prices)
  - `LearnPage.STRATEGY_STOCKS` (16)
  - `ProToolsBacktester.ASSETS` (6)
  - `demoPortfolioData.DEMO_HOLDINGS`
  - `LearnPage.tsx:172` also says "58 assets" next to a 16-item list.
  - The backend serves `/api/market/universe` (`routes/market.py`).
- **Regime vocabulary.** The backend enum is `"Low-Volatility Bull" | "High-Volatility Bear" | "Sideways Consolidation"` (`models.py:103-106`). The frontend uses `"BULL"`, `"BULL_TRENDING"`, `"Bull market"`, `"Bullish Momentum"`, `"Low-volatility bull"` and `"Sideways / Range"` across `RegimeRadar:125`, `NitiBotModal:98`, `PortfolioPage:222-223`, `demoPortfolioData:243-244`, `Header:51`, `StockProfileModal:274`, `Step4:172` and `DesktopSidebar:83`. Regime-to-colour mapping is done three times: `Header.tsx:54-59` (substring match), `RegimeBadge.tsx:25-29`, and `StockCard.tsx:35-60` (badge to "Strong Buy"/"Hold"/"Caution").
- **NSE holidays:** in `utils/marketClock.ts:26-84` (2025–2026 only; today is 2026-12-03, so from January 2027 every holiday counts as a trading day) and again in the backend at `src/app/core/market_clock.py`.
- **Compounding maths:** done on the client in `CompoundingVisualizer`, `CompetitorBenchmarkModal.tsx:65-67` (13 % hardcoded) and `demoPortfolioData.getDemoCompoundingTrajectory`, although ADR-0011 says computation is server-side. The visualizer is a teaching widget and the duplication is acceptable. The trajectory fallback is not (see 5.1).
- **Order sheet:** built client-side in `OrderSheetModal.tsx:38-50`, although `GET /portfolio/{id}/order-sheet` exists.

### 3.4 Duplicated type definitions that mirror backend models

There are about 35 response types in 17 files (full list from `grep interface|type`). They duplicate `src/app/core/models.py`:

| Frontend type(s) | Backend model(s) |
|---|---|
| `RegimeTelemetry`, `RegimeProbabilities`, `MarkovAnalysis` (RegimeRadar) | `CurrentRegimeResponse`, `RegimeProbabilities`, `MarkovTransitionStats` |
| `ExploreStockItem` (StockCard) and `ExploreStock` (TopRecommendations) | `ExploreStockSummary` |
| `StockIntelligenceProfile`, `HorizonForecastCone` (StockProfileModal) | same names |
| `GrowBasketResponse`, `GrowthProjections`, `GrowthTier`, `TrustCard`, `BenchmarkComparison` (Step4) | `BasketRecommendationResponse`, `BasketGrowthProjections`, `RupeeGrowthTier`, `TrustCardPillars`, `BenchmarkComparisonItem` |
| `PortfolioData`/`Portfolio`, `PortfolioHoldingItem`/`PortfolioHolding`, `BenchmarkComparison` (demoPortfolioData), `ActivatedPortfolioPayload` (GrowPage), `PortfolioSnapshot` (AdaptiveHomeCard) | `PortfolioState`, `PortfolioHolding`, `BenchmarkComparisonLive` |
| `BacktestComparisonResult` (LearnPage), `BacktestResult` (ProTools), `ShootoutResponse` (StrategyShootout) | `BacktestCompareResponse`, `BacktestResponse`, `ShootoutResponse` |
| `NotificationItem`, `RawAlertPayload` | `SmartAlert`, `SmartAlertsResponse` |
| `LiteracyCardItem` | `LiteracyCard` |
| `CompoundingTrajectoryData` | `CompoundingResponse` |

### 3.5 Copy-pasted UI

- **Card header:** an icon tile (`w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0`) plus `h3` and subtitle, 17 copies in 18 files.
- **Active chip or pill** (`bg-ink text-paper dark:bg-accent dark:text-accent-ink`): 11 inline copies in 7 files, although `ui/ChipButton` and `ui/SegmentedControl` exist. `GrowPage.tsx:207-231` and `OrderSheetModal.tsx:108-130` reimplement SegmentedControl.
- **Focus ring bundle** `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`: 67 copies, while `base.css:42-45` already sets a global `:focus-visible` outline. Leave it: it is a utility string, not a component.
- **Raw `<button>`:** 55, against `PrimaryButton`/`GhostButton` (22 and 8 users).
- **Gain/loss pill** (arrow + signed value + profit/loss colours): repeated in MarketPulse, StockCard, HoldingsTable, PortfolioHeroCard, AdaptiveHomeCard and StockProfileModal.
- **Motion step wrappers:** `GrowPage.tsx:254-346` repeats the same `motion.div` five times.
- **Two modal systems:** global `ModalRoot` with string keys, plus local `isOpen` state in `ExplorePage` (StockProfileModal), `PortfolioPage` (CreatePortfolioModal) and `LearningHub` (concept and video sheets). That is acceptable. The real duplicate is the concept modal: `LearningHub` local vs `ConceptDetailModal`.

---

## 4. Needless complexity (KISS)

### 4.1 Files over ~300 lines (excluding in-flight areas, listed separately)

| File | Lines | What it mixes |
|---|---|---|
| `explore/StockProfileModal.tsx` | 606 | 4 response types; two fetches with ref-based race guards; RSI/MACD labelling logic; 6 render sections (header, forecast cones, factor grid, ESG, reviews, CTA); 14 invented defaults |
| `explore/StrategyShootout.tsx` | 500 | 4 types; fetch; a hand-written SVG line chart (scales, paths, hover index, legend toggles), which chart.js already provides |
| `explore/ProToolsBacktester.tsx` | 498 | hardcoded universe/strategy lists; form state; fetch; equity-curve SVG; regime table; embeds StrategyShootout a second time |
| `grow/Step5DeepDive.tsx` | 429 | reviews fetch, fake testimonials, trust card, ESG, benchmarks, review CTA |
| `pages/ExplorePage.tsx` | 422 | 170 lines of fake data; fetch; a 30-line sector-synonym matcher (`:260-291`); grid; modal state |
| `home/LearningHub.tsx` | 404 | fallback cards; fetch into the global store; category filter in global store; progress; local concept modal; local video modal |
| `portfolio/PortfolioPage.tsx` | 395 | load; tick reducer (P&L maths); compounding fetch; local create/delete/rebalance simulation; selector; layout |
| `grow/GrowPage.tsx` | 373 | wizard state machine; 2 API calls; local fallback portfolio; 5 copies of the motion wrapper; inline segmented control |
| `grow/Step4ResultsOverview.tsx` | 360 | 7 contract types; invented projections; allocation list; trust card |
| `pages/LearnPage.tsx` | 324 | hardcoded universe; fetch with no cancellation (out-of-order responses can win on fast `select` changes); fake fallback; table |
| `portfolio/CompoundingTrajectoryChart.tsx` | 317 | chart config; acceptable |
| `portfolio/demoPortfolioData.ts` | 315 | domain types plus fixtures plus local compounding maths, three concerns in one file |
| `home/RegimeRadar.tsx` | 305 | fetch with fallback; 3 copy-pasted probability bars; hardcoded 3×3 matrix grid |
| `store/useAppStore.ts` | 304 | see 4.2 |

In-flight, not planned here:
- `pages/ArchitecturePage.tsx` 940
- `architecture/StoryIllustrations.tsx` 571
- `landing/LandingPage.tsx` 372
- `onboarding/OnboardingHero.tsx` 350

### 4.2 The store (`store/useAppStore.ts`), field by field

| Field(s) | Kind | Verdict |
|---|---|---|
| `activeTab`, `setActiveTab` | derived from URL | **Delete.** Derive from `useLocation()`/`NavLink`. It is also the cause of finding 4 |
| `theme`, `setTheme` | dead duplicate of `ThemeContext` | delete |
| `capital`, `horizon`, `riskPersona` (+ setters) | user preference / wizard input | keep (riskPersona persisted) |
| `activeRegime`, `setActiveRegime` | server state, shared by Header, Sidebar, Radar and NitiBot | keep as a shared cache, but load it once in the app layout, not from a Home widget |
| `currentBasket` | server result kept for the session | keep (Grow resume, NitiBot context) |
| `activePortfolioId` | UI selection, persisted | keep |
| `activePortfolio`, `setActivePortfolio` | duplicate derived state, only set by GrowPage | **delete**; derive with a selector |
| `portfolios`, `setPortfolios` | server state that is treated as device-local truth | keep for now; **owner decision** on server persistence (5.1) |
| `allExploreStocks` | server cache shared by 2 screens | keep, single loader |
| `literacyCards` | server cache shared by 2 screens | keep, single loader |
| `selectedLiteracyCategory` | local UI state | move to `useState` in LearningHub |
| `learnedConcepts` | user preference, persisted | keep |
| `selectedStockSymbol`, `activeBacktest`, `charts`, `activeConceptKey` | dead | delete |
| `activeAsyncKeys` + 3 actions | write-only | delete with `useAbortableRequest` |
| `nitibotSessionId` | per-load constant | keep (or a module constant) |
| `isOnboarded`, `user`, `token`, `refreshToken`, `isAuthenticated`, `setSession`, `logout` | session | keep. `isAuthenticated` should be derived from `token`. `setUser` and `setToken` are dead. In flight |
| `activeModal`, `modalPayload`, `openModal`, `closeModal` | UI | keep. `openModal` pushes a history entry that `closeModal` never pops (`useAppStore.ts:291-300`), so after closing a modal with ✕ the next Back press does nothing visible. Fix in step 9 |
| `lastTickTimestamp`, `isResyncing` | stream status | keep, but only read them through selectors (they change on every tick) |

Persistence:
- Five `load*` functions and seven `localStorage` writes (`:71-146`, `:185-289`) reimplement `zustand/middleware` `persist` with `partialize`, which is already installed.
- `setRiskPersona`/`setIsOnboarded` write without try/catch, while the loaders use try/catch.
- Moving to `persist` changes the storage keys; see the step 9 risk.

Whole-store subscriptions: `useAppStore()` with no selector appears 11 times at 2a953bd (AuthModal, LearningHub, DesktopSidebar, Header, NitiBotModal, AppShell, ConceptDetailModal, ModalRoot, GrowPage, PortfolioPage, ExplorePage, OnboardingHero). The new `routeGuards.tsx` adds 4 more. Every store write re-renders all of them, including on every tick.

### 4.3 Effects, abstractions, state

- **Async infrastructure built twice, used half.**
  - A global `AbortRegistry` class (81 lines) plus `useAbortableRequest` (91) plus `activeAsyncKeys` in the store plus `abortAll("tab-switch")` on every pathname change (`AppShell.tsx:39-48`, now `AppLayout.tsx:25-33`) plus `asyncGuards` (dead).
  - Because `abortAll` runs on every route change, it also kills requests made by components that stay mounted across routes, such as the globally mounted modals (NitiBot chat, notifications, review submit).
  - One `useApi` hook that aborts on unmount and on dependency change covers every real need.
- **Effects that should be derived values or event handlers:**
  - `AppShell` syncs `activeTab` from the URL.
  - `WriteReviewModal.tsx:44-50` resets form state on open (should key the modal).
  - `RegimeRadar.tsx:75-123` derives `isLoading` from `!activeRegime`.
- **Effect dependency bugs:**
  - `ExplorePage.tsx:245` reads `allExploreStocks` inside an effect that does not depend on it.
  - `PortfolioPage.tsx:53` is an empty-deps effect that reads `activePortfolioId`.
  - `PortfolioPage.tsx:124` subscribes to ticks with a stale closure (finding 5).
  - `PortfolioPage.tsx:170` depends on `current_value`, so it refetches on every tick.
  - `LearnPage.tsx:118-122` suppresses the exhaustive-deps rule.
  - `StrategyShootout.tsx:89-91` sets `isLoading=false` in `finally` even when aborted, and keeps the previous symbol's data when the next request fails.
- **Leaks:**
  - The SSE connection is never closed.
  - `WriteReviewModal.tsx:86` `setTimeout(...,1400)` and `OrderSheetModal.tsx:59` `setTimeout(...,1800)` are not cleared on unmount.
  - The NitiBot status fetch (`:54-67`) and Step5 reviews fetch (`:96-117`) cannot be cancelled.
  - Every `ModalSheet` adds a `window` keydown listener even when closed, and `ModalRoot` mounts 7 of them at all times.
- **Defensive code for impossible cases:**
  - `Step5DeepDive.tsx:96-117` wraps `fetch` in try/catch and checks `typeof requestPromise.then === "function"` ("Ignore synchronous fetch mock errors"), which is test scaffolding inside production code.
  - `marketStream.ts:43-45,63-65,88-91` wraps `useAppStore.getState()` in try/catch.
  - `abortRegistry.ts` has try/catch around `abort()`.
- **Over-generalised types:** `TimeHorizon = "1M"|"3M"|"6M"|"12M"|string` (`useAppStore.ts:5`) collapses to `string`. `RegimeBadge.MarketRegime` ends with `| string` too.

### 4.4 Custom code that reimplements an installed dependency

- **`StrategyShootout.tsx`** hand-builds a normalised multi-line SVG chart with hover and legend toggles, about 300 lines; `chart.js` `Line` (already bundled) does this. **Optional:** worth doing when the file is split (step 8), not on its own.
- **`useAppStore`** persistence duplicates zustand `persist` (4.2).
- **`useAlertPolling`** exists, and `NotificationDrawer` reimplements it inline (one of them goes; with `useApi` plus an interval, neither is needed).

### 4.5 The custom Vite plugin (`vite.config.ts:6-242`, `generatePwaServiceWorkerPlugin`)

What it does: on `closeBundle` (build only), it lists `src/app/static/dist/assets/*` and builds a precache list. The list combines those files with 12 fixed URLs, including the backend aliases `/app`, `/client` and `/vite` and the `/static/icons/*` copies. It then writes a complete service worker from a template string into **both** `src/app/static/sw.js` (tracked) and `dist/sw.js`, stamped with `Date.now()`. The SW does:
- network-first for `/api/*`, with a synthetic 503 JSON offline response;
- network-first for navigations, with cache and `offline.html` fallback;
- stale-while-revalidate for assets;
- push and notificationclick handlers.

Is it needed? A build-time asset list for precaching is needed for offline support (ADR-0008, ADR-0016 web push). The current form is the problem:
- **(a)** About 190 lines of JS live inside a TS config string, with no lint, types or tests.
- **(b)** It rewrites a tracked source file, so every build produces a git diff.
- **(c)** It precaches URLs the page does not use (`/static/icons/*`) and misses the ones it does use (`/static/dist/icon-*`, `/static/dist/manifest.json`).
- **(d)** It silently does nothing when the output dir is not `src/app/static/dist`. I relied on this to build safely into scratch.

**Recommendation (KISS):** keep a custom plugin (no new dependency), but make it about 25 lines:
- Move the SW body to a real file (`src/app/static/sw.template.js`, or `public/sw.js` with a `__PRECACHE__` placeholder).
- Have the plugin replace the placeholder with the asset list and a content hash instead of `Date.now()`, and write only into the output dir.
- Stop tracking `src/app/static/sw.js`, or have FastAPI serve `dist/sw.js`. This needs one line in `src/app/api/app.py:168-176`: **backend coordination**.

`vite-plugin-pwa` would also work, but it is a new dependency and is not needed for one precache list.

`vite.config.ts` also uses `defineConfig({...} as any)`. Importing `defineConfig` from `vitest/config` removes the cast.

### 4.6 Prop drilling and context

- **Prop drilling:** fine. Nothing passes props more than two levels.
- **Context:** `ThemeContext` is the only context and is appropriate. Its fallback branch, which returns no-op setters when the provider is missing (`ThemeContext.tsx:51-64`), hides a missing provider; throwing is simpler.

---

## 5. Correctness and robustness risks

### 5.1 Fake data shown as live (confirmed and extended)

The earlier DB audit's list is confirmed in full, and I found more. `LandingPage` is in flight: the new landing page must not reintroduce its NIFTY and regime fallbacks.

| # | Where | What the user sees when the API fails or a field is missing |
|---|---|---|
| 1 | `home/MarketPulse.tsx:45-48,64` | NIFTY ₹23,010.00 +73.25 (+0.32 %) labelled "Live" |
| 2 | `home/RegimeRadar.tsx:125,222-224,268-296` | Regime BULL, Hurst 0.52 "Random walk", full transition matrix. Shows the error text in the description but the fake badge and matrix above it |
| 3 | `pages/ExplorePage.tsx:26-197,228-250` | 10 invented quotes with "Strong Buy" badges, **written into the shared store** |
| 4 | `home/TopRecommendations.tsx` | Shows #3's fake list as "Top Regime Picks" if Explore was visited first, although its own comment `:48` says never to do this |
| 5 | `pages/LearnPage.tsx:72-88,106-113` | Invented 5-strategy backtest with a "Recommended trading stance" |
| 6 | `grow/GrowPage.tsx:37-58,118-157` | Activation failure creates a local portfolio presented as tracked |
| 7 | `grow/Step4ResultsOverview.tsx:145-163,172` | Projections −4 % / +8.2 % / +16.5 %; regime "Low-volatility bull" |
| 8 | `grow/Step5DeepDive.tsx:49-80,124-136,338-340` | Fabricated named testimonials, 4.9 ★ (3), ESG 78.4 "🟢 Strong ESG", benchmark returns 3.5/6.2/9.8 %. Conflicts with the glossary ("Review… _Avoid_: Unverified testimonial") and SEBI advertising rules |
| 9 | `explore/StockProfileModal.tsx` (render) | RSI 55, MACD 0, β 1.00, α 3.5, vol 18 %, DD −12.5 %, ESG 75/70/75/80 and a named data source |
| 10 | `modals/NotificationDrawer.tsx:47-75` | 3 fabricated alerts with relative timestamps |
| 11 | `portfolio/RiskProvenanceStatStrip.tsx:44-111` | β 0.94, VaR −1.38 %, top sector "Diversified 25 %", drift 0.8 % "in bounds" for **real** portfolios |
| 12 | `home/AdaptiveHomeCard.tsx:35-41` | Day P&L ₹420.5 / 0.8 %, alpha 2.8 % |
| 13 | `portfolio/PortfolioPage.tsx:156-162` | Local compounding trajectory, not labelled as an estimate |
| 14 | `portfolio/PortfolioPage.tsx:173-233,250-268` | Client-made portfolios with fake day P&L; simulated rebalance |
| 15 | `layout/Header.tsx:51,127-131` and `layout/DesktopSidebar.tsx:83,169-171` | Regime "Bull market" vs "Sideways / Range"; an unread-notifications dot and a green "Live" badge that are always on |
| 16 | `modals/ModalRoot.tsx:52-54` | Order sheet and report card fall back to demo holdings |
| 17 | `modals/NitiBotModal.tsx:98` | Sends regime `"BULL_TRENDING"` as context when unknown |
| 18 | `hooks/useMarketClock` + `Header` | "NSE Live" during market hours with no tick ever received (`marketClock.ts:166-187` only says STALE if a tick arrived and then stopped) |
| 19 | `home/LearningHub.tsx:39-84,115` | 4 bundled concept cards on failure. These are educational copy, not data: **owner** decides whether bundled content is acceptable, if labelled |

Not fake: the **Demo Portfolio** (`DemoPortfolio.tsx`, `demoPortfolioData.ts`) is a sanctioned concept in `CONTEXT.md` ("read-only… persistent 'This is a demo' banner"). Keep it, labelled and read-only.

**One pattern to replace them all.**

`api/client.ts` is one typed client:
- It builds the URL from `VITE_API_URL` with a single `/api` prefix. The backend mounts both, so the `/api/v1` mix can go.
- It adds `Authorization: Bearer <token>` from the store when a token exists.
- It sets JSON headers and parses JSON.
- It takes an `AbortSignal`.
- It normalises failures into one `ApiError { kind: "offline" | "http" | "parse" | "aborted"; status?; message; detail? }`. Offline comes from `navigator.onLine === false`, a `TypeError` from fetch, or the SW's synthetic `{offline:true}` 503. FastAPI `detail` is turned into a readable message.
- On a 401 it attempts the refresh already implemented in `authSession.revalidateSession` once, then logs out.

`useApi(fn, deps)` is one hook that returns `{ data, error, status: "loading" | "success" | "empty" | "error" | "offline", reload }` and aborts on unmount and dependency change.

`<AsyncState>` is one component that renders the skeleton, empty, error-with-retry and offline states, so no screen invents a number to fill a gap. Missing scalar fields render "—" through the shared formatter, never a literal.

### 5.2 Auth and server persistence

Only `authSession.ts:111-123` sends `Authorization`, and nothing calls `/api/workspace/*`. Combined with backend portfolio routes that have no user scoping (`GET /api/v1/portfolios` returns every portfolio in the DB to every visitor, and `PortfolioPage.tsx:41-52` loads it into the device's store), this is a cross-user data leak once more than one person uses the deployment.

Push subscriptions are sent with `user_id: "default_user"` (`pwaService.ts:111`). Fixing this needs backend work (scope portfolio routes or move them to workspace). Frontend side: send the token on every call (the client does this automatically) and use workspace endpoints once the owner decides (open question 1).

### 5.3 Type holes

- 32 `any` in src, 20 of them in `useAppStore.ts` (`activeRegime`, `currentBasket`, `activePortfolio`, `portfolios`, `allExploreStocks`, `literacyCards`, `user`, `modalPayload`, all `any`). Every consumer then casts (`as PortfolioData[]`, `as RegimeTelemetry`, `as ExploreStock[]`), so the compiler checks nothing at the boundary. Typing the store with `api/types.ts` fixes most of them.
- `pwaService.ts`: 5 × `any` (`deferredInstallPrompt`, `MSStream`, `standalone`, `applicationServerKey as any`).
- `useMarketClock.ts:7-8` selects with `(state: any)` for typed fields.
- 0 `@ts-ignore`, 0 non-null assertions, 0 `dangerouslySetInnerHTML`/`innerHTML`/`eval`.

### 5.4 Accessibility (repeating issues)

- **`ui/ModalSheet`, used by 12 modals:** `role="dialog" aria-modal` with no `aria-labelledby`, no initial focus, no focus trap and no focus restore on close. Escape works.
- **`BottomNav`:** `role="tablist"`/`role="tab"` on navigation buttons that call `navigate()`. It should be a `<nav>` of `NavLink`s with `aria-current="page"`; at the moment there is no href, middle-click or "open in new tab".
- **Header overflow menu:** `role="menu"` with no arrow-key handling. Use a plain disclosure (`aria-expanded`) and drop the menu roles.
- **Unlabelled inputs:** the Explore search input (`ExplorePage.tsx:349`, placeholder only) and the NitiBot input (`NitiBotModal.tsx:266`).
- **`ProToolsBacktester.tsx:109-112`:** a clickable `div` wrapping a `button` (nested interactive). Only 5 `aria-live`/`role=status|alert` regions exist in non-in-flight code, so loading and error messages are not announced.
- **Contrast and motion:** I did not test contrast. Motion has `prefers-reduced-motion` handling in `base.css:112-121` and through `useReducedMotion`.

### 5.5 Secrets, URLs, security

- No secrets in the frontend.
- The production URL appears only in comments (`config.ts:8,20`) and CI env.
- `NitiBotModal.tsx:118-120` tells end users to "verify GEMINI_API_KEY is configured", which leaks an operator detail.
- JWTs are stored in localStorage (`authSession.ts`). That is a standard trade-off (XSS-readable); note it, no change proposed.
- `capacitor.config.ts` enables `allowMixedContent`, `cleartext` and `webContentsDebuggingEnabled`, but it is unused (2.3).
- `src/app/static/QuantNiti-debug.apk` is committed into the static folder. That is backend/infra territory; flagged only.

---

## 6. Structure

### 6.1 Current layout and its inconsistencies

```
src/frontend/
  App.tsx, main.tsx, config.ts, index.css, base.css, tokens.css, vite-env.d.ts
  pages/        HomePage, LearnPage, ExplorePage, ArchitecturePage (+ in-flight Login/Signup/Onboarding)
  components/
    grow/       GrowPage.tsx  <- a page outside pages/
    portfolio/  PortfolioPage.tsx <- a page outside pages/; demoPortfolioData.ts holds the domain types
    landing/    LandingPage.tsx <- page (in flight)
    home/       LearningHub, VideoFacades <- also used by LearnPage
    explore/    StrategyShootout <- also used by LearnPage
    modals/     7 feature modals + ModalRoot
    onboarding/ personaScoring.ts, types.ts <- logic inside components/
    ui/         primitives + transitions.ts
    layout/, auth/, pwa/, architecture/
  services/     abortRegistry, authSession, marketStream, pwaService (stateful singletons)
  utils/        asyncGuards (dead), formatters, friction, marketClock (pure)
  hooks/        useAbortableRequest, useAlertPolling (dead), useMarketClock
  context/      ThemeContext (single file)
  store/        useAppStore + 2 dead wrappers
```

Problems that cause real cost:
- **(a)** Pages live in two places.
- **(b)** API contracts and data loading are scattered through components, with types defined inside fixture and component files.
- **(c)** The Learn screen is assembled from `home/` and `explore/` parts.
- **(d)** Dead files in `store/`, `hooks/` and `utils/`.

Not problems:
- `services/` (stateful) vs `utils/` (pure) is a reasonable split; keep it and write it down.
- `components/<feature>/` already works as feature folders.

### 6.2 Target structure (smallest change that removes the problems)

```
src/frontend/
  main.tsx, App.tsx, index.css, base.css, tokens.css, vite-env.d.ts
  api/                      NEW: the only place that knows about HTTP
    client.ts               apiFetch, ApiError, base URL (absorbs config.ts), auth header, 401 refresh
    types.ts                response/request types mirroring src/app/core/models.py (names = Pydantic names)
    endpoints.ts            one typed function per endpoint used (~22), e.g. getCurrentRegime(signal)
  hooks/
    useApi.ts               NEW: replaces useAbortableRequest
    useMarketClock.ts
  pages/                    every routed screen, and only routed screens, named *Page.tsx
    HomePage, ExplorePage, GrowPage (moved), PortfolioPage (moved), LearnPage, ArchitecturePage, Login/Signup/Onboarding (in flight)
  components/
    ui/                     primitives + NEW AsyncState, CardHeader (icon tile+title), ChangePill
    layout/  auth/  onboarding/  landing/  architecture/  pwa/   (unchanged)
    home/  explore/  grow/  portfolio/  modals/                 (feature parts, unchanged homes)
    learn/                  NEW: LearningHub, VideoFacades (moved from home/)
  services/                 authSession, marketStream, pwaService (abortRegistry deleted)
  utils/                    format.ts (renamed from formatters.ts and extended), friction, marketClock, regime.ts (NEW: enum→label/tone)
  context/ThemeContext.tsx
  store/useAppStore.ts      slimmed (section 4.2)
```

Conventions to write into AGENTS.md:
- Only `api/` calls `fetch`/`EventSource`.
- Components never define response types; they import from `api/types.ts`.
- No literal numbers stand in for data. A missing value renders "—" through `utils/format.ts`.
- Read the store only through selectors (`useAppStore(s => s.x)` or `useShallow`).
- `pages/` holds routed screens only.
- `services/` holds stateful singletons and `utils/` holds pure functions.
- One component per file, PascalCase; modules camelCase.
- Tests mock the network through one helper (`tests/frontend/support/mockApi.ts`), not by seeding the store.

Typed contracts, two options:
- **(a) Hand-write `api/types.ts`** from `models.py`, about 300 lines, covering only the models the UI uses. This is the default: no new tooling.
- **(b) Generate it from FastAPI's `/openapi.json`** with `openapi-typescript`, a devDependency and an `npm run gen:api` script. This removes drift permanently. **Owner decision** (new devDependency).

### 6.3 Move map (pure moves, last step)

| From | To |
|---|---|
| `components/grow/GrowPage.tsx` | `pages/GrowPage.tsx` |
| `components/portfolio/PortfolioPage.tsx` | `pages/PortfolioPage.tsx` |
| `components/home/LearningHub.tsx` | `components/learn/LearningHub.tsx` |
| `components/home/VideoFacades.tsx` | `components/learn/VideoFacades.tsx` |
| types in `components/portfolio/demoPortfolioData.ts` (`PortfolioData`, `PortfolioHoldingItem`, `BenchmarkComparison`, `CompoundingTrajectoryData`, `CompoundingYearlyPoint`) | `api/types.ts` (as `PortfolioState`, `PortfolioHolding`, `BenchmarkComparisonLive`, `CompoundingResponse`, `CompoundingYearlyPoint`); the file keeps only the fixtures |
| types in `Step4ResultsOverview.tsx`, `RegimeRadar.tsx`, `StockCard.tsx`, `TopRecommendations.tsx`, `StockProfileModal.tsx`, `StrategyShootout.tsx`, `ProToolsBacktester.tsx`, `LearnPage.tsx`, `LearningHub.tsx`, `NotificationDrawer.tsx`, `Step5DeepDive.tsx`, `WriteReviewModal.tsx`, `NitiBotModal.tsx`, `MarketPulse.tsx`, `GrowPage.tsx`, `AdaptiveHomeCard.tsx` | `api/types.ts` (done during step 2/3, not as a separate move) |
| `config.ts` | folded into `api/client.ts` |
| `utils/formatters.ts` | `utils/format.ts` (in step 7) |

Not moved, on purpose: `components/modals/*`, `components/ui/*`, `services/*`, `utils/*`, CSS files, `context/`. Moving them changes nothing but import paths.

---

## 7. Tests

What is covered: utils (friction, formatters, marketClock), services (abortRegistry, marketStream backoff, authSession), the store, layout (BottomNav, Header, AppShell), modals (NitiBot, OrderSheet, Notifications, the ModalsSuite of 6), portfolio components, Grow wizard and results, StrategyShootout, ExplorePage (search, filter, modal race), HomePage smoke tests, onboarding, PWA, and a 507-line full-app integration suite.

Tied to implementation details (will break on refactor; rewrite as behaviour tests when touched):
- **Store seeding instead of network mocks:** 12 files, 62 `setState`/`getState` calls. `HomePage.test.tsx:9-27` seeds the store with uppercase probability keys the backend never sends. `PortfolioPage.test.tsx:27-33` asserts `activeTab` instead of the route.
- **Class-string assertions:** `SharedComponents.test.tsx:29-38,98` (`rounded-3xl`, `bg-slate-900`) and `StrategyShootout.test.tsx`.
- **Trivial assertions:** `SharedComponents.test.tsx:20-24` (`transitions.* toBeDefined`).
- **Fake-data assertions:** `NotificationDrawer.test.tsx:19-30` asserts the fabricated seed alerts.
- **Accidental passes:** `HomePage.test.tsx:37-41` ("live NIFTY 50 data") passes on the hardcoded ₹23,010 because nothing mocks fetch.
- **URL substring matching** (`url.includes("/api/explore/stocks")`) in `ExplorePage.test.tsx`, `FullAppIntegration.test.tsx` and `GrowResults.test.tsx`. This keeps working if paths keep their `/api/<router>/...` shape; a shared `mockApi` helper removes the duplication.
- **Tests of internals that get deleted:** `abortRegistry.test.ts`, `useAbortableRequest.test.tsx`, `asyncLifecycleIntegration.test.tsx`, `useAlertPolling.test.tsx`. Delete them with their modules and replace them with `useApi` tests.

Missing around the risky paths:
- Any error, offline or empty state.
- That no invented number appears when the API fails (one parametrised test per screen).
- Navigation from CTAs (assert `location.pathname` or the rendered page).
- That the auth header is sent.
- 401 refresh then retry.
- Portfolio tick updates across several ticks (the stale-closure bug).
- No compounding refetch per tick.
- SSE disconnect on unmount.
- `numberToIndianWords` for ≥ ₹100 Cr.
- `marketClock` in January 2027.
- Pages with no test at all: `LearnPage`, `DesktopSidebar`, `AdaptiveHomeCard` (only through Home), `ProToolsBacktester` (only the toggle), and `Step5DeepDive`'s reviews.

Hygiene:
- The `RiskProvenanceStatStrip` wall-clock test.
- Tests are not type-checked (27 unused-symbol errors).
- 84 lines of act() warnings.

---

## 8. Ordered plan

Each step must leave `npx tsc --noEmit`, the tests type-check (from step 0) and `npx vitest run` green, and be committable alone. Re-run the step's grep before starting: the in-flight work is moving files.

- 🟢 = no user-visible change.
- 🟡 = user-visible change already decided by the owner's brief (honest states).
- 🔴 = needs the owner.

### Do now

**Step 0: Make the baseline trustworthy** (🟢, S, ~1 h)
- Pin the clock in `RiskProvenanceStatStrip.test.tsx` (`vi.useFakeTimers(); vi.setSystemTime(<a Saturday>)` or pass explicit `metrics`).
- Add `tsconfig.test.json` (extends root, includes `tests/frontend`, `types: ["vitest/globals", "@testing-library/jest-dom"]`) and a `typecheck` script running both. Fix the 27 unused imports in tests.
- `vite.config.ts`: `import { defineConfig } from "vitest/config"` and drop `as any`.
- Files: 1 test, 17 test files (imports only), `tsconfig.test.json`, `package.json` scripts, `vite.config.ts`.
- Verify: tsc ×2 green, vitest 182/182 on any day of the week.

**Step 1: Delete proven-dead code** (🟢, S–M, ~2 h)
- Delete:
  - `store/uiStore.ts`, `store/portfolioStore.ts`, `hooks/useAlertPolling.ts` + its test, `utils/asyncGuards.ts` + the `createStaleGuard` cases in `asyncLifecycleIntegration.test.tsx`
  - `ui/LearnChip.tsx` + its index export
  - the `snappyTransition`/`smoothTransition`/`transitions` exports + the 5 assertions
  - store fields `theme`/`setTheme`/`activeBacktest`/`setActiveBacktest`/`charts`/`activeConceptKey`/`setActiveConceptKey`/`selectedStockSymbol`/`setSelectedStockSymbol` (+ the 3 call sites)/`setUser`/`setToken` (confirm the in-flight branch has not started using them)
  - `MarketPulse.isIndianMarketOpen` → `useMarketClock().state === "LIVE"`
  - `package.json`: `clsx`, `tailwind-merge`; move `puppeteer-core` to devDependencies
  - Tailwind `surface`, `profit.hover`, `loss.hover`, `warning.dim`, `ease-spring`; `index.css` `.pt-safe/.pb-safe/.pl-safe/.pr-safe/.mb-safe`; `base.css` `.keep-motion`
  - Replace `emerald-*`/`rose-*`/`slate-900`/`rounded-3xl` in `RegimeBadge`, `ChipButton` and `GlassCard` with tokens, update the 2 assertions, then delete the aliases and `squircle-*`.
- Risk: low. Removing the Tailwind aliases changes nothing visually because they map to the same tokens; verify with a screenshot diff of Home and Explore if one is available.
- Verify: tsc, vitest, `vite build` (CSS size should drop slightly), `npm ls` clean.

**Step 1b: Remove Capacitor** (🔴 owner confirms one line, S)
- Remove the 3 `@capacitor/*` packages, `capacitor.config.ts` and the `cap:sync`/`cap:open` scripts.
- Verify: `npm run build`, `python3 scripts/build_apk.py` (CI path) unchanged.

**Step 2: Introduce the API layer and migrate the regime** (🟡, M, ~1 day)
- New files:
  - `api/client.ts`, absorbing `config.ts`, with a single `/api` prefix, auth header, `ApiError` and 401 refresh using `authSession` (in flight: coordinate on the refresh function's name).
  - `api/types.ts`, starting with the regime, explore and portfolio models.
  - `api/endpoints.ts`
  - `hooks/useApi.ts`
  - `components/ui/AsyncState.tsx`
  - `utils/regime.ts` (backend enum → label/tone)
- Migrate the regime: load it once in `AppLayout`, not in `RegimeRadar`. Header, Sidebar, RegimeRadar and NitiBot read the typed store value and show "—"/"Regime unavailable" when missing. Delete the `/api/v1` retry, the BULL defaults, the hardcoded matrix and the always-on "Live" badge (bind it to stream status).
- Tests: unit tests for the client (auth header, error kinds, abort, 401 refresh), `tests/frontend/support/mockApi.ts`, a regime-unavailable test for Header and Radar, and an update to the `HomePage.test` fixture to the real lowercase shape.
- Risk: medium. It touches the layout, which is in flight, so land it after their merge or coordinate.
- Verify: tsc, vitest, a manual check with the backend stopped (status shows unavailable, no fabricated regime anywhere).

**Step 3: Migrate callers, one area per commit** (🟡 except where marked, M each, ~0.5 day each)

Each area: move its types to `api/types.ts`, replace `fetch`/`useAbortableRequest` with `useApi`/`endpoints`, delete the fake fallbacks for that area, add an error-state test.
- **3a Home:**
  - MarketPulse: no initial numbers; a skeleton until the first quote; "Delayed/Unavailable" instead of "Live".
  - TopRecommendations.
  - AdaptiveHomeCard: derive the active portfolio from `portfolios` + `activePortfolioId` and drop the 420.5/0.8/2.8 literals.
  - LearningHub: 🔴 on keeping the bundled cards as labelled offline content.
- **3b Explore:**
  - ExplorePage: delete `DEFAULT_STOCKS`; one endpoint for the stock list (`/api/explore/stocks`); fix the effect deps.
  - StockProfileModal: "—" for missing factors and ESG; no invented source.
  - ProToolsBacktester and StrategyShootout: abort-safe loading; keep the last data only for the same symbol.
- **3c Learn:** LearnPage, with cancellation for fast `select` changes, no fake comparison, and the universe list from `/api/market/universe` (or one shared constant if the endpoint is not suitable, 🔴). Fix the "58 assets" copy.
- **3d Grow:**
  - GrowPage: on activation failure show an error, no local fake portfolio.
  - Step4: no invented projections; if `growth_projections` is missing, show the section as unavailable.
  - Step5: **delete `SAMPLE_REVIEWS`** and the 4.9/(3) literals; show "No verified reviews yet"; no ESG or benchmark literals.
- **3e Portfolio** (🔴, decision needed; see open question 1):
  - Wire delete → `DELETE /portfolios/{id}`, rebalance apply → `POST /portfolio/{id}/rebalance/apply`, create → `POST /portfolio/create`, order sheet → `GET /portfolio/{id}/order-sheet`.
  - Until those are wired, the honest interim is to disable the action with "coming soon" rather than simulate it.
  - RiskProvenanceStatStrip: "—" instead of invented β/VaR/drift for real portfolios.
  - Compounding: show "estimate" when computed locally, or show unavailable.
  - The order sheet and report card must not fall back to demo holdings for a non-demo user.
- **3f Modals and services:**
  - NotificationDrawer: delete the seed alerts, use `GET /alerts`, wire mark-all-read → `POST /alerts/mark-all-read`; set "subscribed" only on success.
  - NitiBot: status and chat through the client; drop the GEMINI_API_KEY text; send no fake regime.
  - WriteReview: readable error, cleared timer.
  - pwaService through the client, so the subscription carries the user's token.
  - marketStream: build the URL from the client base, connect and disconnect from `AppLayout`, remove the try/catch around `getState`.
- **3g, last in this group:** delete `services/abortRegistry.ts`, `hooks/useAbortableRequest.ts`, `activeAsyncKeys` and the `abortAll` effect in `AppLayout`, plus their tests (`abortRegistry.test`, `useAbortableRequest.test`, `asyncLifecycleIntegration.test`), with equivalent `useApi` tests already in place from step 2.

Risk: medium. These steps are user-visible by design; each area gets an "API down shows no invented number" test.

**Step 4: Fix the navigation bugs** (🟡, S, ~2 h)
- Replace the three `setActiveTab("grow")` calls with `navigate("/grow")`.
- Remove `activeTab`/`setActiveTab` from the store. BottomNav and Sidebar use `NavLink` and `useLocation`, which also fixes the BottomNav a11y issue (5.4).
- Remove the redundant `setActiveTab("portfolio")` in `GrowPage.tsx:159`.
- Remove the dead Header viewport item and props (coordinate: Header is in flight).
- Change `PortfolioPage.test.tsx:27-33` to assert the Grow page renders.
- Verify: tests plus a manual click-through of all four CTAs.

**Step 5: Fix the live-tick bugs** (🟢 visible only as a fix, S–M, ~3 h)
- Update the tick reducer through a functional store action (`updateHoldingPrice(symbol, price)` that reads the current state) instead of a closure.
- Persist portfolios at most on change of identity, or throttled, not per tick.
- Make the compounding effect depend on `portfolio_id` only.
- Replace the 11 + 4 whole-store `useAppStore()` calls with selectors.
- Tests: two consecutive ticks for different symbols both apply; one compounding call across N ticks.

**Step 6: Shared formatters and UI primitives** (🟢, M, ~1 day)
- `utils/format.ts`: `formatINR(n, {decimals})`, `formatCompactINR` (k/L/Cr), `formatPct(n, {signed, decimals})`, `formatSigned`, `formatIstTime`; every one returns "—" for `null`/`undefined`/`NaN`. Fix `numberToIndianWords` above 99 Cr.
- `ui/CardHeader` (icon tile + title + subtitle, 17 sites) and `ui/ChangePill` (sign arrow, colour and value, about 6 sites).
- Use `ChipButton`/`SegmentedControl` for the 11 inline chip copies (GrowPage, OrderSheet, NotificationDrawer, Step5, VideoFacades, ProTools, Sidebar).
- Use `utils/regime.ts` in StockCard, RegimeBadge, Header and Sidebar.
- Risk: low to medium (visual). Diff screenshots of Home, Explore, Grow results and Portfolio if possible; otherwise check by eye.
- Verify: tsc, vitest; grep shows `toLocaleString(` only in `utils/format.ts`.

**Step 7: Split oversized components** (🟢, M–L, ~1–1.5 days; only after steps 2–6 have shrunk them)
- `StockProfileModal` → `ProfileHeader`, `ForecastCones`, `FactorGrid`, `EsgPanel`, `StockReviews`.
- `Step5DeepDive` → `TrustCardPanel`, `EsgPanel` (shared with the stock profile if the shapes match), `BasketReviews`.
- `PortfolioPage` → `usePortfolios()` (load, select, tick) + view.
- `GrowPage` → one `steps` array rendered through a single `motion.div`.
- `LearningHub` → drop the local concept sheet in favour of the global one (or the reverse, per the 🔴 in 2.2).
- `RegimeRadar` → map over 3 probability rows and the matrix rows.
- **Optional:** `StrategyShootout` → chart.js `Line` (removes about 250 lines; check the hover and legend behaviour against the existing test).
- `ExplorePage`: replace the sector-synonym matcher with exact matching on the backend's sector values if the backend normalises them (check `/api/explore/stocks` output first).
- Verify: tsc, vitest, nothing else changes (pure extraction).

**Step 8: Slim the store** (🟢, S–M, ~3 h)
- After step 3 the store holds session, preferences, UI and caches.
- Type it fully with `api/types.ts` (removes about 20 `any`).
- Move `selectedLiteracyCategory` to local state.
- Fix `openModal`/`closeModal` history so ✕ also pops the history entry.
- **Optional:** replace the hand-written persistence with `persist` + `partialize`. Risk: existing users' localStorage keys (`quantniti_portfolios`, `quantniti_risk_persona`, `quantniti_onboarded`, `quantniti_learned_concepts`, `quantniti_active_portfolio_id`) must be migrated once in `persist`'s `migrate`/`onRehydrateStorage`, or users lose their local portfolios. Do it only together with a migration test; otherwise leave the loaders and just wrap the writes in try/catch.

**Step 9: Route-level code splitting** (🟢, S, ~1 h)
- Load each page with `React.lazy` + `Suspense`, ArchitecturePage first.
- Remove `vendor-charts` from `manualChunks` so charts load only with Grow and Portfolio.
- Verify: the build shows per-page chunks and the `index` chunk well under 342 kB; tests that render `AppShell` need `await findBy…`.

**Step 10: Service worker and static assets** (🟢, S–M, ~3 h; one backend line)
- Move the SW body to a real file and make the plugin inject only the precache list and hash.
- Stop writing `src/app/static/sw.js` (untrack it or serve `dist/sw.js`).
- Precache what `index.html` actually links.
- Pick one icon and manifest set (`public/`, served under `/static/dist/`) and delete the duplicates in `src/app/static/{icons,manifest.json,icon.svg,favicon.svg}`. **Check the backend routes `/manifest.json` and `/sw.js` and the Android `build_apk.py` copy step first.**
- Verify: `vite build` twice leaves `git status` clean; the PWA tests pass; Lighthouse PWA check if available.

**Step 11: Pure moves** (🟢, S, ~1 h)
- Apply the move map in 6.3 with `git mv` and update imports. No logic changes in the same commit.
- Write the conventions from 6.2 into `AGENTS.md`.
- Verify: tsc, vitest, build.

**Step 12 (optional): Lint guard** (🔴 new devDependencies, S)
- Add ESLint with `eslint-plugin-react-hooks` (rules-of-hooks, exhaustive-deps) and `@typescript-eslint/no-explicit-any` as a warning.
- It would have caught the effect-dependency bugs in 4.3. Run it in CI next to tsc.

### Not worth it (and why)

- **`features/<name>/` folders or renaming `utils/` → `lib/`:** churn with no problem solved; `components/<feature>/` already groups features.
- **Moving `components/modals/*` into their features:** `ModalRoot` is the single mount point, and the folder is coherent.
- **TanStack Query:** caching, refetch and dedupe would be nice, but `useApi` plus four shared store caches covers the app's 22 endpoints. Revisit (🔴) if polling, background refetch or optimistic updates multiply.
- **`vite-plugin-pwa`:** a new dependency to replace about 25 lines once step 10 is done.
- **Pruning `tokens.css` now:** in-flight landing work is consuming tokens, and the file is generated from the Hallmark design system. Revisit after the landing work merges.
- **HashRouter → BrowserRouter:** the WebView asset loader and static hosting under `/static/dist/` make hash routing the safe choice; no bug is caused by it.
- **Removing `export` from about 60 unused-externally Props types:** zero behaviour value.
- **Replacing the 67 focus-ring class strings:** it is a utility string, not a component. Fold it into `PrimaryButton`/`GhostButton` usage as buttons are touched.
- **Rewriting `CompoundingTrajectoryChart`, `AllocationDonut` or framer-motion usage:** they work and are within budget.
- **Moving the NSE holiday calendar to the backend:** worth doing eventually, but the urgent part is adding 2027 dates, a one-line data change. Track it as an open question, not a restructure step.

---

## 9. Open questions for the owner

1. **Where do portfolios live?** Today they are device-local (localStorage), the backend portfolio routes have no user scoping, and `/api/workspace/*` (auth-scoped) is unused. Should paper portfolios move to workspace endpoints for signed-in users and stay local for guests? This blocks the honest version of step 3e.
2. **Capacitor:** OK to remove? The Android app is a plain WebView project and does not use it (finding 8).
3. **`PortfolioReportCard` and `ConceptDetailModal`:** wire them up (a "Report card" button on Portfolio; concept cards opening the global modal) or delete them?
4. **Bundled educational fallback** (4 literacy cards): acceptable as labelled offline content, or show unavailable?
5. **"Strong Buy" / "Hold" / "Caution" badges** (`StockCard.tsx:35-60`) and "Recommended trading stance" (`LearnPage`): the glossary says to avoid buy-signal language (SEBI). Rename to suitability language?
6. **Typed contracts:** hand-written `api/types.ts` (default) or generated from OpenAPI with `openapi-typescript` (new devDependency)?
7. **ESLint** (step 12): add it?
8. **VideoFacades:** the "videos" are YouTube search-result links (`VideoFacades.tsx:21-63`), not videos as the glossary describes. Keep, or replace with real video IDs?

## 10. What I could not determine

- Runtime behaviour in a browser or on the APK. No dev server was allowed (ports 5173, 5174 and 8010 are the owner's). The SSE-on-Android failure and the header/sidebar contradiction are from reading the code, not observed.
- Whether the backend's `/api/explore/stocks` sector values are normalised enough to drop the client-side synonym matcher.
- Contrast ratios and screen-reader behaviour (not tested).
- The final shape of the in-flight `AppLayout`, `routeGuards` and auth pages. My plan assumes `AppLayout` keeps the regime and stream lifecycle. The new `routeGuards.tsx` repeats the whole-store `useAppStore()` pattern four times, which is worth telling that engineer now.
