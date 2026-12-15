# QuantNiti — System Architecture

> Derived from [`docs/SYSTEM_MAP.md`](SYSTEM_MAP.md) and verified post-rescue code on `rescue/phase-6-cleanup-docs` (including `P0-1`, `P0-2`, and `P0-3` fixes). For the full HTTP schema, see [`docs/openapi.json`](openapi.json).

---

## 1. Entrypoints & Deployment Topology

| Surface | Entrypoint | Notes |
|---|---|---|
| **ASGI App** | `src/app/api/app.py` (`create_app()`) | Instantiates 10 singleton services on `app.state` and mounts API + SPA routes. |
| **Local All-in-One** | `start_all.py` | Builds Vite bundle if `src/app/static/dist/index.html` is stale, then runs Uvicorn on `0.0.0.0:$PORT`. |
| **Production Runner** | `scripts/serve_production.py` | Runs Uvicorn with `proxy_headers=True` and `WEB_CONCURRENCY` / `WORKERS` (default `1`). |
| **LAN / Mobile Runner** | `scripts/serve_mobile.py` | Serves backend on LAN without rebuilding Vite assets (`npm run mobile:serve`). |
| **Frontend Dev (HMR)** | `vite.config.ts`, `index.html`, `src/frontend/main.tsx` | Vite dev server on `:5173` (`base: "/static/dist/"`), proxying `/api` to `127.0.0.1:8000`. |
| **Container & Proxy** | `Dockerfile`, `docker-compose.yml`, `Caddyfile` | Multi-stage Node 20 + Python 3.12 container behind Caddy TLS reverse proxy. |
| **Android APK** | `scripts/build_apk.py`, `android/` | Copies Vite `dist/` and `manifest.json` into Android assets and builds debug APK. |

---

## 2. Backend Architecture (`src/app/`)

### 2.1 Lifespan, Middleware & Dependency Injection

- **Configuration (`src/app/core/config.py`):** `Settings` loads process env over `.env` (unless `QUANTNITI_DISABLE_DOTENV=1`). In non-production, an unset `SECRET_KEY`/`JWT_SECRET` generates a persistent `0600` secret file at `./data/.jwt_secret`; in `production`, `SECRET_KEY` (or `JWT_SECRET`) is mandatory.
- **Startup Lifespan (`src/app/api/app.py`, `src/app/db/migrate.py`):** Runs `upgrade_to_head()` on startup. Failures raise in `production` and log in non-production.
- **Middleware Stack (outermost to innermost):**
  1. `ServerErrorMiddleware` with `global_exception_handler` (JSON `500`)
  2. `CORSMiddleware`
  3. `ExceptionMiddleware` (`MarketDataUnavailableError` -> `503`, `PortfolioNotFoundError` -> `404`, plus FastAPI validation handlers)
- **Service Singletons (`src/app/api/deps.py`):** `create_app()` binds `market_service`, `regime_service`, `explore_service`, `grow_service`, `backtest_service`, `portfolio_service`, `nitibot_service`, `alert_service`, `review_service`, and `tick_stream` onto `app.state`.

### 2.2 Auth, Session & Rate Limiting

- **Cryptography (`src/app/auth/security.py`):** `bcrypt` password hashing (12 rounds, 72-byte UTF-8 cap) and `HS256` JWTs (`access`: 60 min, `refresh`: 7 days with single-use `jti` rotation in `refresh_tokens`).
- **Route Guards (`src/app/auth/dependencies.py`):** `CurrentUserDep` (required Bearer access token), `OptionalUserDep`, and `require_admin` (`X-Admin-Key` constant-time `hmac.compare_digest` check).
- **Rate Limiting (`src/app/auth/ratelimit.py`):** Process-local sliding-window limiter (`threading.Lock`) protecting `POST /api/auth/register`, `POST /api/auth/login`, and `POST /api/chat` (`CHAT_BY_USER`: 20 req / 60s per authenticated user).

### 2.3 API Route Modules (`src/app/api/routes/`)

All 13 route modules mount under `/api` (plus static, SPA, PWA, and APK endpoints in `src/app/api/app.py`):

