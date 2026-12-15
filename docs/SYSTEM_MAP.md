# QuantNiti — Ground-Truth System Map

> **Audit Scope:** Strictly read-only runtime wiring audit of `src/`, `scripts/`, `start_all.py`, `android/`, deployment configs, Alembic migrations, and on-disk SQLite databases. Existing prose documentation (`README.md`, `docs/*`) was excluded as untrusted.

---

## 1. Entrypoints & Bootstrap Wiring

### 1.1 Runtime Entrypoints

| Surface | Entrypoint | Invocation / Binding | Notes |
|---|---|---|---|
| **ASGI App Module** | `src/app/api/app.py:278` (`app = create_app()`) | `uvicorn app.api.app:app --app-dir src` | Evaluates `create_app()` and builds all 10 service singletons at **import time** |
| **Local All-in-One** | `start_all.py:155-188` (`main`) | `python start_all.py` | `os.chdir(REPO_ROOT)`, conditionally runs `npm run build`, spawns `uvicorn` on `0.0.0.0:$PORT` |
| **Production Server** | `scripts/serve_production.py:23-70` (`main`) | `python scripts/serve_production.py` | `uvicorn.run("app.api.app:app", workers=WEB_CONCURRENCY|WORKERS|1, proxy_headers=True, forwarded_allow_ips="*")`; does **not** `os.chdir(repo_root)` |
| **LAN / Mobile Dev** | `scripts/serve_mobile.py:57-129` (`main`) | `npm run mobile:serve` | `os.chdir(repo_root)`, spawns `uvicorn` on `0.0.0.0:$PORT` (no Vite rebuild) |
| **Frontend Dev (HMR)** | `vite.config.ts:77-100`, `index.html:27` -> `src/frontend/main.tsx` | `npm run dev` (`0.0.0.0:5173`) | `base: "/static/dist/"`; proxies `/api` -> `http://127.0.0.1:8000`; `backendStaticPlugin` serves `/manifest.json` and `/static/*` from `src/app/static/` |
| **Frontend Prod Build** | `package.json:8` (`tsc && vite build`), `vite.config.ts:101-115` | `npm run build` | Outputs to `src/app/static/dist/`; `serviceWorkerPlugin` renders `src/frontend/serviceWorker.template.js` -> `src/app/static/dist/sw.js` |
| **DB Migrations CLI** | `src/app/db/migrate.py:39-41`, `alembic.ini:4-6` | `python -m app.db.migrate` / `uv run alembic upgrade head` | `script_location = src/app/db/migrations`, `prepend_sys_path = src` |
| **Container & Proxy** | `Dockerfile:10-67`, `docker-compose.yml:1-46`, `Caddyfile:1-16` | `docker compose up -d --build` | Multi-stage Node 20 + Python 3.12; Caddy terminates TLS on `quantniti.jayadityadev.tech` -> `quantniti:8000` |
| **Android APK Build** | `scripts/build_apk.py:20-88`, `android/.../MainActivity.java` | `npm run apk:build` | Builds Vite bundle, copies `dist/` + `manifest.json` into Android assets, runs `gradle assembleDebug` |
| **Workers / Cron** | **None** | N/A | Zero Celery/RQ/APScheduler/cron/background worker processes exist in `src/` |

### 1.2 Import-Time & Lifespan Execution Chain

1. **`src/app/core/config.py:126`** (`settings = Settings()`):
   - Reads kwargs > `os.environ` > `REPO_ROOT / ".env"` (unless `QUANTNITI_DISABLE_DOTENV=1`) > defaults.
   - If `jwt_secret` is unset and `environment != "production"`, calls `_load_or_create_jwt_secret(Path("./data/.jwt_secret"))` — **writes `./data/.jwt_secret` (`0600`) on import**.
   - Rejects legacy `PUBLISHED_JWT_SECRET` (`config.py:13,111`) and raises `RuntimeError` if `jwt_secret` is empty in `production` (`config.py:116`).
2. **`src/app/db/session.py:82-84`**:
   - `DATABASE_URL = normalize_database_url(settings.database_url)` normalizes `postgres://` / `postgresql://` / `postgresql+asyncpg://` -> `postgresql+psycopg://` (`ssl=` -> `sslmode=`), `sqlite+aiosqlite://` -> `sqlite://`, or falls back to `sqlite:///./data/quantniti.db` (`mkdir`s `./data` on import).
   - Instantiates global `engine` and `SessionLocal` (`expire_on_commit=False, autoflush=False`). SQLite `connect` event (`_sqlite_pragmas`, `session.py:65-71`) enables `PRAGMA foreign_keys=ON` and `PRAGMA journal_mode=WAL`.
