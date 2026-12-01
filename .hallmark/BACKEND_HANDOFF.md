# QuantNiti Frontend Redesign — Backend Handoff & Contract Log

> Living specification consolidated from Phase A (Batch 0) and Phase B (Batches 1–5).
> Every route, data shape, API endpoint, state hook, ID, and event handler from `.hallmark/before.json` is preserved and documented here for backend integration.

---

## 1. Design System & Tokens

- **Hallmark Theme:** Cobalt (`deal 1/3`, `genre: modern-minimal`, `shape: app screen`, `posture: restrained`, `modes: light+dark`)
- **Locked System File:** `design.md`
- **Typography:**
  - `--font-display`: `"Familjen Grotesk", system-ui, sans-serif`
  - `--font-body`: `"IBM Plex Sans", system-ui, sans-serif`
  - `--font-outlier` / `--font-mono`: `"JetBrains Mono", ui-monospace, monospace` (strictly for numeric values, prices, percentages, and tickers)
- **Surface Ladder & Tokens (`src/frontend/tokens.css`):**
  - Light mode: `--color-paper` (`oklch(98.6% 0.005 250)`), `--color-paper-2`, `--color-paper-3`, `--color-rule`, `--color-rule-2`, `--color-accent` (`oklch(52% 0.19 258)`)
  - Dark mode (`[data-theme="dark"]` / `.dark`): `--color-paper` (`oklch(14.5% 0.015 256)`), stepped elevations `--color-paper-2` / `--color-paper-3`, `--color-accent` (`oklch(66% 0.165 256)`), shadows off
  - Financial semantic tokens: `--color-profit`, `--color-loss`, `--color-warning`

---

## 2. Route & Page Architecture

| Route | Page / Component | Batch | Access / Gate |
| :--- | :--- | :--- | :--- |
| `/home` (and `*`) | `HomePage` (`12-col` Bento: `5+7` rail/radar, `5+7` picks/simulator, `7+5` learn/video, `12` lab) | Batch 1 | `isOnboarded` gated |
| `/explore` | `ExplorePage` | Batch 2 | `isOnboarded` gated |
| `/learn` | `LearnPage` | Batch 3 | `isOnboarded` gated |
| `/grow` | `GrowPage` | Batch 4 | `isOnboarded` gated |
| `/portfolio` | `PortfolioPage` (`12-col` Bento summary: `5` hero + `7` trajectory above `HoldingsTable`) | Batch 5 | `isOnboarded` gated |
| `/landing` | `LandingPage` | Batch 1 | Pre-onboarding + `AuthModal` |
| Overlay (`!isOnboarded`) | `OnboardingHero` | Batch 1 | First-visit quiz (`localStorage: quantniti_onboarded`) |

---

## 3. Component Data Contracts & Props


---

### Batch 0

# Phase A (Batch 0) — Foundation & App Shell Contracts

## Redesigned Files
- `design.md` — Locked Cobalt system (`modern-minimal`, `app screen`, `light+dark`)
- `src/frontend/tokens.css` — OKLCH light + dark token ladder, Cobalt accent, financial semantics (`--color-profit`, `--color-loss`, `--color-warning`)
- `src/frontend/base.css` — Floor layout/a11y/reduced-motion/tabular-nums base rules
- `src/frontend/index.css` — Hallmark stamp + Tailwind v3 layers + safe-area utilities
- `index.html` — Google Fonts (`Familjen Grotesk`, `IBM Plex Sans`, `JetBrains Mono`) + `#2563EB` theme-color
- `tailwind.config.js` — Semantic token utilities (`paper`, `ink`, `rule`, `graphite`, `accent`, `profit`, `loss`, `warning`) + legacy test-compatibility mappings (`emerald`, `rose`, `slate-900`, `rounded-3xl`)
- `src/frontend/components/ui/*` — `GlassCard`, `PrimaryButton`, `GhostButton`, `ChipButton`, `SegmentedControl`, `ModalSheet`, `ProgressBar`, `RegimeBadge`, `LearnChip`, `ErrorBoundary`, `transitions`
- `src/frontend/components/layout/*` — `AppShell`, `Header`, `DesktopSidebar`, `BottomNav`
- `src/frontend/components/pwa/IOSInstallBanner.tsx`

## Shell & Store Contracts
- **Routes (`AppShell.tsx`):** `/home`, `/landing`, `/learn`, `/explore`, `/grow`, `/portfolio`, `* -> /home`. Tab transitions invoke `abortRegistry.abortAll("tab-switch")` and `clearActiveAsyncKeys()`.
- **Global Zustand Store (`useAppStore.ts`):**
  - Navigation/Theme: `activeTab`, `setActiveTab`, `theme`, `setTheme`, `isOnboarded`, `setIsOnboarded`
  - Auth: `user`, `token`, `isAuthenticated`, `setUser`, `setToken`, `logout`
  - Market/Regime: `activeRegime`, `setActiveRegime`, `lastTickTimestamp`, `isResyncing`
  - Grow/Portfolio: `capital`, `horizon`, `riskPersona`, `currentBasket`, `portfolios`, `activePortfolioId`, `activePortfolio`
  - Explore/Learn: `allExploreStocks`, `selectedStockSymbol`, `literacyCards`, `learnedConcepts`, `selectedLiteracyCategory`, `activeConceptKey`
  - Modals: `openModal(modal, payload)`, `closeModal()`, `activeModal`, `modalPayload`
- **Preserved Shell Test Hooks & IDs:** `market-session-badge`, `regime-pill-badge`, `notification-bell-btn`, `notification-unread-dot`, `theme-toggle-btn`, `overflow-menu-btn`, `pwa-install-btn` (`#pwaInstallBtn`), `active-tab-indicator`, `modal-sheet-backdrop`, `modal-sheet-handle`, `progress-segment`, `regime-badge`.


---

### Batch 1

# Hallmark Batch 1 Handoff: Home, Landing, Onboarding & Auth

Status: Completed (`tsc --noEmit` exit 0; `sloplint` 0 FAIL, 0 REFLEX, 0 WARN across 8 scanned files; `vitest` 3 files / 17 tests passed).

## Scope & Modified Files
- `src/frontend/pages/HomePage.tsx`
- `src/frontend/components/home/MarketPulse.tsx`
- `src/frontend/components/home/RegimeRadar.tsx`
- `src/frontend/components/home/AdaptiveHomeCard.tsx`
- `src/frontend/components/home/TopRecommendations.tsx`
- `src/frontend/components/landing/LandingPage.tsx`
- `src/frontend/components/onboarding/OnboardingHero.tsx`
- `src/frontend/components/auth/AuthModal.tsx`

Unchanged (already strictly typed and clean):
- `src/frontend/components/onboarding/personaScoring.ts`
- `src/frontend/components/onboarding/types.ts`

---

## Component Contracts, Data Shapes & Endpoints