- `health.py`: `GET /api/health`, `GET /api/health/db`
- `auth.py`: `POST /api/auth/{register,login,refresh}`, `GET /api/auth/me`, `PUT /api/auth/me/persona`
- `market.py`: `GET /api/market/{universe,history,quote/{symbol},returns}`, `POST /api/market/sync` (`require_admin`)
- `regime.py`: `GET /api/regime/{current,history}`, `POST /api/regime/train` (`require_admin`)
- `explore.py`: `GET /api/explore/{stocks,profile/{symbol},forecast/{symbol},esg/{ticker}}`
- `grow.py`: `POST /api/grow/recommend`
- `backtest.py`: `POST /api/backtest/run`, `GET /api/backtest/{compare,shootout}`
- `portfolio.py`: `POST /api/portfolios/activate`, `GET /api/portfolios`, `GET/DELETE /api/portfolios/{portfolio_id}`, `GET /api/portfolio/{portfolio_id}/rebalance`, `POST /api/portfolio/{portfolio_id}/rebalance/apply`, `GET /api/portfolio/{portfolio_id}/order-sheet`, `POST /api/portfolio/compounding`
- `chat.py`: `GET /api/chat/status`, `POST /api/chat` (`CurrentUserDep` + rate limit)
- `literacy.py`: `GET /api/literacy/{all,{key}}`
- `stream.py`: `GET /api/stream/ticks` (SSE)
- `alerts.py`: `GET/DELETE /api/alerts`, `POST /api/alerts/evaluate`, `PATCH /api/alerts/{alert_id}/read`, `POST /api/alerts/mark-all-read`, `GET /api/notifications/vapid-public-key`, `POST /api/notifications/{subscribe,test-push}`
- `reviews.py`: `POST /api/reviews/submit`, `GET /api/reviews/{target_type}/{target_id}`, `POST /api/reviews/verify-preview`

---

## 3. Quantitative & ML Engines (`src/app/ml/`)

### 3.1 Core Engines

- **Regime Detection (`src/app/ml/regime/`):** 3-component Gaussian Mixture Model + causal EMA + Markov transition / Hurst estimation over `^NSEI` and `^INDIAVIX`.
- **Forecasting & Suitability (`src/app/ml/forecasting/`):** Itô-CAPM multi-horizon forecasting with conformal quantiles and regime suitability scoring, backed by `src/app/universe.py` and `src/app/data/esg_scores.json`.
- **Backtesting (`src/app/ml/backtest/`):** Strategy simulation (`BacktestEngine`) with transaction friction (`src/app/core/friction.py`) and metric calculation.
- **Compounding (`src/app/ml/portfolio/compounding_engine.py`):** SIP / lump-sum wealth projection vs benchmark.
- **Alerts & Reviews (`src/app/ml/alerts/`, `src/app/ml/reviews/`):** Drift/regime alert evaluation and 3-tier review verification (`tier1_filters.py`, `tier2_factchecker.py`, `tier3_llm.py`).

### 3.2 Post-Rescue P0 Implementations

1. **Grow & Custom Horizon Basket Engine (`P0-3`):**
   - `src/app/schemas/basket.py` validates `1M`–`36M` horizons via `parse_horizon_months` and `horizon_to_days` (rejecting `<1M`, `>36M`, and malformed strings with HTTP `422`).
   - `src/app/ml/portfolio/service.py` (`GrowService`) runs HRP (`src/app/ml/portfolio/hrp.py`) + discrete MILP allocation (`src/app/ml/portfolio/allocation.py`), applies active `RiskPersona.ESG_CONSCIOUS` candidate scoring (`0.55 * suitability + 0.45 * esg_composite` with `<55` penalty), and raises `MarketDataUnavailableError` (`503`) on stock-history outages or empty allocations.
   - `src/app/ml/portfolio/growth_calculator.py` provides `interpolate_forecast_cone` (`1M`–`36M`), `compute_empirical_directional_hit_rate` (70/30 drift-momentum + `Beta(5,5)` shrinkage), and proportional fee savings without an artificial floor.