3. **`src/app/api/app.py:130-171`** (`create_app()`):
   - Instantiates 10 singleton services and binds them to `app.state` (resolved per-request via `src/app/api/deps.py:21-49`):
     - `market_service` (`MarketDataService` -> `YahooFinanceProvider` + `ParquetMarketCache`)
     - `regime_service` (`RegimeService(market_service)`)
     - `explore_service` (`ExploreService(market_service, regime_service)`)
     - `grow_service` (`GrowService(market_service, regime_service, explore_service)`)
     - `backtest_service` (`BacktestService(market_service, regime_service)`)
     - `portfolio_service` (`PortfolioService(market_service, regime_service, grow_service)` -> `PortfolioRepository`)
     - `nitibot_service` (`NitiBotService(regime_service, grow_service)`)
     - `alert_service` (`AlertService()`)
     - `review_service` (`ReviewService(agent=ReviewVerificationAgent(portfolio_service, grow_service, backtest_service, market_service))` -> `ReviewRepository`)
     - `tick_stream` (`MarketTickStream(market_service)`)
4. **FastAPI Lifespan (`src/app/api/app.py:62-72`)**:
   - **Startup:** Runs blocking `upgrade_to_head()` (`src/app/db/migrate.py:30-36`). On exception: logs only `type(exc).__name__` and re-raises **only** when `settings.environment == "production"`.
   - **Shutdown:** No cleanup hook (`engine.dispose()` / SSE teardown absent).

### 1.3 Middleware Stack (Outermost -> Innermost)

Verified via Starlette middleware construction in `src/app/api/app.py:91-127`:
1. `ServerErrorMiddleware` — owns `global_exception_handler` (`app.py:101-113`: catches `Exception` -> 500 JSON). **Wraps outside `CORSMiddleware`**.
2. `CORSMiddleware` (`app.py:91-98`) — `allow_credentials=True`, `allow_origins` (`localhost`/`127.0.0.1` ports `5173/8000/3000`, `https://quantniti.jayadityadev.tech`), `allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|.*\.jayadityadev\.tech|quantniti\.jayadityadev\.tech)(:\d+)?$"`.
3. `ExceptionMiddleware` — owns `HTTPException`, `RequestValidationError`, `MarketDataUnavailableError` -> 503 (`app.py:115-120`), `PortfolioNotFoundError` -> 404 (`app.py:122-127`).
4. `AsyncExitStackMiddleware` -> `APIRouter`.
- **Absent:** No FastAPI security-headers middleware (delegated to `Caddyfile:6-11`), no `GZipMiddleware` (delegated to `Caddyfile:4`), no global rate-limiting middleware.

---

## 2. Auth, Session & Permission Architecture

- **JWT & Password Cryptography (`src/app/auth/security.py`)**:
  - Passwords hashed with `bcrypt` (`rounds=12`, UTF-8 truncated to 72 bytes, `security.py:11-28`). Timing-attack mitigation on both `/auth/register` (`routes/auth.py:153`) and `/auth/login` (`_DUMMY_HASH`, `routes/auth.py:121,179`).
  - Tokens signed `HS256` (`security.py:31-92`): access token (`token_type="access"`, TTL 60 min) and refresh token (`token_type="refresh"`, TTL 7 days, single-use `jti` stored in `refresh_tokens`).
  - `POST /api/auth/refresh` (`routes/auth.py:196-239`) executes atomic `DELETE FROM refresh_tokens WHERE jti = :jti AND user_id = :user_id` (`rowcount == 1`), then issues a fresh pair. **No `/api/auth/logout` or revocation endpoint exists.**
- **Dependencies (`src/app/auth/dependencies.py`, `src/app/api/deps.py`)**:
  - `CurrentUserDep` (`get_current_user`, `dependencies.py:34-74`): Bearer access JWT -> loads `User` -> 401 if invalid/missing, 403 if inactive.
  - `OptionalUserDep` (`get_optional_user`, `dependencies.py:90-117`): returns active `User` or `None` (catches all `Exception`, including DB errors, and returns `None`).
  - `require_admin` (`dependencies.py:77-87`): constant-time `hmac.compare_digest` on `X-Admin-Key` vs `settings.admin_api_key`; fails closed (403) when unset.