### 1. `HomePage` (`src/frontend/pages/HomePage.tsx`)
- **Props**: None (`React.FC`).
- **Child Composition**: `MarketPulse`, `RegimeRadar`, `AdaptiveHomeCard`, `CompoundingVisualizer`, `TopRecommendations`, `LearningHub`, `VideoFacades`.
- **Routes / Links**: `<Link to="/learn">` gateway card (`Quant Mastery Lab`).
- **Store / State**: None directly; delegates to child widgets. Uses `useReducedMotion()` for stagger/entrance transitions.

### 2. `MarketPulse` (`src/frontend/components/home/MarketPulse.tsx`)
- **Exports**: `MarketPulse`, `MarketPulseProps`, `NiftyQuotePayload`, `isIndianMarketOpen`.
- **Props**: `{ className?: string }`.
- **Data Shape (`NiftyQuotePayload`)**:
  ```ts
  export interface NiftyQuotePayload {
    symbol?: string;
    current_price?: number;
    day_change?: number;
    day_change_pct?: number;
  }
  ```
- **Endpoints & Streams**:
  - `GET /api/market/quote/^NSEI` (primary via `useAbortableRequest` key `"market-pulse-init"`)
  - `GET /api/v1/market/quote/^NSEI` (fallback via `useAbortableRequest` key `"market-pulse-fallback"`)
  - SSE `marketStream.subscribe(...)` listening for `MarketTick` symbols `"^NSEI"`, `"NIFTY"`, `"NIFTY 50"`, `"NIFTY50"`.
- **Test Hooks**: `data-testid="market-pulse-card"`.

### 3. `RegimeRadar` (`src/frontend/components/home/RegimeRadar.tsx`)
- **Exports**: `RegimeRadar`, `RegimeRadarProps`, `RegimeTelemetry`, `RegimeProbabilities`, `MarkovAnalysis`, `TransitionMatrixRow`.
- **Props**: `{ className?: string }`.
- **Data Shapes**:
  ```ts
  export interface RegimeProbabilities {
    bull?: number;
    sideways?: number;
    bear?: number;
    BULL?: number;
    SIDEWAYS?: number;
    BEAR?: number;
  }

  export interface TransitionMatrixRow {
    bull?: number;
    sideways?: number;
    bear?: number;
  }

  export interface MarkovAnalysis {
    hurst_exponent?: number;
    market_memory?: string;
    expected_durations_days?: Record<string, number>;
    transition_matrix?: Record<string, TransitionMatrixRow>;
  }

  export interface RegimeTelemetry {
    regime?: string;
    probabilities?: RegimeProbabilities;
    confidence?: number;
    description?: string;
    markov_analysis?: MarkovAnalysis;
  }
  ```
- **Endpoints**:
  - `GET /api/regime/current` (primary when `activeRegime` is unset)
  - `GET /api/v1/regime/current` (fallback)
- **Store Dependencies**: `useAppStore` (`activeRegime`, `setActiveRegime`).
- **Handlers**: `onClick={() => setShowMarkovDetails(!showMarkovDetails)}` on the Markov transition toggle button (`aria-expanded={showMarkovDetails}`).

### 4. `AdaptiveHomeCard` (`src/frontend/components/home/AdaptiveHomeCard.tsx`)
- **Exports**: `AdaptiveHomeCard`, `AdaptiveHomeCardProps`, `PortfolioSnapshot`, `PortfolioBenchmarkComparison`.
- **Props**: `{ className?: string }`.
- **Data Shapes**:
  ```ts
  export interface PortfolioBenchmarkComparison {
    alpha_vs_nifty?: number;
  }

  export interface PortfolioSnapshot {
    id?: string;
    portfolio_id?: string;
    name?: string;
    current_value: number;
    invested_capital?: number;
    total_pnl?: number;
    total_pnl_pct?: number;
    day_pnl?: number;
    pnl_1d?: number;
    benchmark_comparison?: PortfolioBenchmarkComparison;
  }
  ```
- **Store Dependencies**: `useAppStore` (`activePortfolio`).
- **Routes / Links**:
  - When `activePortfolio` exists (`data-testid="portfolio-snapshot-card"`): `<Link to="/portfolio">` (`Manage`).
  - When `activePortfolio` is null (`data-testid="onboarding-card"`): `<Link to="/grow">` (`Build Basket`) and `<Link to="/explore">` (`Explore Stocks`).

### 5. `TopRecommendations` (`src/frontend/components/home/TopRecommendations.tsx`)
- **Exports**: `TopRecommendations`, `TopRecommendationsProps`, `ExploreStock`, `ExploreStocksApiResponse`.
- **Props**: `{ className?: string }`.
- **Data Shapes**:
  ```ts
  export interface ExploreStock {
    symbol: string;
    name?: string;
    sector?: string;
    current_price?: number;
    growth_6m_base_pct?: number;
    day_change_pct?: number;
  }

  export type ExploreStocksApiResponse =
    | ExploreStock[]
    | { stocks: ExploreStock[] };
  ```
- **Endpoints**: `GET /api/v1/stocks/explore` (via `useAbortableRequest` key `"home-stocks"` when `allExploreStocks` is empty).
- **Store Dependencies**: `useAppStore` (`allExploreStocks`, `setAllExploreStocks`, `setSelectedStockSymbol`).
- **Routes & Handlers**:
  - `<Link to="/explore" aria-label="View all 50 universe stocks">` (`Explore All`)
  - `<Link to="/explore" onClick={() => setSelectedStockSymbol(stock.symbol)}>` on each stock row.

### 6. `LandingPage` (`src/frontend/components/landing/LandingPage.tsx`)
- **Props**: None (`React.FC`).
- **Endpoints**:
  - `GET /api/regime/current` -> `RegimeTelemetry`
  - `GET /api/market/quote/%5ENSEI` -> `NiftyQuotePayload`
- **Store Dependencies**: `useAppStore` (`setIsOnboarded`).
- **Handlers**:
  - `handleLaunch`: opens `AuthModal` (`setIsAuthModalOpen(true)`).
  - `handleGuestEntry`: sets `setIsOnboarded(true)`.
  - `<AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} onSuccess={() => setIsOnboarded(true)} />`.

### 7. `OnboardingHero` (`src/frontend/components/onboarding/OnboardingHero.tsx`)
- **Exports**: `OnboardingHero`, `OnboardingHeroProps`.
- **Props**: `{ onComplete?: (result: PersonaResult) => void }`.
- **Store Dependencies**: `useAppStore` (`setRiskPersona`, `setHorizon`, `setIsOnboarded`, persisting `quantniti_onboarded` and `quantniti_risk_persona` in `localStorage`).
- **Scoring & Types**: Imports `QUIZ_QUESTIONS`, `calculatePersonaResult` from `./personaScoring` and `QuizAnswers`, `PersonaResult` from `./types`.
- **Handlers**:
  - `onClick={() => setStep(2)}` (Step 1 CTA `Get started`)
  - `onClick={() => handleSelectOption(option.id)}` (Step 2 option cards)
  - `onClick={handlePrevQuestion}` (Step 2 `Back`)
  - `onClick={handleNextQuestion}` (Step 2 `Continue` / `See My Profile`)
  - `onClick={handleFinishOnboarding}` (Step 3 `Enter QuantNiti`)