2. **Portfolio Simulation & Rebalancing (`P0-1`):**
   - `src/app/ml/simulation/service.py` (`PortfolioService`) and `src/app/ml/simulation/rebalance.py` (`compute_rebalance_diff`, `execute_rebalance`) preserve `previous_regime` before MTM overwrite, guard against empty target recommendations (preventing 100% cash liquidation during outages), preserve unchanged holding cost basis, deduct friction from `total_pnl`, and record rebalance `TransactionRecord` rows.
   - `src/app/data/storage.py` (`PortfolioRepository`) uses atomic `save_portfolio` / `delete_portfolio` guards to prevent deleted-portfolio resurrection.

3. **NitiBot AI Assistant (`P0-2`):**
   - `src/app/api/routes/chat.py` requires `CurrentUserDep` and enforces `CHAT_BY_USER` rate limiting; `src/app/schemas/assistant.py` bounds `message` (`<= 2000`) and `session_id` (`<= 128`).
   - `src/app/ml/assistant/memory.py` (`ConversationMemoryManager`) namespaces sessions by `(user_id, session_id)` with bounded session capacity (`MAX_SESSIONS = 500`) and 2h TTL.
   - `src/app/ml/assistant/context_builder.py` (`RAGContextBuilder`) and `src/app/ml/assistant/service.py` (`NitiBotService`) normalize frontend string/scalar context (`regime`, `basket_id`, `portfolio_value`), resolve literacy cards from `src/app/data/literacy_cards.json`, and persist user turns only after a successful Gemini response.

---

## 4. Persistence & Caching

- **SQLAlchemy ORM (`src/app/db/models.py`):** 9 active tables — `users`, `portfolios`, `holdings`, `transactions`, `daily_snapshots`, `reviews`, `alerts`, `push_subscriptions`, `refresh_tokens`.
- **Database Session & Migrations (`src/app/db/session.py`, `src/app/db/migrations/versions/`):** Normalizes PostgreSQL URLs to `postgresql+psycopg://` or falls back to SQLite (`./data/quantniti.db`) with `PRAGMA foreign_keys=ON` and `PRAGMA journal_mode=WAL`. Migrations `0001`–`0004` manage schema evolution.
- **Market Data & Cache (`src/app/data/service.py`, `src/app/data/cache.py`):** Fetches NSE/Yahoo Finance data via `src/app/data/provider.py` and caches Parquet files under `./data/cache/`.
- **SSE Streaming (`src/app/data/streaming.py`, `src/app/api/routes/stream.py`):** `MarketTickStream` polls quotes asynchronously via `asyncio.to_thread` during NSE market hours.

---

## 5. Frontend Architecture (`src/frontend/`)

- **Routing & Code Splitting (`src/frontend/App.tsx`, `src/frontend/components/layout/AppShell.tsx`, `src/frontend/components/layout/AppLayout.tsx`):** `HashRouter` with eager `LandingPage` (`/`) and `React.lazy` routes for `/login`, `/signup`, `/onboarding`, `/home`, `/learn`, `/explore`, `/grow`, `/portfolio`, and `/architecture`.
- **State & API Layer (`src/frontend/store/useAppStore.ts`, `src/frontend/api/client.ts`, `src/frontend/api/endpoints.ts`):** Typed Zustand store with explicit `localStorage` keys (`src/frontend/store/storage.ts`) and an API client that attaches Bearer JWTs and performs single-flight `POST /api/auth/refresh` on `401`.
- **Post-Rescue P0 UI Updates:**
  - `src/frontend/components/grow/Step2Horizon.tsx` syncs custom slider state (`1`–`36` months) with the `horizon` prop and preset buttons.
  - `src/frontend/components/modals/NitiBotModal.tsx` passes structured context (`regime`, `basket_id`, `portfolio_value`) and requires signed-in session auth.
  - `src/frontend/pages/PortfolioPage.tsx` refreshes `serverPortfolios` after rebalance apply so compounding projections stay in sync.
- **Market Clock & Live Stream:** `src/frontend/services/marketStream.ts` and `src/frontend/utils/marketClock.ts` manage SSE tick subscriptions and NSE session status labels.

---

## 6. Known Limitations & Deferred Work

Remaining `P1`/`P2` defects, runtime-unused modules retained for active tests (`src/app/data/liquidity.py`), and quarantined legacy tests (`tests/legacy_quarantine/`) are tracked in [`docs/DEFECT_LEDGER.md`](DEFECT_LEDGER.md) and [`docs/TECH_DEBT.md`](TECH_DEBT.md).