- **Rate Limiting (`src/app/auth/ratelimit.py:16-59`)**:
  - Process-local in-memory sliding window (`threading.Lock`) applied **only** to `POST /api/auth/register` (`REGISTER_BY_ADDRESS`: 5/600s per IP) and `POST /api/auth/login` (`LOGIN_BY_ADDRESS`: 10/60s per IP; `LOGIN_BY_ACCOUNT`: 8/300s per email).

---

## 3. Backend Route -> Service -> Persistence Wiring

All 13 route modules under `src/app/api/routes/` are mounted under `settings.api_prefix = "/api"` (`src/app/api/app.py:232-247`), exposing **47 API endpoints** (46 sync `def` REST + 1 `async def` SSE, 0 WebSockets) plus 10 static/SPA/APK routes and `/static`.

| Route Group & Endpoints | Handler (`src/app/api/routes/...`) | Auth / Guard | Downstream Service / ML Engine | Persistence / External I/O |
|---|---|---|---|---|
| **Health**<br>`GET /api/health`<br>`GET /api/health/db` | `health.py:17` (`health_check`)<br>`health.py:27` (`database_health_check`) | None | None | `db_session.engine` (`SELECT 1`) |
| **Auth**<br>`POST /api/auth/register`<br>`POST /api/auth/login`<br>`POST /api/auth/refresh`<br>`GET /api/auth/me`<br>`PUT /api/auth/me/persona` | `auth.py:148,172,196,243,259` | None (rate-limited on register/login)<br>Refresh JWT<br>`OptionalUserDep`<br>`CurrentUserDep` | `auth.security` | SQLAlchemy `get_db()`: `users`, `refresh_tokens` |
| **Market Data**<br>`GET /api/market/universe`<br>`GET /api/market/history`<br>`GET /api/market/quote/{symbol}`<br>`GET /api/market/returns`<br>`POST /api/market/sync` | `market.py:29,43,99,112,154` | None (`sync`: `require_admin`) | `MarketDataService` (`data/service.py`), `app.universe` | `ParquetMarketCache` (`./data/cache/*.parquet`), `_quote_cache` (60s RAM), Yahoo Finance (`yfinance`) |
| **Regime**<br>`GET /api/regime/current`<br>`GET /api/regime/history`<br>`POST /api/regime/train` | `regime.py:20,28,38` | None (`train`: `require_admin`) | `RegimeService` (`ml/regime/service.py`) -> `extract_regime_features`, `MarketRegimeClassifier` (3-comp GMM + causal EMA), `MarkovRegimeModel` + Hurst | In-memory fitted GMM/Markov; `^NSEI` & `^INDIAVIX` via `MarketDataService` |
| **Explore**<br>`GET /api/explore/stocks`<br>`GET /api/explore/profile/{symbol}`<br>`GET /api/explore/forecast/{symbol}`<br>`GET /api/explore/esg/{ticker}` | `explore.py:19,30,43,56` | None | `ExploreService` (`ml/forecasting/service.py`) -> `extract_stock_factors`, `MultiHorizonForecaster` (Itô-CAPM + conformal quantiles), `compute_regime_suitability` | `_explore_cache` (60s RAM), `esg_scores.json` (`app.universe`), `MarketDataService`, `RegimeService` |
| **Grow**<br>`POST /api/grow/recommend` | `grow.py:18` | None (`value_errors_as_bad_request`) | `GrowService` (`ml/portfolio/service.py`) -> `HRPOptimizer` (Ledoit-Wolf + recursive bisection), `DiscreteAllocationEngine` (SciPy `milp` + `LIQUIDBEES` sweep), `growth_calculator` | Stateless (no DB write); `MarketDataService`, `RegimeService`, `ExploreService` |
| **Backtest**<br>`POST /api/backtest/run`<br>`GET /api/backtest/compare`<br>`GET /api/backtest/shootout` | `backtest.py:24,48,63` | None (`value_errors_as_bad_request`) | `BacktestService` (`ml/backtest/service.py`) -> `BacktestEngine.run`, `calculate_backtest_metrics`, `core.friction` | Stateless; `MarketDataService`, `RegimeService` |
| **Portfolio & Compounding**<br>`POST /api/portfolios/activate`<br>`GET /api/portfolios`<br>`GET/DELETE /api/portfolios/{id}`<br>`GET /api/portfolio/{id}/rebalance`<br>`POST /api/portfolio/{id}/rebalance/apply`<br>`GET /api/portfolio/{id}/order-sheet`<br>`POST /api/portfolio/compounding` | `portfolio.py:32,46,59,72,88,102,116,131` | `CurrentUserDep` + `owner_id` scoping (`compounding`: `OptionalUserDep`, 401 if `portfolio_id` & guest) | `PortfolioService` (`ml/simulation/service.py`) -> `portfolio.py`, `rebalance.py`, `GrowService`; `generate_compounding_projection` (`ml/portfolio/compounding_engine.py`) | `PortfolioRepository` (`data/storage.py`, own `SessionLocal()`): `portfolios`, `holdings`, `transactions`, `daily_snapshots` |
| **NitiBot Chat**<br>`GET /api/chat/status`<br>`POST /api/chat` | `chat.py:17,27` | **None** (no auth, no rate limit) | `NitiBotService` (`ml/assistant/service.py`) -> `RAGContextBuilder`, `ConversationMemoryManager`, `GeminiClientAdapter` (`gemini-2.5-flash`) | In-memory `_sessions` (keyed by `session_id` only), Google Gemini API (`GEMINI_API_KEY`), `literacy._get_literacy_data` |
| **Literacy**<br>`GET /api/literacy/all`<br>`GET /api/literacy/{key}` | `literacy.py:38,58` | None | Static loader (`routes/literacy.py:12-34`) | `src/app/data/literacy_cards.json` (31 cards, module RAM cache) |
| **Streaming (SSE)**<br>`GET /api/stream/ticks` (`async def`) | `stream.py:15` | None (no rate limit) | `MarketTickStream.stream_ticks` (`data/streaming.py:76-117`) | `asyncio.to_thread(MarketDataService.get_latest_quote)` (NSE 09:15–15:30 IST) |
| **Alerts & Push**<br>`GET/DELETE /api/alerts`<br>`POST /api/alerts/evaluate`<br>`PATCH /api/alerts/{id}/read`<br>`POST /api/alerts/mark-all-read`<br>`GET /api/notifications/vapid-public-key`<br>`POST /api/notifications/{subscribe,test-push}` | `alerts.py:32,53,78,87,94,105,111,118` | `CurrentUserDep` (`vapid-public-key`: None) | `AlertService` (`ml/alerts/service.py`) -> `ml/alerts/evaluator.py` | Own `SessionLocal()`: `alerts`, `push_subscriptions` (write-only); in-memory `_last_alert_time`/`_last_regime`; **no Web Push client** |
| **Reviews**<br>`POST /api/reviews/submit`<br>`GET /api/reviews/{target_type}/{target_id}`<br>`POST /api/reviews/verify-preview` | `reviews.py:26,35,50` | `CurrentUserDep` + `_require_own_portfolio` (`GET`: None) | `ReviewService` (`ml/reviews/service.py`) -> `ReviewVerificationAgent` (Tier 1 regex -> Tier 2 factcheck -> Tier 3 Gemini LLM) | `ReviewRepository` (`data/reviews_repo.py`, own `SessionLocal()`): `reviews`; Gemini API (`GEMINI_API_KEY`) |
| **Static / SPA / APK**<br>`/static`, `/`, `/app`, `/client`, `/vite`, `/manifest.json`, `/sw.js`, `/offline.html`, `/download/apk`, `/apk`, `/{full_path:path}` | `app.py:178-272` | None | `FileResponse` / `StaticFiles` | `src/app/static/`, `src/app/static/dist/`, `build/apk/` |