- **Test Hooks**: `data-testid="onboarding-hero"`.

### 8. `AuthModal` (`src/frontend/components/auth/AuthModal.tsx`)
- **Exports**: `AuthModal`, `AuthModalProps`, `AuthUser`, `AuthLoginPayload`, `AuthRegisterPayload`, `AuthSuccessPayload`, `AuthErrorPayload`.
- **Props**: `{ isOpen: boolean; onClose: () => void; onSuccess?: () => void }`.
- **Data Shapes**:
  ```ts
  export interface AuthUser {
    id: string;
    email: string;
    full_name?: string;
  }

  export interface AuthLoginPayload {
    email: string;
    password: string;
  }

  export interface AuthRegisterPayload {
    email: string;
    password: string;
    full_name?: string;
  }

  export interface AuthSuccessPayload {
    access_token: string;
    token_type?: string;
    user: AuthUser;
  }

  export interface AuthErrorPayload {
    detail?: string;
  }
  ```
- **Endpoints**:
  - `POST /api/auth/login` (`AuthLoginPayload` -> `AuthSuccessPayload`)
  - `POST /api/auth/register` (`AuthRegisterPayload` -> `AuthSuccessPayload`)
- **Store Dependencies**: `useAppStore` (`setUser`, `setToken`, `setIsOnboarded`).
- **Handlers**:
  - `onSubmit={handleSubmit}`
  - `onChange={(e) => setFullName(e.target.value)}`
  - `onChange={(e) => setEmail(e.target.value)}`
  - `onChange={(e) => setPassword(e.target.value)}`
  - `onClick={() => { setMode("register"); setErrorMessage(null); }}`
  - `onClick={() => { setMode("login"); setErrorMessage(null); }}`
  - `onClick={handleGuestEntry}` (`Explore as guest`)
  - `onClick={onClose}` (close button)


---

### Batch 2

# Hallmark Redesign — Phase B Batch 2 Handoff

**Scope:** `src/frontend/pages/ExplorePage.tsx`, `src/frontend/components/explore/StockCard.tsx`, `src/frontend/components/explore/StockProfileModal.tsx`
**System:** Cobalt (`modern-minimal`, `--scope app`, `light+dark`, zero `any`, zero stock Tailwind swatches, zero nested bordered cards)

---

## 1. Component Data Shapes & Props

### `StockCard.tsx`
- **`ExploreStockItem`** (exported interface):
  ```ts
  export interface ExploreStockItem {
    symbol: string;
    name: string;
    sector: string;
    current_price: number;
    day_change: number;
    day_change_pct: number;
    growth_6m_base_pct: number;
    growth_6m_optimistic_pct: number;
    growth_6m_pessimistic_pct: number;
    regime_suitability_score: number;
    regime_badge: string;
    volume?: number;
    asset_class?: string;
    esg_composite?: number;
    esg_badge?: string;
  }
  ```
- **`StockCardProps`**:
  ```ts
  export interface StockCardProps {
    stock: ExploreStockItem;
    onSelect: (stock: ExploreStockItem) => void;
  }
  ```
- **Test hooks preserved**:
  - `data-testid={`stock-card-${stock.symbol}`}` on root `<motion.div tabIndex={0}>`
  - `data-testid="forecast-6m-bar"` on 6M forecast range bar track

### `StockProfileModal.tsx`
- **`StockProfileModalProps`**:
  ```ts
  export interface StockProfileModalProps {
    symbol: string | null;
    isOpen: boolean;
    onClose: () => void;
  }
  ```
- **Internal typed domain models** (aligned to `src/app/core/models.py`):
  - `HorizonForecastCone`: `{ horizon, days, pessimistic_pct, base_pct, optimistic_pct, pessimistic_price, base_price, optimistic_price }`
  - `StockIntelligenceProfile`: `{ symbol, name, sector, current_price, day_change, day_change_pct, day_high?, day_low?, week_52_high?, week_52_low?, volume?, as_of_date?, forecast?: { m1?, m3?, m6?, m12? }, suitability?: { score?, badge?, primary_regime?, description? }, factors?: { rsi_14?, macd?, macd_hist?, bollinger_pct_b?, ema_20_50_spread?, ema_50_200_spread?, momentum_1m?, momentum_3m?, momentum_6m?, momentum_12m?, realized_vol_30d?, realized_vol_90d?, max_drawdown_1y?, beta?, alpha_annualized?, market_correlation? }, esg?: { esg_composite?, esg_environment?, esg_social?, esg_governance?, badge?, source? } | null }`
  - `StockReviewsData`: `{ summary?: { average_rating, total_reviews, verified_reviews_count }, reviews: Array<{ id, user_name, rating?, review_text, verification_badge? }> }`
- **Test hooks preserved**:
  - `data-testid="stock-profile-modal"` inside `ModalSheet`

### `ExplorePage.tsx`
- Exported `ExplorePage: React.FC` (no props).
- Preserves `<h1 className="sr-only">Explore Page</h1>` for `AppShell.test.tsx` + visible `<h2 className="font-display ...">Explore universe</h2>`.
- Preserves `SECTORS` filter list and `DEFAULT_STOCKS` fallback array (`ExploreStockItem[]`).
- Responsive layout: `w-full max-w-7xl mx-auto p-4 md:p-6`, grid `grid-cols-1 md:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))] gap-5`.

---

## 2. Expected API Endpoints & Payloads

1. **`GET /api/explore/stocks`** (via `apiUrl("/api/explore/stocks")`)
   - **Cancellation:** Registered with `abortRegistry.register("explore-stocks")` and aborted on unmount (`abortRegistry.abort("explore-stocks")`).
   - **Response:** `ExploreStockItem[]` (`ExploreStockSummary[]`). Falls back to `DEFAULT_STOCKS` if response is empty or non-abort fetch fails while `allExploreStocks.length === 0`.

2. **`GET /api/explore/profile/${encodeURIComponent(symbol)}`** (via `apiUrl(...)`)
   - **Cancellation & race guard:** Per-effect `AbortController` + `activeSymbolRef.current === symbol` stale-response guard before committing `setProfile` / `setIsLoading(false)`.
   - **Response:** `StockIntelligenceProfile`.

3. **`GET /api/v1/reviews/stock/${encodeURIComponent(sym)}`** (via `apiUrl(...)`)
   - **Race guard:** Commits `setReviewsData` only when `activeSymbolRef.current === sym`.
   - **Response:** `StockReviewsData` (`ReviewsListResponse`).

---

## 3. Handler Signatures & Store Dependencies