---

## 4. Database Schema, Migrations & Non-SQL Storage

### 4.1 Active SQLAlchemy Tables (`src/app/db/models.py`)

| Table | ORM Class | PK | Foreign Keys | Key Indexes / Missing Constraints |
|---|---|---|---|---|
| `users` | `User` (:29) | `id` `String(36)` | — | `UNIQUE ix_users_email(email)` |
| `portfolios` | `PortfolioRecord` (:55) | `id` `String(64)` | `owner_id -> users.id` CASCADE (omitted on SQLite via Alembic) | `ix_portfolios_owner_id` |
| `holdings` | `HoldingRecord` (:99) | `id` `Integer` | `portfolio_id -> portfolios.id` CASCADE | `ix_holdings_portfolio_id`; missing `target_weight` column |
| `transactions` | `TransactionRecord` (:127) | `id` `String(64)` | `portfolio_id -> portfolios.id` CASCADE | `ix_transactions_portfolio_id`; write-only initial BUYs (rebalances never logged) |
| `daily_snapshots` | `DailySnapshotRecord` (:148) | `id` `Integer` | `portfolio_id -> portfolios.id` CASCADE | `ix_daily_snapshots_portfolio_id`, `ix_daily_snapshots_date`; no unique `(portfolio_id, date)` |
| `reviews` | `ReviewRecord` (:171) | `id` `String(64)` | `author_id -> users.id` CASCADE (omitted on SQLite via Alembic) | `ix_reviews_{author_id,target_type,target_id,status}`; no `title`/`metadata` columns |
| `alerts` | `AlertRecord` (:195) | `id` `String(128)` | `user_id -> users.id` CASCADE (`portfolio_id` has **no FK/index**) | `ix_alerts_user_id` |
| `push_subscriptions` | `PushSubscriptionRecord` (:217) | `id` `Integer` | `user_id -> users.id` CASCADE | `ix_push_subscriptions_user_id`; no unique `(user_id, endpoint)`; **never read** |
| `refresh_tokens` | `RefreshTokenRecord` (:232) | `jti` `String(64)` | `user_id -> users.id` CASCADE | `ix_refresh_tokens_user_id`; **no index on `expires_at`** |