### `ExplorePage.tsx`
- Store (`useAppStore`):
  - Reads `allExploreStocks`
  - Calls `setAllExploreStocks(stocks: ExploreStockItem[])`
  - Calls `setSelectedStockSymbol(symbol: string | null)`
- Local state:
  - `searchQuery: string`
  - `selectedSector: string` (default `"All"`)
  - `isModalOpen: boolean`
  - `activeModalSymbol: string | null`
- Handlers:
  - `onChange={(e) => setSearchQuery(e.target.value)}` (search input)
  - `onClick={() => setSearchQuery("")}` (clear search button)
  - `onClick={() => setSelectedSector(sector)}` (`ChipButton` sector filter)
  - `handleSelectStock(stock: ExploreStockItem): void` -> sets `activeModalSymbol`, `selectedStockSymbol`, `isModalOpen = true`
  - `handleCloseModal(): void` -> sets `isModalOpen = false`, `activeModalSymbol = null`, `selectedStockSymbol(null)`

### `StockCard.tsx`
- `onClick={() => onSelect(stock)}` and `onKeyDown` (Enter/Space) on `<motion.div tabIndex={0}>`

### `StockProfileModal.tsx`
- Store (`useAppStore`):
  - Reads `openModal` selector: `(state) => state.openModal`
- Local state:
  - `profile: StockIntelligenceProfile | null`
  - `isLoading: boolean`
  - `reviewsData: StockReviewsData | null`
- Handlers:
  - `onClose` passed through to `<ModalSheet>`
  - Review button `onClick`: `openModal("review", { targetType: "stock", targetId: symbol, onSuccess: () => symbol && fetchReviews(symbol) })`

---

## 4. Verification Status

- `tsc --noEmit`: passed (0 errors)
- `sloplint` (`--genre modern-minimal --scope app`): clean (`0 FAIL, 0 REFLEX, 0 WARN`)
- `tests/frontend/unit/pages/ExplorePage.test.tsx`: 7/7 passed


---

### Batch 3

# Phase B — Batch 3: LearnPage, LearningHub, VideoFacades & StrategyShootout Contracts

## Redesigned Files
- `src/frontend/pages/LearnPage.tsx` — Expanded from `max-w-[520px]` to `w-full max-w-7xl mx-auto p-4 md:p-6` with a 2-column desktop workspace (`xl:grid-cols-12`: 7-col Strategy Lab + Shootout / 5-col Learning Hub + Video Masterclasses + Explore CTA).
- `src/frontend/components/home/LearningHub.tsx` — Cobalt tonal well carousel (`bg-paper-2`), GPU-composited `scaleX` progress bar (`motion-reduce:transition-none`), explicit `LiteracyCardItem` / `LiteracyVideoMetadata` / `LiteracyListApiResponse` interfaces, and accessible ModalSheet concept/video drawers.
- `src/frontend/components/home/VideoFacades.tsx` — Cobalt pill selector (`data-testid="video-facade-card"`) and `bg-paper-2` active resource well inside `GlassCard`.
- `src/frontend/components/explore/StrategyShootout.tsx` — Tonal `bg-paper-2` shootout well with `bg-paper` SVG chart container, hairline table rules, explicit `ShootoutResponse` / `ShootoutStrategy` / `ShootoutCurvePoint` / `ShootoutBestInClass` interfaces, factual `"Column leader highlighted"` label (Gate 19), and `font-mono font-tabular num` strictly on numeric values.

---

## Component Data Shapes & TypeScript Interfaces

### `LearnPage.tsx`
```ts
export interface StrategyMetricRow {
  strategy: string;
  strategy_key?: string;
  total_return_pct?: number;
  cagr?: number;
  sharpe_ratio?: number;
  max_drawdown_pct?: number;
  win_rate_pct?: number;
  profit_factor?: number;
  final_equity?: number;
  error?: string;
}

export interface BacktestComparisonResult {
  symbol: string;
  name: string;
  initial_capital?: number;
  active_regime: string;
  recommended_strategy: string;
  recommended_strategy_key?: string;
  recommendation_reason: string;
  strategies: StrategyMetricRow[];
}
```

### `StrategyShootout.tsx`
```ts
export interface ShootoutBestInClass {
  cagr?: boolean;
  sharpe_ratio?: boolean;
  sortino_ratio?: boolean;
  max_drawdown?: boolean;
  calmar_ratio?: boolean;
  win_rate?: boolean;
}

export interface ShootoutStrategy {
  id: string;
  name: string;
  strategy_type: string;
  color: string;
  cagr: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  max_drawdown_pct: number;
  calmar_ratio: number;
  win_rate_pct: number;
  total_return_pct: number;
  final_equity: number;
  best_in_class?: ShootoutBestInClass;
}

export interface ShootoutCurvePoint {
  date: string;
  [strategyId: string]: number | string | undefined;
}

export interface ShootoutResponse {
  shootout_id: string;
  symbol: string;
  name: string;
  initial_capital: number;
  active_regime: string;
  strategies: ShootoutStrategy[];
  normalized_curves: ShootoutCurvePoint[];
  best_in_class_summary?: Record<string, string>;
}
```

### `LearningHub.tsx`
```ts
export interface LiteracyVideoMetadata {
  video_id?: string;
  video_title: string;
  video_duration: string;
  thumbnail_url?: string | null;
  embed_url?: string | null;
}

export interface LiteracyCardItem {
  key: string;
  title: string;
  summary?: string;
  explanation?: string;
  detail?: string;
  analogy?: string;
  category: string;
  read_time_min?: number;
  related_keys?: string[];
  video?: LiteracyVideoMetadata | null;
}
```

### `VideoFacades.tsx`
```ts
export interface VideoFacadeItem {
  id: string;
  title: string;
  duration: string;
  category: string;
  watchUrl: string;
  summary: string;
  keyTakeaways: string[];
}
```

---

## Expected API Endpoints & Payloads

| Endpoint | Method | Consumer | Expected Payload Shape | Fallback Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `/api/backtest/compare?symbol={sym}&initial_capital=100000` | `GET` | `LearnPage.tsx` | `BacktestComparisonResult` (`symbol`, `name`, `active_regime`, `recommended_strategy`, `recommendation_reason`, `strategies[]`) | `buildFallbackComparison(sym)` deterministic 5-strategy comparison in `"Sideways Consolidation"` regime |
| `/api/backtest/shootout?symbol={sym}` | `GET` | `StrategyShootout.tsx` | `ShootoutResponse` (`shootout_id`, `symbol`, `name`, `initial_capital`, `active_regime`, `strategies[2..4]`, `normalized_curves[]`) | Renders `null` when empty/unloaded; abort-safe via `AbortController` |
| `/api/v1/literacy/all` | `GET` | `LearningHub.tsx` | `{ total: number, categories: string[], cards: LiteracyCardItem[] }` | `DEFAULT_LITERACY_CARDS` (4 cards: `regime-investing`, `sharpe-ratio`, `esg-scoring`, `drawdown-control`) |