### 4.2 Alembic Migrations (`src/app/db/migrations/versions/`)
- `0001_baseline.py` (11 tables: 6 active + 5 orphaned legacy workspace tables) -> `0002_user_risk_persona.py` (`users.risk_persona`) -> `0003_user_owned_data.py` (`owner_id`, `author_id`, `alerts`, `push_subscriptions`, `refresh_tokens`) -> `0004_portfolio_max_drawdown.py` (`portfolios.max_drawdown_pct`).
- **None** of `0001..0004` define `downgrade()` (`alembic downgrade` raises `AttributeError`).

### 4.3 On-Disk / In-Memory State Outside SQLAlchemy
- **Parquet Market Cache:** `./data/cache/*.parquet` (64 files, 12h TTL, shared globally, non-atomic overwrites in `src/app/data/cache.py:51`).
- **JWT Secret File:** `./data/.jwt_secret` (`0600`, auto-created in non-prod by `src/app/core/config.py:87-107`).
- **Static JSON Data:** `src/app/data/esg_scores.json` (105 symbols), `src/app/data/literacy_cards.json` (31 cards).
- **Process-Local Ephemeral Caches & State (lost on restart, not shared across workers):** `MarketDataService._quote_cache` (60s, unlocked), `ExploreService._explore_cache` (60s, unlocked), `MarketRegimeClassifier._fitted` & `MarkovRegimeModel` (partially unlocked), `PortfolioService._lock` (`threading.RLock`, process-local only — does not prevent cross-worker lost updates or deleted-portfolio resurrection via `PortfolioRepository.save_portfolio` upsert under `WEB_CONCURRENCY > 1`), `ConversationMemoryManager._sessions` (2h TTL, unbounded count, **not user-scoped**), `AlertService._last_alert_time`/`_last_regime`, `auth/ratelimit.py` (`LOGIN_BY_*`, `REGISTER_BY_ADDRESS`).

---

## 5. Frontend Routing, State & API Wiring (`src/frontend/`)

- **Bootstrap:** `index.html:27` -> `src/frontend/main.tsx` (PWA install listener + PROD `/sw.js` registration) -> `App.tsx` (`ThemeProvider` -> `ErrorBoundary` -> `HashRouter` -> `AppShell`).
- **Guards & Routes (`components/layout/AppShell.tsx`, `routeGuards.tsx`, `AppLayout.tsx`):**
  - `/` (`LandingPage`, eager, `LandingOnly`), `/landing` (redirect `/`)
  - `/login` (`LoginPage`, lazy, `SignedOutOnly`), `/signup` (`SignupPage`, lazy, `SignedOutOnly`)
  - `/onboarding` (`OnboardingPage`, lazy, `NeedsOnboarding`)
  - `/*` (`AppLayout`, lazy, `RequireOnboarded`) -> `/home`, `/learn`, `/explore`, `/grow`, `/portfolio`, `/architecture` (all `React.lazy`; unknown paths redirect to `/home`).