---

## Preserved Handlers, Routes, Test Hooks & State Dependencies

- **Routes (`LearnPage.tsx`):**
  - `navigate("/explore")` on `"Explore Assets"` `PrimaryButton` click.
- **Zustand Store Dependencies (`useAppStore.ts` in `LearningHub.tsx`):**
  - `literacyCards`, `setLiteracyCards`, `learnedConcepts`, `toggleLearnedConcept`, `selectedLiteracyCategory`, `setSelectedLiteracyCategory`
  - `useAbortableRequest().request("literacy-cards", "/api/v1/literacy/all")`
- **Preserved Handlers & Interactive Controls:**
  - `LearnPage.tsx`: `<select id="strategy-symbol-select">` `onChange` updates `selectedSymbol` and triggers `handleRunStrategyComparison(nextSym)`. Passes `selectedSymbol.replace(".NS", "")` to `<StrategyShootout />`.
  - `StrategyShootout.tsx`:
    - `fetchShootout` on mount/symbol change and `"Refresh Shootout"` (`Rerun`) button `onClick`.
    - `toggleStrategy(strat.id)` enforces minimum 2 active strategies (`opacity-40` class preserved on inactive chips for `StrategyShootout.test.tsx`).
    - `handleSvgMouseMove` and `onMouseLeave={() => setHoverIndex(null)}` preserve SVG crosshair scrubbing and hover value bar.
  - `LearningHub.tsx`:
    - Category filter `ChipButton` `onClick={() => setSelectedLiteracyCategory(cat)}`.
    - Concept card `onClick={() => setActiveConcept(card)}`.
    - Modal close `onClose={() => setActiveConcept(null)}` / `onClose={() => setActiveVideoModal(null)}`.
    - Video trigger `onClick={() => setActiveVideoModal(activeConcept.video)}`.
    - Mastery toggle `onClick={() => { toggleLearnedConcept(activeConcept.key); setActiveConcept(null); }}`.
  - `VideoFacades.tsx`:
    - Selection pills `onClick={() => setSelectedVideo(v)}`.
    - External launch `onClick={() => handleOpenLink(selectedVideo.watchUrl)}` (`window.open(..., "_blank", "noopener,noreferrer")`).
- **Preserved Test Hooks (`data-testid`):**
  - `data-testid="strategy-shootout-view"` (`StrategyShootout.tsx`)
  - `data-testid="video-facade-card"` (`VideoFacades.tsx`)


---

### Batch 4

# Phase B (Batch 4) — Grow Wizard, Results, Deep Dive & Compounding Visualizer Contracts

## Redesigned Files
- `src/frontend/components/grow/GrowPage.tsx`
- `src/frontend/components/grow/GrowSkeleton.tsx`
- `src/frontend/components/grow/Step1Capital.tsx`
- `src/frontend/components/grow/Step2Horizon.tsx`
- `src/frontend/components/grow/Step3Persona.tsx`
- `src/frontend/components/grow/Step4ResultsOverview.tsx`
- `src/frontend/components/grow/Step5DeepDive.tsx`
- `src/frontend/components/grow/AllocationDonut.tsx`
- `src/frontend/components/grow/SummaryPills.tsx`
- `src/frontend/components/home/CompoundingVisualizer.tsx`

---

## Component Data Shapes & Props

- **`AllocationItem`** (`AllocationDonut.tsx`):
  `{ symbol: string; name?: string; sector?: string; weight: number; allocated_amount?: number; target_amount?: number; shares?: number; shares_approx?: number; asset_class?: string }`
- **`AllocationDonutProps`** (`AllocationDonut.tsx`):
  `{ allocations: AllocationItem[]; totalInvested?: number; className?: string }`
  - Derives 9-slice Cobalt-first quantitative palette from computed CSS custom properties (`--color-accent`, `--color-accent-2`, `--color-profit`, `--color-accent-deep`, `--color-warning`, `--color-ink-2`, `--color-muted`, `--bg-card`) reactive to `useTheme().theme`.
- **`GrowthTier` / `GrowthProjections`** (`Step4ResultsOverview.tsx`):
  Supports both backend schema (`optimistic` / `base` / `pessimistic` with `projected_value` & `expected_return_pct`) and legacy/mock schema (`optimistic_q90` / `base_q50` / `pessimistic_q10` with `final_value` & `return_pct`).
- **`TrustCard`** (`Step4ResultsOverview.tsx`):
  Supports both flat 4-pillar strings (`pillar_1_regime_suitability`, `pillar_2_hit_rate`, `pillar_3_drawdown`, `pillar_4_fee_savings`) and nested backend pillars (`regime_context`, `model_reliability`, `drawdown_guardrail`, `disintermediation_savings`).
- **`BenchmarkComparison`** (`Step4ResultsOverview.tsx`):
  `{ name: string; return_pct?: number; projected_return_pct?: number; projected_value?: number; projected_gain_rupees?: number; label?: string; summary?: string; drawdown_risk_label?: string; highlight?: boolean }`
- **`GrowBasketResponse`** (`Step4ResultsOverview.tsx`):
  `{ id?: string; basket_id: string; capital: number; horizon: string; risk_persona: string; active_regime?: string; created_at?: string; total_invested?: number; unallocated_cash?: number; cash_buffer_rupees?: number; cash_buffer?: number; cash_buffer_pct?: number; cvar_95_pct?: number; diversification_ratio?: number; portfolio_esg_score?: number; portfolio_esg_badge?: string; portfolio_esg_breakdown?: Record<string, number>; allocations?: AllocationItem[]; assets?: AllocationItem[]; holdings?: BasketHoldingRef[]; growth_projections?: GrowthProjections; trust_card?: TrustCard; benchmark_comparisons?: BenchmarkComparison[] }`
- **`ActivatedPortfolioPayload`** (`GrowPage.tsx`):
  `{ portfolio_id: string; name: string; initial_capital: number; current_value: number; total_pnl: number; total_pnl_pct: number; day_pnl: number; day_pnl_pct: number; holdings: BasketHoldingRef[]; risk_persona: RiskPersona; horizon: TimeHorizon; created_at: string }`
- **`BasketReview` / `ReviewSummary`** (`Step5DeepDive.tsx`):
  `BasketReview`: `{ id: string; author?: string; user_name?: string; role?: string; rating: number; category?: string; title?: string; comment?: string; review_text?: string; verification_badge?: string }`
  `ReviewSummary`: `{ average_rating?: number; total_reviews?: number }`
- **`SummaryPillsProps`** (`SummaryPills.tsx`):
  `{ currentStep: number; capital: number; horizon: TimeHorizon; riskPersona: RiskPersona; onEditStep: (step: number) => void; className?: string }`