- **Global Sheets (`ModalRoot.tsx` + `useAppStore.openModal` pushing `window.history`):** `nitibot`, `notifications`, `review`, `competitors`, `orderSheet`. **Component-local modals (no history entry):** `StockProfileModal`, `CreatePortfolioModal`, `ConceptSheet`, `VideoSheet`.
- **API Client (`src/frontend/api/client.ts` & `endpoints.ts`):**
  - All 29 functions in `endpoints.ts` route through `apiRequest` (`API_PREFIX = "/api"` via `config.ts:apiUrl`).
  - Automatically attaches Bearer token from `quantniti_auth_session` (unless `token: null` or explicit string); on 401 runs single shared-flight `POST /api/auth/refresh`, retries once, else fires `onExpired` -> `logout(SESSION_ENDED_NOTICE)`.
  - Startup session check (`AppShell.tsx:19-42` -> `services/authSession.ts:70-98`) calls `GET /api/auth/me` -> refreshes if guest -> syncs `risk_persona`.
  - SSE stream: `MarketStreamClient` (`services/marketStream.ts:33,42`) opens `new EventSource("/api/stream/ticks")` (subscribed only by `MarketPulse` on `/home` and `useLivePortfolioPrices` on `/portfolio`).
- **State & Browser Storage (`store/useAppStore.ts`, `api/session.ts`):**
  - `localStorage`: `quantniti_auth_session`, `quantniti_onboarded`, `quantniti_risk_persona`, `quantniti_learned_concepts`, `quantniti_portfolios` (guest `local_*` only), `quantniti_active_portfolio_id`, `quantniti_theme`, `quantniti_ios_pwa_dismissed`.
  - `sessionStorage`: `quantniti_onboarding_draft`.

---

## 6. Dead / Unreachable / Orphaned Code & Artifacts

### Backend & Database
- **5 Orphaned Legacy DB Tables** in `src/app/db/migrations/versions/0001_baseline.py:37-95` (zero ORM models or runtime callers): `workspaces`, `portfolio_baskets`, `basket_holdings`, `risk_calibrations`, `paper_trade_orders`.
- **Orphaned SQLite DB & Bytecode:** `./quantniti.db` (root, legacy 6-table schema, completely unread); stale `.pyc` files for deleted modules (`src/app/api/routes/__pycache__/workspace.cpython-312.pyc`, `src/app/core/__pycache__/{market_clock,models}.cpython-312.pyc`).
- **Dead Data Module:** `src/app/data/liquidity.py` (`LiquidityFilterEngine`, `filter_universe_by_liquidity`, `REFERENCE_LIQUIDITY_METRICS`, etc.) — **0 imports anywhere in `src/app/`**.
- **Write-Only / Dead Storage & Push Pipeline:**
  - `push_subscriptions` table (`models.py:217`) and `AlertService.count_push_subscriptions` (`ml/alerts/service.py:183`) — subscriptions are stored, never read; `DEFAULT_VAPID_PRIVATE_KEY` is never used; no Web Push sender exists.
  - `DailySnapshotRecord.benchmark_nifty_price` (`models.py:165`) — always `NULL`.
  - `TransactionRecord` (`models.py:127`) — initial BUYs written, rebalances never written, never read by any route (`PortfolioRepository.get_transactions` & `get_daily_snapshots` at `data/storage.py:306,330` have 0 callers in `src/app/` and lack `owner_id` filtering).
- **Dead Injected Dependencies & Unreachable ML Branches:**
  - `ReviewVerificationAgent.grow_service` and `.backtest_service` (`ml/reviews/agent.py:42,44`, wired in `api/app.py:155,157`) — never referenced; basket/strategy fact-checks use hardcoded constants.
  - `generate_broker_order_sheet(..., rebalance_alert=...)` (`ml/simulation/rebalance.py:213,219-233`) — unreachable because `PortfolioService.get_order_sheet()` (`ml/simulation/service.py:220`) always omits `rebalance_alert`.
  - `build_trust_card_pillars(..., empirical_hit_rate_pct=...)` (`ml/portfolio/growth_calculator.py:158`) — never passed by `GrowService`.
  - `AlertService.get_alerts(type=..., unread_only=...)` SQL filters (`ml/alerts/service.py:120-128`) — bypassed by `routes/alerts.py:39`, which filters in Python.
  - Runtime-unused ML/data/model methods (test/script-only): `HRPOptimizer.optimize` (`hrp.py:435`), `MarketRegimeClassifier.predict_single` (`classifier.py:244`), `MarketRegimeClassifier.median_vol`/`median_vix`/`scaler`/`feature_columns` (`classifier.py:45-46,80-123`), `ConversationMemoryManager.clear_session` (`memory.py:69`), `ParquetMarketCache.invalidate`/`get_cached_symbols` (`cache.py:96,109`), `User.to_dict` (`models.py:44`).
- **Dead Config, Env Vars & Schema Fields:**
  - `QUANTNITI_USE_VITE` (`Dockerfile:55`, `docker-compose.yml:32`) — never read.
  - `Settings.{default_nifty50_baseline, default_vix_baseline, rbi_repo_rate}` (`core/config.py:52-54`) — runtime uses `app.universe.DEFAULT_*`.
  - `default_slippage_bps` param & `sym`/`stampDuty` locals in `src/app/core/friction.py:57,67,74,91,139`.
  - Ignored/duplicate schema fields: `CreatePortfolioRequest.basket_id` (`schemas/portfolio.py:113`), `PortfolioHolding.target_weight` (`schemas/portfolio.py:22`), `ReviewSubmissionRequest.title` / `ReviewItem.{title,metadata}` (`schemas/reviews.py:29,41,50`), `BasketAllocationItem.shares_approx` (`schemas/basket.py:23`, exact duplicate of `shares`).
- **Dead / Stale Static Assets & Backend Routes Unused by SPA:**
  - `src/app/static/icon.svg` (unreferenced byte-identical duplicate of `icons/icon.svg`); `src/app/static/sw.js` (tracked fallback precaching 7 deleted asset hashes); `src/app/static/offline.html:157` (invalid `<link href="/static/styles.css">` inside `<style>` referencing non-existent CSS).
  - Backend endpoints with zero frontend callers: `GET /api/market/{universe,history,returns}`, `GET /api/regime/history`, `GET /api/explore/{forecast/{symbol},esg/{ticker}}`, `GET /api/portfolios/{portfolio_id}`, `GET /api/portfolio/{portfolio_id}/order-sheet`, `GET /api/literacy/{key}`, `DELETE /api/alerts`, `POST /api/notifications/test-push`, `POST /api/reviews/verify-preview`, `GET /download/apk`, `GET /apk`.

### Frontend (`src/frontend/`)
- `src/frontend/services/pwaService.ts:19,24,28`: Custom events `"quantniti:pwa-installable"`, `"quantniti:pwa-installed"`, and exported `getDeferredInstallPrompt()` have zero listeners/callers.
- `src/frontend/utils/formatters.ts:36`: `formatCompactRupees` has zero callers.
- `src/frontend/api/types.ts:658`: `TokenRefreshResponse` exported but bypassed by inline type in `api/client.ts:179`.

---

## 7. Cross-Layer Mismatches (Frontend <-> Backend <-> Database)