- **`Step1CapitalProps` / `Step2HorizonProps` / `Step3PersonaProps` / `Step4ResultsOverviewProps` / `Step5DeepDiveProps` / `CompoundingVisualizerProps`**:
  All prop contracts preserved unchanged (with `any` removed).

---

## API Endpoints & Payloads

1. **`POST /api/v1/grow/recommend`** (`GrowPage.tsx`, abort key `"basket-generation"` via `useAbortableRequest`)
   - Request JSON: `{ capital: number, horizon: TimeHorizon, risk_persona: RiskPersona }`
   - Response JSON: `GrowBasketResponse`
2. **`POST ${apiUrl("/api/v1/portfolios/activate")}`** (`GrowPage.tsx`, abort key `"portfolio-activation"` via `useAbortableRequest`)
   - Request JSON: `{ basket_id: string, name: string, capital: number, horizon: TimeHorizon, risk_persona: RiskPersona }`
   - Response JSON: `ActivatedPortfolioPayload` (falls back to `createFallbackPortfolio` on network error or missing `portfolio_id`)
3. **`GET ${apiUrl("/api/v1/reviews/basket/${encodeURIComponent(basketTargetId)}")}`** (`Step5DeepDive.tsx`; `basketTargetId = basket.id || basket.basket_id || "balanced_6m"`)
   - Response JSON: `{ reviews?: BasketReview[], summary?: ReviewSummary }`

---

## Handler Signatures & State Dependencies

- **Zustand (`useAppStore`) dependencies in `GrowPage.tsx`**:
  `capital`, `setCapital`, `horizon`, `setHorizon`, `riskPersona`, `setRiskPersona`, `currentBasket`, `setCurrentBasket`, `setActiveTab`, `portfolios`, `setPortfolios`, `setActivePortfolioId`, `setActivePortfolio`.
- **Zustand (`useAppStore`) dependencies in `Step5DeepDive.tsx`**:
  `openModal("review", { targetType: "basket", targetId: basketTargetId, onSuccess: fetchBasketReviews })`.
- **Preserved `GrowPage.tsx` handlers**:
  - `goToStep(nextStep: number)`
  - `handleGenerateBasket(): Promise<void>`
  - `handleTrackInPortfolio(): Promise<void>` -> updates store & navigates to `"/portfolio"` (`setActiveTab("portfolio")`)
  - Step subcomponent callbacks: `onCapitalChange`, `onHorizonChange`, `onPersonaChange`, `onNext`, `onBack`, `onEditStep`, `onSeeDeepDive`, `onBackToWizard`, `onBackToResults`, `onTrackInPortfolio`.
- **Preserved `CompoundingVisualizer.tsx` state & handlers**:
  - Local state: `sipAmount` (`10000`), `tenureYears` (`5`), `expectedReturn` (`14`), `stepUp` (`false`)
  - Slider IDs: `#sip-slider`, `#tenure-slider`, `#return-slider`
  - Test hooks: `data-testid="compounding-future-value"`, `data-testid="grow-skeleton"`.


---

### Batch 5

# Hallmark Batch 5 Handoff — QuantNiti UI Revamp

Scope: `@hallmark redesign` (`--genre modern-minimal`, `--scope app`, Cobalt theme) across Explore Pro Tools, Portfolio workspace, and all 7 Modals/Overlays.
Verification: `tsc --noEmit` exit `0`, `sloplint.mjs` `0 FAIL, 0 REFLEX, 0 WARN` across all 17 owned files.

---

## 1. Explore Pro Tools

### `src/frontend/components/explore/ProToolsBacktester.tsx`
- **Props:** None (`React.FC`).
- **Local State:**
  - `isExpanded: boolean`
  - `selectedStrategy: string` (`"MA_CROSSOVER" | "RSI_MEAN_REVERSION" | "DUAL_MOMENTUM" | "BUY_AND_HOLD"`)
  - `selectedSymbol: string` (`"RELIANCE.NS" | "TCS.NS" | "HDFCBANK.NS" | "INFY.NS" | "ICICIBANK.NS" | "^NSEI"`)
  - `initialCapital: number` (default `100000`)
  - `slippageBps: number` (default `5`)
  - `isLoading: boolean`
  - `backtestResult: BacktestResult | null`
  - `activeView: "equity" | "regimes" | "shootout"`
- **Data Shapes:**
  - `BacktestEquityPoint`: `{ date?: string; strategy_equity: number; benchmark_equity: number }`
  - `BacktestRegimeRow`: `{ regime: string; days_count: number; strategy_return_pct: number; sharpe_ratio: number; max_drawdown_pct: number; win_rate_pct: number }`
  - `BacktestMetrics`: `{ total_return_pct?: number; benchmark_total_return_pct?: number; sharpe_ratio?: number; max_drawdown_pct?: number; win_rate_pct?: number; winning_trades?: number; losing_trades?: number; final_equity?: number; cagr?: number; benchmark_cagr?: number }`
  - `BacktestResult`: `{ symbol: string; strategy: string; metrics?: BacktestMetrics; equity_curve?: BacktestEquityPoint[]; regime_breakdown?: BacktestRegimeRow[] }`
- **API Endpoints & Payloads:**
  - `POST /api/backtest/run` -> `{ symbol: string, strategy: string, initial_capital: number, cost_bps: 5.0, slippage_bps: number }` -> `BacktestResult`
- **Preserved Hooks & IDs:** `data-testid="pro-tools-toggle"` (`aria-label="Pro Tools: Quant Lab Backtester"`, `aria-expanded`), `data-testid="backtester-controls"`, `data-testid="backtest-equity-chart"`, `#equityGrad`.
- **Child Dependencies:** `StrategyShootout` (`symbol={selectedSymbol}`).

---

## 2. Portfolio Workspace

### `src/frontend/components/portfolio/demoPortfolioData.ts`
- **Data Shapes:**
  - `PortfolioHoldingItem` (`PortfolioHolding`): `{ symbol, name, sector, shares, buy_price, avg_price?, current_price, invested_amount, current_value, unrealized_pnl, unrealized_pnl_pct, pnl?, pnl_pct?, weight, target_weight?, prev_close_price?, pnl_1d, pnl_1d_pct, day_change_pct?, regime_suitability? }`
  - `BenchmarkComparison`: `{ portfolio_return_pct, nifty_return_pct, bank_fd_return_pct, alpha_vs_nifty, alpha_vs_fd }`
  - `PortfolioData` (`Portfolio`): adds `rebalance_alert?: { is_rebalance_recommended: boolean; trigger_reason?: string }` alongside `portfolio_id`, `name`, `initial_capital`, `cash`, `invested_capital`, `current_value`, `total_pnl`, `total_pnl_pct`, `pnl_1d`, `pnl_1d_pct`, `max_drawdown_pct`, `holdings`, `benchmark_comparison`, `initial_regime`, `current_regime`, `risk_persona`, `horizon`, `created_at`, `as_of_date`, `is_demo?`, `alpha?`, `beta?`, `var_1d_pct?`, `target_drift_pct?`, `risk_metrics?`.
  - `CompoundingYearlyPoint` & `CompoundingTrajectoryData`: 10-year GBM quantile (`q10`, `q50`, `q90`) + 7% Bank FD trajectory structures.
- **Exports:** `DEMO_HOLDINGS`, `getDemoPortfolio()`, `getDemoCompoundingTrajectory(initialLumpSum = 100000)`.

### `src/frontend/components/portfolio/PortfolioPage.tsx`
- **Store Dependencies (`useAppStore`):** `portfolios`, `activePortfolioId`, `setActivePortfolioId`, `setPortfolios`, `setActiveTab`, `riskPersona`, `openModal`.
- **Services & Hooks:** `useAbortableRequest` (`"portfolio-compounding"`), `marketStream.subscribe` (`MarketTick`).
- **API Endpoints & Payloads:**
  - `GET /api/v1/portfolios` -> `PortfolioData[]`
  - `POST /api/portfolio/compounding` -> `{ portfolio_id: string, initial_lump_sum: number, tenure_years: 10 }` -> `CompoundingTrajectoryData` (fallback: `getDemoCompoundingTrajectory`)
- **Handlers:**
  - `handleCreatePortfolio(data: { name: string; capital: number; riskPersona: RiskPersona }): Promise<void>`
  - `handleDeleteActivePortfolio(): void`
  - `handleApplyRebalance(): Promise<void>`
  - `openModal("orderSheet")`

### `src/frontend/components/portfolio/DemoPortfolio.tsx`
- **Props:** `{ onNavigateToGrow: () => void }`
- **Composes:** `PortfolioHeroCard` (`isDemo={true}`), `HoldingsTable` (`isDemo={true}`), `CompoundingTrajectoryChart` (`isDemo={true}`).

### `src/frontend/components/portfolio/PortfolioHeroCard.tsx`
- **Props:** `{ portfolio: Portfolio; isDemo?: boolean }`
- **Preserved Labels:** `"Demo preview"` (matches `/DEMO PREVIEW/i`), `"Live stream"`, `"Current value"`, `"Alpha vs NIFTY"`, `"1D returns"`, `"Total returns"`, `"Invested capital"`, `"Cash buffer"`.

### `src/frontend/components/portfolio/HoldingsTable.tsx`
- **Props:** `{ holdings: PortfolioHolding[]; isDemo?: boolean; riskMetrics?: Partial<RiskProvenanceMetrics> }`
- **Composes:** `RiskProvenanceStatStrip` above scrollable `role="region" aria-label="Holdings and allocations"`.

### `src/frontend/components/portfolio/RiskProvenanceStatStrip.tsx`
- **Props:** `{ metrics?: Partial<RiskProvenanceMetrics>; holdings?: PortfolioHolding[]; isDemo?: boolean; className?: string }`
- **Hook Dependencies:** `useMarketClock()`.
- **Accessibility:** `role="region" aria-label="Portfolio risk exposure and data provenance"`.

### `src/frontend/components/portfolio/RebalanceBanner.tsx`
- **Props:** `{ portfolioId: string; isRebalanceRecommended: boolean; triggerReason?: string; onApplyRebalance: () => Promise<void> | void; isApplying?: boolean; estimatedRebalanceOrders?: Array<{ symbol: string; action: string; shares: number; price: number }> }`
- **Dependencies:** `calculateIndianStatutoryFriction(orders)`.

### `src/frontend/components/portfolio/CompoundingTrajectoryChart.tsx`
- **Props:** `{ trajectory: CompoundingTrajectoryData; isDemo?: boolean }`
- **Dependencies:** `react-chartjs-2` (`Line`, `useRef<ChartJS<"line"> | null>`), `useTheme()`. Resolves live Cobalt CSS custom properties from `tokens.css` with `oklch(...)` fallbacks (zero raw hex literals).

### `src/frontend/components/portfolio/CreatePortfolioModal.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void; onCreate: (data: { name: string; capital: number; riskPersona: RiskPersona }) => Promise<void> | void; onOpenGrowWizard?: () => void }`
- **Preserved IDs & Labels:** `#portfolio-name-input` (`"Portfolio / Goal Name"`), `#initial-capital-input` (`"Initial Virtual Capital (₹)"`), `"Risk Persona"`, `"Create Virtual Portfolio"`, `"Build guided basket via Grow Wizard"`.

---

## 3. Modals & Overlays

### `src/frontend/components/modals/ModalRoot.tsx`
- **Store Dependencies (`useAppStore`):** `activeModal`, `modalPayload`, `closeModal`, `openModal`, `activePortfolio`, `portfolios`, `setActiveTab`.
- **Modal Registry:** `"nitibot"` (`NitiBotModal`), `"notifications"` (`NotificationDrawer`), `"review"` (`WriteReviewModal`), `"concept"` (`ConceptDetailModal`), `"competitors"` (`CompetitorBenchmarkModal`), `"orderSheet"` (`OrderSheetModal`), `"reportCard"` (lazy `PortfolioReportCard`).
- **Behavior:** Listens to `window` `popstate` to close topmost open modal; persistent Cobalt FAB (`aria-label="Ask NitiBot AI"`).

### `src/frontend/components/modals/NitiBotModal.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void }`
- **Store Dependencies:** `activeRegime`, `currentBasket`, `activePortfolio`, `nitibotSessionId`.
- **API Endpoints & Payloads:**
  - `GET /api/chat/status` -> `{ available?: boolean }`
  - `POST /api/chat` (key `"nitibot-chat"`) -> `{ message: string, session_id: string, context: { regime: string, basket_id?: string, portfolio_value?: number } }` -> `{ reply?: string, sources?: string[] }`
- **Handlers:** `handleSendMessage(textToSend?: string)`.

### `src/frontend/components/modals/NotificationDrawer.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void }`
- **API Endpoints:** `GET /api/alerts` (key `"fetch-alerts"`, polled every `45000ms` while `isOpen`).
- **Services:** `subscribeUserToPush()`.
- **Handlers:** `setActiveCategory(cat)`, `handleMarkAllRead()`, `handleSubscribePush()`.

### `src/frontend/components/modals/OrderSheetModal.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void; portfolio: PortfolioData | null }`
- **Preserved Hook:** `data-testid="statutory-friction-breakdown"`.
- **Handlers:** `handleCopy()` (writes active format to `navigator.clipboard`, surfaces `role="alert"` on rejection), `handleDownloadCsv()` (downloads `quantniti_orders_<name>.csv`).

### `src/frontend/components/modals/PortfolioReportCard.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void; portfolio: PortfolioData | null }`
- **Preserved ID:** `#quantniti-printable-report`.
- **Handlers:** `handlePrint()` (`window.print()`).