| # | Boundary | Layer A (Actual) | Layer B (Actual) | Runtime Consequence |
|---|---|---|---|---|
| 1 | **FE -> BE** | `Step2Horizon.tsx:62-74,174-183` defaults to `6M` preset (displaying `9M` on inactive slider) and emits `1M`–`36M` once dragged in `POST /api/grow/recommend` | `schemas/basket.py:97-103` validates `{"1M","3M","6M","12M"}` before `GrowService` runs (`ml/portfolio/service.py:67-69` also raises `ValueError` -> `400` via `deps.py:44-49`) | **HTTP 422** from schema on 32/36 custom slider values |
| 2 | **FE -> BE** | `NitiBotModal.tsx:43-47` sends `context: { regime: string, basket_id: string, portfolio_value: number }` | `ml/assistant/context_builder.py:50-51,80-87` requires `regime: dict`, `basket: dict`, ignores `basket_id`/`portfolio_value`; `assistant/service.py:136` omits `message` from `user_context` | All frontend chat context & literacy query matching silently discarded; falls back to generic ₹50k/6M/Balanced basket |
| 3 | **FE -> BE** | `marketStream.ts:33` connects to `GET /api/stream/ticks` with **no `symbols` query param** | `data/streaming.py:22,84` streams only 7 hardcoded `DEFAULT_SYMBOLS` | 45+ universe holdings in `useLivePortfolioPrices` never receive live SSE ticks |
| 4 | **FE -> BE** | `WriteReviewModal.tsx:38` accepts 1–4 char comments & sends `title`; `AuthForm.tsx:13-22` has no 72-char password max; `ProToolsBacktester.tsx` omits `BOLLINGER_BANDS` and capital/slippage bounds | `schemas/reviews.py:28` requires `review_text` `min_length=5` and drops `title`; `routes/auth.py:43,57` caps password at 72 chars; `schemas/backtest.py` enforces capital/slippage bounds | Unexpected HTTP 422 rejections & silent field loss |
| 5 | **BE -> BE** | `CreatePortfolioRequest` (`schemas/portfolio.py:112,114`) accepts `capital <= ₹10 Cr` and arbitrary `horizon`; `GrowService.recommend_basket` returns `allocations=[]` when stock histories are unavailable | `GrowService.recommend_basket` (`ml/portfolio/service.py:64-69`) rejects `capital > ₹1 Cr` / `< ₹1,000` or non-preset `horizon` (rebalance routes omit `value_errors_as_bad_request`); `compute_rebalance_diff` (`rebalance.py:71,142,165`) treats empty targets as `target_shares=0` (`SELL` all) | **HTTP 500** on out-of-range portfolios, or **100% liquidation to cash** if rebalance is applied during stock-history outage |
| 6 | **BE -> BE** | `BacktestService.run_strategy_shootout` (`ml/backtest/service.py:315-330`) returns `"error": str(e)` + zeroed metrics on failure | `ShootoutStrategyItem` (`schemas/backtest.py:145-158`) defines no `error` field | FastAPI silently strips `error` and serves HTTP 200 fabricated `0.0` metrics marked `best_in_class: true` |
| 7 | **BE -> DB (Postgres)** | `ReviewSubmissionRequest.target_id` (`max_length=100`); `CreatePortfolioRequest.{name,horizon}` & `RegisterRequest.email` (unbounded) | `ReviewRecord.target_id` `String(64)`; `PortfolioRecord.name` `String(128)`, `horizon` `String(16)`; `User.email` `String(255)` | Unhandled **HTTP 500** (`DataError` / right-truncation) on PostgreSQL |
| 8 | **BE -> DB** | `PortfolioHolding.target_weight` (`schemas/portfolio.py:22`) read by `evaluate_portfolio_drift` (`ml/alerts/evaluator.py:52-57`) | `HoldingRecord` (`db/models.py:99-124`) has no `target_weight` column | Always `None` after load; drift alerts fall back to `invested_amount / initial_capital` -> false positives post-rebalance |
| 9 | **ORM -> Alembic** | `db/models.py` declares 47 columns `NOT NULL` and `ON DELETE CASCADE` FKs on `portfolios.owner_id` & `reviews.author_id` | `0001_baseline.py` leaves 47 columns nullable; `migrations/helpers.py:27` skips FKs on SQLite; all 4 migrations omit `downgrade()` | Schema drift between `create_schema()` (tests) vs Alembic (SQLite/Postgres); rollback crashes with `AttributeError` |
| 10 | **Disk DBs -> Code** | `db/session.py:30` defaults to `./data/quantniti.db` | `./data/quantniti.db` lacks `alembic_version`, `users`, `alerts`, `push_subscriptions`, `refresh_tokens`, `owner_id`, `author_id`, `max_drawdown_pct`; `./quantniti.db` is an orphaned 6-table workspace DB | Local SQLite boot relies on runtime Alembic upgrade; upgrading leaves 73 existing portfolios & 6 reviews orphaned (`owner_id=NULL`) |
| 11 | **PWA/APK -> SPA** | `App.tsx:10` uses `HashRouter` (`/#/grow`, `/#/explore`, `/#/portfolio`) and `vite.config.ts:84` sets `base: "/static/dist/"` | `manifest.json:45-74` shortcuts point to `/#grow`, `/#explore`, `/#quantlab`, `/#portfolio` (missing `#/`, `/quantlab` nonexistent); Android `MainActivity.java:118` loads `file:///android_asset/dist/index.html` | Broken PWA shortcuts; Android offline fallback renders blank screen (`/static/dist/assets/*` 404s under `file://`) |
| 12 | **API URL -> FE** | `src/app/api/app.py:247` mounts only `/api`; `portfolio.py` mixes `/api/portfolios*` (plural) and `/api/portfolio/*` (singular) | `src/frontend/api/client.ts:5` comment claims `/api/v1`; `.github/workflows/build-apk.yml:32-53` runs `build_apk.py` without `VITE_API_URL`, overwriting the CI build | APK CI bundle ships with empty `VITE_API_URL` (relative `/api/...`) |