### `src/frontend/components/modals/WriteReviewModal.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void; targetType?: "stock" | "basket" | "portfolio" | "strategy" | "platform"; targetId?: string; onSuccess?: () => void }`
- **API Endpoints & Payloads:**
  - `POST /api/v1/reviews/submit` (key `"submit-review"`) -> `{ target_type, target_id, user_name, rating, title, review_text, claimed_return_pct, claimed_duration: "6M" }` -> `{ is_approved?: boolean, verification_badge?: string, audit_summary?: string, rejection_reason?: string, audit_details?: { audit_notes?: string } }`

### `src/frontend/components/modals/ConceptDetailModal.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void; concept?: ConceptDetailData | null }`
- **Store Dependencies:** `learnedConcepts`, `toggleLearnedConcept`.

### `src/frontend/components/modals/CompetitorBenchmarkModal.tsx`
- **Props:** `{ isOpen: boolean; onClose: () => void; onNavigateToGrow?: () => void }`
- **Local State:** `capital: number` (`100000`), `expenseRatioPct: number` (`1.5`).


---

## 4. Verification & Cross-Vendor Audit Log

- **Baseline Pre-Flight (`.hallmark/before.json`):** `6 links`, `1 field`, `140 handlers`, `27 test hooks`, `8 IDs` (`0 FAIL, 22 REFLEX, 67 WARN, 1 NOTE`).
- **Final Typecheck (`node ./node_modules/typescript/bin/tsc --noEmit`):** Exit 0 (0 errors).
- **Final Production Build (`node ./node_modules/vite/bin/vite.js build`):** Exit 0 (`dist/` built in 4.22s).
- **Final Sloplint Contract Check (`node .agents/skills/hallmark/scripts/sloplint.mjs src/frontend --genre modern-minimal --scope app --kept`):** Exit 0 (`0 FAIL, 0 REFLEX, 0 WARN` across 64 files; preserved `links 6/6, fields 1/1, handlers 140/140, test hooks 27/27`, reducing `22 REFLEX` to `0 REFLEX`).
- **Headless Sloplint Render (`sloplint --render`):** Not run by `sloplint.mjs` (`render tier not run: no Chrome or Chromium found; set CHROME_PATH` in WSL2). Replaced by full Antigravity live browser inspection below.
- **Vitest Unit & Integration Suite (`node ./node_modules/vitest/vitest.mjs run`):** `38/39` test files passing, `159/160` tests passing. Sole failure is the pre-existing IST-hours assertion in `tests/frontend/portfolio/RiskProvenanceStatStrip.test.tsx:77` (`expect(screen.getByText(/NSE:/i))`, which renders `"Authoritative EOD 15:30 IST · Reopens Wed 09:15 IST"` outside NSE `09:15–15:30 IST` hours).
- **Antigravity Browser Verification (`1440×900` Desktop & `390×844` Mobile, Light & Dark):**
  - Initial 9-item sweep (`#/home`, `#/explore`, `#/learn`, `#/grow`, `#/portfolio`, `#/landing`, `OnboardingHero`, `AuthModal`, `NitiBotModal`, `NotificationDrawer`, `StockProfileModal`) caught and fixed 9 defects (`icon.svg` base-path 404, `PortfolioHeroCard` 2x2 overlap, `ModalSheet` portal + `--color-scrim` centering, desktop `md:hidden` FAB overlap, `#/landing` duplicate chrome, negative currency `-₹` and `Alpha (Ann)` formatting, portfolio switcher wrapping, mobile 3-column `HoldingsTable`, and `GrowPage` `Step X of 3` + ESG labels + `LearnPage` `lg:grid-cols-12` layout).
  - Final confirming pass (`http://localhost:5173`) passed all 4 checks (`#/home` `max-w-7xl` alignment, `#/portfolio` `CompoundingTrajectoryChart` dark/light palette re-theming, `#/grow` `AllocationDonut` dark/light rendering through Steps 1→3, and `#/explore` search filter guard) with `0` console/page errors and `0` HTTP `4xx`/`5xx` responses.
- **WSL2 Cross-Vendor Audit (`opencode run -m opencode/deepseek-v4.1-flash-free`):** Confirmed 0 missing handlers/test hooks/IDs/routes; caught reactive theme reading in `AllocationDonut.tsx` & `CompoundingTrajectoryChart.tsx`, `HomePage.tsx` `max-w-7xl` consistency, `ExplorePage.tsx` array item guard, `ProgressBar.tsx` `useReducedMotion()`, and `apiUrl(...)` consistency—all resolved and re-verified. Note left for follow-up outside Page Batches: `src/frontend/store/useAppStore.ts` retains legacy `any` fields to keep untouched store unit tests intact.
- **12-Column Bento Grid Refactor (`HomePage`, `PortfolioPage`, `DemoPortfolio`, `PortfolioHeroCard`, `CompoundingTrajectoryChart`):**
  - Replaced `HomePage` 2-col rows with explicit `lg:grid-cols-12` Bento tiers (`5+7` rail/radar, `5+7` picks/simulator, `7+5` learn/video, `12` Quant Mastery Lab strip) and `PortfolioPage`/`DemoPortfolio` summary `5+7` Bento split.
  - Fixed active portfolio switcher pill contrast in Dark Mode (`bg-ink text-paper shadow-card`).
  - **Final Gates Post-Bento:** `tsc --noEmit` (exit 0), `vite build` (`3.86s`, exit 0), `sloplint --kept` (`0 FAIL, 0 REFLEX, 0 WARN` across 64 files; `links 6/6, fields 1/1, handlers 140/140, test hooks 27/27`), `vitest` (`38/39` files, `159/160` tests; sole failure is pre-existing IST-hours check in `RiskProvenanceStatStrip.test.tsx:77`).
  - **Final Bento Browser QA (`1440×900` Light/Dark & `390×844` Mobile):** Verified flush tier heights (`374.09px`, `394.65px`, `577.69px` on `#/home`; `484.68px` on `#/portfolio`), crisp Dark Mode active pill contrast, clean single-column mobile stack, `#/explore`/`#/grow`/`#/learn` sanity checks, `0` console errors, and `0` HTTP `4xx`/`5xx` errors.

---

## 5. Backend Contract Sync Reconciliation (`.hallmark/BACKEND_SYNC_REPORT.md`)

- **Reconciled:** `BacktestCompareResponse`, `ShootoutResponse`, `ExploreStockSummary` (on `/api/v1/stocks/explore`), and `AuthResponse.user: UserResponse` are now explicitly typed in Pydantic v2 (`src/app/core/models.py`, `src/app/api/routes/backtest.py`, `src/app/api/routes/auth.py`, `src/app/api/app.py`).
- **Verification:** `.venv/bin/pytest -q --tb=short` (`344 passed`), live OpenAPI/endpoint/SSE smoke checks on `127.0.0.1:8000`, and E2E browser verification on `http://localhost:5173/static/dist/` (`0` unexpected `4xx`/`5xx` responses).

