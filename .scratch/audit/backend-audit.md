# QuantNiti backend audit and restructure plan

Scope: `src/app` (79 Python files, 14,129 lines), `tests/unit` + `tests/integration` (66 files, 8,906 lines), `pyproject.toml`/`uv.lock`, `scripts/`, `start_all.py`, `Dockerfile`, `docker-compose.yml`, `Caddyfile`, `.github/workflows`, `.env.example`.
Worktree: `.claude/worktrees/agent-a4f5d8382bc939630`, branch `feat/architecture-variant-b`. Audited at `2a953bd`; HEAD moved to `78f50df` during the audit (frontend-only commit, `git diff --stat 2a953bd..HEAD -- src/app tests pyproject.toml` is empty).
Read-only: no file under `src/`, `tests/`, `scripts/` or config was changed. Note: another agent was editing frontend files in this same worktree during the audit (`git status` shows modified `src/frontend/services/authSession.ts`, `store/useAppStore.ts` and new `pages/LoginPage.tsx`, `SignupPage.tsx`, ...). Those are not mine.

---

## Summary: the ten findings that matter most

1. **Production almost certainly runs in development mode and loses its state on every deploy.** `docker-compose.yml:25-30` passes only `PORT`, `QUANTNITI_USE_VITE`, `GEMINI_API_KEY`, `DATABASE_URL`, `WEB_CONCURRENCY`. `ENVIRONMENT` and `SECRET_KEY` are never passed. The server `.env` that `deploy.yml:29-39` writes is used only for compose interpolation, and the image doesn't contain it (`.dockerignore:21-22`). Effects: `settings.environment == "development"` (`core/config.py:36`); the JWT secret is generated into `/app/data/.jwt_secret` (`config.py:55,87-88`); portfolios and reviews live in `/app/data/quantniti.db` (`data/storage.py:184-187`). No volume is mounted for `/app/data`, so every `docker compose up --build` wipes portfolios and reviews and logs every user out.
2. **In production, failed market-data fetches silently fall back to synthetic random-walk prices.** `data/service.py:78` allows synthetic data when `environment in ("development", "test")`, and production is "development" (finding 1). History (`:232-240`) and quotes (`:302-303`) then come from `MockDataProvider`. In a finance product, a Yahoo outage turns into fabricated prices. Responses do flag this (`is_synthetic`/`provenance`), but only some UI surfaces show it.
3. **Three persistence stacks, two SQLite files, no migrations.**
   - The async engine (`db/session.py:118-126`, Neon or `./quantniti.db`) serves only auth and `/workspace`.
   - `PortfolioRepository` (`data/storage.py:179-204`) and `ReviewRepository` (`data/reviews_repo.py:21-38`) each build their own sync engine on `./data/quantniti.db`, ignore `DATABASE_URL`, and both run `create_all` on the same `Base`.
   - Alerts and push subscriptions exist only in memory (`ml/alerts/service.py:61-65`).
   - The schema comes from `create_all` at startup, and an `init_db` failure is only logged (`api/app.py:56-59`).
4. **User data is global and unauthenticated.** All 12 portfolio operations (`api/routes/portfolio.py`) and all 9 alert and notification operations (`api/routes/alerts.py`) have no auth. `GET /api/v1/portfolios` (`PortfolioPage.tsx:41`) returns every visitor's portfolios, and anyone can delete any portfolio by id (`portfolio.py:103-123`). Expensive admin operations are also open: `POST /market/sync` (`market.py:160`) and `POST /regime/train` (`regime.py:47`), and `/regime/train` refits the shared classifier while other threads read it.
5. **20 `async def` handlers run blocking work on the event loop.** Seven are in `backtest.py`, eight in `portfolio.py` (sync SQLite, yfinance quotes, regime fit), three in `grow.py` (HRP and data fetch) and two in `chat.py` (Gemini HTTP call). In comparison, the market, regime, explore and alerts handlers are correctly sync and run in the threadpool. With one uvicorn worker (`WEB_CONCURRENCY=1`), a single NitiBot reply or backtest freezes every other request, the SSE ticks and the Docker health probe.
6. **CI runs no tests at all.** `.github/workflows/deploy.yml` does `git reset --hard origin/main` plus `docker compose down/up` on every push to main. `docker-build.yml` only builds and curls `/health`. No workflow runs pytest, ruff or vitest, which contradicts `CONTEXT.md` ("runs tests"). The deploy has downtime (`down` then `up --build`) and no rollback.
7. **Configuration is read in three ways.**
   - `core/config.py:11-31` reads `.env` with a hand-written loader. It honours `QUANTNITI_DISABLE_DOTENV`.
   - `ml/assistant/service.py:29-45` has a second hand-written loader. It ignores that flag, searches `./.env`, `../.env` and the repo `.env`, and swallows errors.
   - `Settings` fields are `os.getenv` calls frozen at import time (`config.py:36-58`).

   `python-dotenv` is already installed through `uvicorn[standard]` (`uv.lock:1874`), so both loaders reimplement an installed library. The second loader also means tests run from the main checkout would pick up the real `GEMINI_API_KEY`, and the review tier-3 check (`ml/reviews/tier3_llm.py:57-74`) would then call Gemini live.
8. **About 40 of the 65 API operations have no frontend caller.** Every router is also mounted twice (`/api` and `/api/v1`, `app.py:205-223`), which gives 128 OpenAPI operations. Unused are all 6 `/workspace*` routes, all portfolio aliases, `/portfolio/{id}/rebalance*` and `order-sheet`, the mutating alert routes, `/market/{history,returns,universe,sync}`, `/regime/{history,train}`, `/explore/forecast` and both ESG paths, `/reviews/verify-preview`, `/baskets/recommend`, `/quant-lab/backtest`, and the GET variants of grow and backtest. Most are kept alive only by their own tests.
9. **Product-dead code and dependencies.**
   - Dead modules: `data/liquidity.py` (385 lines, imported only by tests) and `core/market_clock.py` (used only by its own test; the frontend has `utils/marketClock.ts`).
   - Unused symbols: about 20 functions and methods used only by tests (list in section 2) and 66 unused imports (ruff F401).
   - Unused dependencies: `lightgbm` is imported nowhere. `matplotlib` is used only by `scripts/paper_figures`. `httpx` is test-only. `greenlet` is already pulled in by `sqlalchemy[asyncio]`.
   - Obsolete scripts: 8 of the 10 top-level scripts and the 10 files in `scripts/archive`. Four `scripts/*.py` import `playwright`, which isn't a dependency, and the three `capture_*.py` scripts hardcode `D:\Codebase\...`.
   - A 5.8 MB debug APK is committed in `src/app/static/`.
10. **Same concepts, many shapes, and the personas disagree.**
    - Portfolio: `PortfolioState` (Pydantic), `PortfolioRecord` (sync ORM), `PortfolioBasket` (async ORM), the hand-built demo dict (`workspace.py:65-142`, US stocks AAPL/MSFT/NVDA in an Indian product), `CreateBasketRequest` and `CreatePortfolioRequest`.
    - Review: `ReviewItem` and `ReviewRecord`, mapped by hand in both directions (`reviews_repo.py:43-58`, `91-107`).
    - Risk persona: the enum is Conservative/Balanced/Aggressive/ESG-Conscious (`core/models.py:274-278`), but `auth.py:153,165`, `workspace.py:32,50,80,124,189` and `db/models.py:116,181` default to `"Moderate"`, which doesn't exist in the enum.
    - `db/models.py` writes 7 `to_dict()` methods by hand instead of using response models, so the workspace routes have no `response_model` (untyped contract).

---

## 1. Baseline health

Environment: created `.venv` in the worktree with `nice -n 10 uv sync --extra ai` (once). All test commands:
- ran from a scratch cwd (`.../scratchpad/run`), so the tests' cwd-relative writes (`./data/quantniti.db`, `./data/.jwt_secret`, `./data/cache`) stayed out of the repo;
- used `env -u DATABASE_URL -u GEMINI_API_KEY QUANTNITI_DISABLE_DOTENV=1 nice -n 10 .venv/bin/python -m pytest -c <wt>/pyproject.toml --rootdir <wt> -p no:cacheprovider -q`.

No `.env` was loaded and nothing touched Neon. Under pytest, `MarketDataService()` switches itself to `MockDataProvider` when `PYTEST_CURRENT_TEST` is set (`data/service.py:34`), so no test I ran fetched market data. Gemini is mocked in every NitiBot test, and `GEMINI_API_KEY` was unset.

| Batch | Files | Tests | Result | Wall time |
|---|---|---|---|---|
| 0 (named) | unit/test_auth_and_db, test_db_config, test_jwt_secret, integration/test_api_routes | 38 | 38 pass | 47 s cold (imports on a busy machine), 5.3 s warm |
| 1 (quant) | unit/test_quant_gate_invariants, test_quant_audit, test_hrp_optimizer, test_compounding_engine, test_discrete_allocation, test_backtest_engine, test_backtest_metrics, test_indian_statutory_friction, test_market_session_clock, test_cleaner | 81 | 81 pass | 3.8 s |
| 2 (data/ml unit) | unit/test_basket_growth_calculator, test_cache, test_day_over_day_mtm, test_esg_data, test_growth_forecaster, test_literacy_cards, test_markov_regime, test_multi_asset_universe, test_portfolio_simulator, test_portfolio_storage, test_pwa_unit, test_rebalance_engine, test_regime_classifier, test_regime_features, test_regime_suitability, test_stock_factors, test_universe, test_universe_expansion | 89 | 88 pass, **1 fail** | 3.5 s |
| 3 (reviews/alerts/bot) | unit/test_review_factchecker, test_review_service, test_review_tier1_filters, test_review_verification_agent, test_smart_alert_evaluator, test_tick_generator, test_nitibot_context_builder, test_nitibot_edge_cases, test_nitibot_literacy, test_nitibot_memory, test_nitibot_service | 55 | 55 pass | 2.1 s |
| 4 (light API) | integration/test_alerts_api, test_literacy_api, test_reviews_api, test_stream_api, test_chat_api, test_client_serving, test_compounding_api | 30 | 26 pass, **4 fail** | 4.7 s |
| 5 | integration/test_portfolio_api, test_multi_portfolio_api, test_explore_api, test_explore_service, test_market_service, test_pwa_integration | 27 | 26 pass, **1 fail** | 12.4 s |
| 6 | integration/test_grow_api, test_grow_service, test_backtest_api, test_backtest_service, test_portfolio_service | 24 | 24 pass | 16.6 s |
| 7 | integration/test_regime_api, test_regime_service, test_end_to_end_integration, test_multi_asset_integration | 14 | 14 pass | 8.5 s |
| **Total** | 65 of 66 files | **358** | **352 pass, 6 fail** | ~57 s of test time |

The 6 failures all come from the environment, not the code. They need the built frontend bundle `src/app/static/dist` (gitignored, produced by `npm run build`):
- `test_pwa_unit.py::test_desktop_responsive_css_rules` (`assert len(dist/assets/*.css) > 0`);
- `test_client_serving.py::{test_root_serves_html, test_app_route_serves_html, test_vite_build_assets_served, test_competitor_benchmark_assets_served}` (`RuntimeError: File at path .../static/dist/index.html does not exist`);
- `test_pwa_integration.py::test_index_html_contains_pwa_metadata_and_elements`.

The restructure must keep these 352 green. The 6 go green after `npm run build` (not run here: no frontend runs allowed).

Skipped: `tests/unit/test_start_all.py` (7 tests). It imports `start_all.py` and really executes `kill_process_on_port(59998)` (`lsof -ti` + `kill -9`) and `get_lan_ip()`. Process killing was out of bounds on this machine.

Slowest single tests: `test_portfolio_full_lifecycle_api` 2.6 s, `test_rebalance_diff_and_apply` 2.4 s, `test_backtest_compare_contract` 1.5 s. No file is network-bound under pytest. "Training" in tests means GMM fits on synthetic data in well under a second.

Test hygiene found while running:
- The tests aren't hermetic. `create_app()` with default services writes `./data/quantniti.db` (seeded reviews), `./data/.jwt_secret` and `./data/cache` into the cwd. After my run, the scratch dir's `data/quantniti.db` held 6 leftover portfolios from `test_portfolio_api`, `test_compounding_api` and `test_end_to_end_integration`. Run from the repo root, these land in the developer's real `data/quantniti.db`.
- The first permission attempt to run all of `tests/unit` in one call was refused by the sandbox as "whole suite". The per-batch runs above cover the same files except `test_start_all.py`.

Fast-set command for the restructure (copy this; it reproduces the baseline):
```
cd <scratch-dir> && env -u DATABASE_URL -u GEMINI_API_KEY QUANTNITI_DISABLE_DOTENV=1 \
  nice -n 10 <wt>/.venv/bin/python -m pytest -c <wt>/pyproject.toml --rootdir <wt> -p no:cacheprovider -q \
  $(ls <wt>/tests/unit/*.py <wt>/tests/integration/*.py | grep -v test_start_all)
# expect: 352 passed, 6 failed (the dist-dependent ones listed above) until the frontend is built
```

---

## 2. Dead code

Method: `uvx vulture src/app scripts start_all.py --min-confidence 60`, `uvx ruff check --select F,B,S,ASYNC`. Each candidate was then grepped across `src/app`, `tests`, `scripts`, `start_all.py` and `src/frontend` (for routes). FastAPI decorators make vulture report every route handler as unused; route liveness comes from the frontend grep below, not from vulture. "Product-dead" means no caller in `src/app`, the frontend, Docker or CI. "Test-only" means only its own tests call it.

### 2a. API routes versus the frontend

The registered operations were read from `app.openapi()`: 128 operations = 64 paths × 2 prefixes, plus the hidden `/stocks/explore` alias × 2 (`app.py:226-233`). Frontend call sites (`grep -rnE "/api/|fetch\(|EventSource" src/frontend`) by operation:

**Used (25)** (frontend file:line):
- auth:
  - `POST /auth/login`, `/auth/register` (`AuthModal.tsx:41`)
  - `GET /auth/me` (`authSession.ts:111`)
  - `POST /auth/refresh` (`authSession.ts:123`)
- regime and market:
  - `GET /regime/current` (`RegimeRadar.tsx:85,100`, `LandingPage.tsx:24`)
  - `GET /market/quote/{s}` (`LandingPage.tsx:32`, `MarketPulse.tsx:58,71`)
- explore:
  - `GET /explore/stocks` (`ExplorePage.tsx:218`)
  - `GET /explore/profile/{s}` (`StockProfileModal.tsx:149`)
  - `GET /stocks/explore` (`TopRecommendations.tsx:40`)
- grow and portfolios:
  - `POST /grow/recommend` (`GrowPage.tsx:97`)
  - `POST /portfolios/activate` (`GrowPage.tsx:130`)
  - `GET /portfolios` (`PortfolioPage.tsx:41`)
  - `POST /portfolio/compounding` (`PortfolioPage.tsx:140`)
- backtest:
  - `POST /backtest/run` (`ProToolsBacktester.tsx:81`)
  - `GET /backtest/shootout` (`StrategyShootout.tsx:75`)
  - `GET /backtest/compare` (`LearnPage.tsx:100`)
- chat:
  - `GET /chat/status` (`NitiBotModal.tsx:56`)
  - `POST /chat` (`NitiBotModal.tsx:91`)
- literacy: `GET /literacy/all` (`LearningHub.tsx:110`)
- alerts and notifications:
  - `GET /alerts` (`NotificationDrawer.tsx:86`)
  - `GET /notifications/vapid-public-key` (`pwaService.ts:88`)
  - `POST /notifications/subscribe` (`pwaService.ts:102`)
- reviews:
  - `POST /reviews/submit` (`WriteReviewModal.tsx:74`)
  - `GET /reviews/{type}/{id}` (`Step5DeepDive.tsx:99`, `StockProfileModal.tsx:119`)
- stream: `GET /stream/ticks` (`marketStream.ts:28`; note it does not use `apiUrl`, so an APK built with `VITE_API_URL` cannot reach it — frontend bug, one line).

**Ops-only (keep):** `GET /health` (Dockerfile `HEALTHCHECK`, compose, deploy.yml, docker-build.yml), `GET /health/db` (no caller but cheap and useful; keep).

**No frontend caller (39):**

| Route(s) | Defined | Other callers | Verdict |
|---|---|---|---|
| `GET /workspace/active`, `GET /workspaces`, `POST /workspace/baskets`, `POST /workspace/trades`, `PUT /workspace/baskets/{id}/holdings`, `PUT /workspace/risk-calibration` | `workspace.py:145-429` | `test_auth_and_db.py` only | product-dead; owner decision (section 6) |
| `POST /portfolios`, `POST /portfolio/create`, `POST /portfolio/activate` (3 aliases of the used `/portfolios/activate`) | `portfolio.py:31-52` | tests use `/portfolio/create` (`test_portfolio_api`, `test_compounding_api`, `test_end_to_end_integration`), `/portfolios` (`test_multi_portfolio_api`) | delete aliases, keep one path; retarget tests |
| `GET /portfolios/{id}`, `GET /portfolio/{id}` | `portfolio.py:78-100` | tests | keep one (needed once auth exists) |
| `DELETE /portfolios/{id}`, `DELETE /portfolio/{id}` | `portfolio.py:103-123` | tests | keep one, behind auth |
| `GET /portfolio/{id}/rebalance`, `POST .../rebalance/apply`, `GET .../order-sheet` | `portfolio.py:126-183` | tests (`test_portfolio_api`, `test_end_to_end_integration`) | product-dead; ADR-0003 feature. Owner decides keep or delete |
| `POST /alerts/evaluate`, `PATCH /alerts/{id}/read`, `POST /alerts/mark-all-read`, `DELETE /alerts`, `POST /notifications/test-push` | `alerts.py:49-131` | `test_alerts_api` (evaluate, read, test-push) | product-dead and unauthenticated mutation of global state: delete or put behind auth |
| `POST /market/sync`, `POST /regime/train` | `market.py:160`, `regime.py:47` | `test_api_routes`, `test_regime_api` | unauthenticated expensive operations: delete (move to a CLI) |
| `GET /market/history`, `/market/returns`, `/market/universe`, `GET /regime/history` | `market.py:32-157`, `regime.py:34` | tests | low risk, read-only; delete or keep as public API (owner) |
| `GET /explore/forecast/{s}`, `GET /explore/esg/{t}`, `GET /explore/{t}/esg` | `explore.py:53-83` | tests | two ESG paths for the same handler: drop one; forecast is a subset of profile |
| `GET /grow/recommend`, `POST /baskets/recommend` | `grow.py:52-88` | tests, `verify_all_endpoints.py` | delete (POST `/grow/recommend` is the used one) |
| `GET /backtest/run`, `POST /backtest/compare`, `POST /backtest/shootout`, `POST /quant-lab/backtest` | `backtest.py:65-187` | tests | delete GET/POST twins and the alias |
| `POST /reviews/verify-preview`, `GET /literacy/{key}` | `reviews.py:51`, `literacy.py:57` | literacy test only | low value; delete verify-preview (runs the full agent, unauthenticated) |
| non-API: `/vite`, `/client`, `/app`, `/download/apk` aliases | `app.py:154-200` | `test_client_serving` covers `/`, `/app` | keep `/`, `/apk`; drop the rest (owner: check old QR codes/links) |

`/api` versus `/api/v1`: the frontend uses both prefixes inconsistently (14 calls `/api/...`, 11 calls `/api/v1/...`, and `RegimeRadar.tsx:85-100` tries one then the other). `settings.api_v1_prefix` is `"/api"` (`config.py:37`), so the name is wrong. Collapsing to one prefix needs a coordinated frontend change.

### 2b. Modules, functions and classes

| Item | Evidence | Status |
|---|---|---|
| `data/liquidity.py` (385 lines, `LiquidityFilterEngine`, `filter_universe_by_liquidity`, `pass_rate_pct`) | imported only by `tests/unit/test_universe_expansion.py:17` and `test_quant_gate_invariants.py:15` | product-dead, test-only. It is guarded by a quant-gate test, so the owner decides between wiring it in and deleting it with its test lines |
| `core/market_clock.py` (`evaluate_market_session`) | only `tests/unit/test_market_session_clock.py`; frontend has its own `utils/marketClock.ts` | product-dead; delete with its test |
| `ml/simulation/portfolio.py:253-294` `PortfolioSimulator` (wraps two free functions) | `create` / `mark_to_market` used only by `test_portfolio_simulator.py`, `test_day_over_day_mtm.py` | test-only wrapper; delete and point tests at the free functions |
| `data/storage.py` `record_transaction` (no caller anywhere), `get_transactions`, `get_daily_snapshots`, `get_table_names` (tests only) | grep | ledger and snapshot tables are written but never read by the product |
| `data/cache.py` `invalidate`, `get_cached_symbols`; `data/service.py:260` `get_daily_returns`; `data/streaming.py:196` `generate_batch`; `ml/assistant/memory.py:63` `clear_session`; `ml/regime/classifier.py:187` `predict_single` | tests only | test-only; keep `predict_single` (quant tests), the rest are optional cleanups |
| `ml/regime/classifier.py:196` `get_regime_info`; `ml/alerts/service.py:193` `get_subscriptions`; `core/models.py:469` validator `parse_strategy` | no caller anywhere (the validator runs implicitly, so keep it) | `get_regime_info` and `get_subscriptions` are dead |
| `universe.py:404,480,492,504` `get_asset_class_for_symbol`, `get_full_universe_symbols`, `get_full_universe_metadata`, `get_sector_for_symbol` | tests only; `get_sector_for_symbol` is also imported but unused in `data/provider.py:12`, `data/service.py:14`, `ml/forecasting/service.py:24` | test-only |
| `universe.py:273-274,312` aliases `INVESTMENT_UNIVERSE`, `EXPANDED_CONSTITUENTS`, `EXPANDED_INVESTMENT_UNIVERSE` | 0 src uses; `INVESTMENT_UNIVERSE` in 1 test | delete aliases |
| `ml/alerts/service.py:65,88` `_push_dispatch_log`; DEFAULT_VAPID keys (`:41-44`, a dummy private key) | write-only list; no push library in deps | Web Push is simulated: subscriptions are stored in memory and never sent |
| `ml/alerts/service.py:244` calls `portfolio_service.repository.list_portfolio_ids()` | this method does not exist on `PortfolioRepository` | **bug**, swallowed by `except` at `:246`; after a restart, drift and drawdown alerts never evaluate |
| `ml/reviews/tier3_llm.py:57` `getattr(settings, "gemini_api_key", None)` | `Settings` has no such field | dead fallback |
| `core/config.py:85` check against literal `"quantniti-super-secure-jwt-key-2026-dev"` | no code path can set that value any more | dead guard; replace with "production requires SECRET_KEY" |
| `core/config.py:35,41,43-45` `app_name`, `default_history_period_years`, `default_nifty50_baseline`, `default_vix_baseline`, `rbi_repo_rate` | vulture plus grep: unused | dead settings (check that ml/ doesn't hardcode duplicates; `rbi_repo_rate` 5.5% is tested in quant_audit through the forecaster's own constant) |
| `QUANTNITI_USE_VITE` env var | set in compose:27, deploy.yml:32, `serve_production.py:21`, `serve_mobile.py:91`; **read nowhere** | dead config |
| `ml/forecasting/service.py:298` | vulture: unreachable code after `return` | dead line |
| 66 unused imports (ruff F401; worst: `ml/forecasting/service.py` 7, `data/storage.py` 4, `data/reviews_repo.py` 4) and 8 unused locals (F841, e.g. `core/friction.py:74,139`, `ml/forecasting/factors.py:106-108`) | ruff | mechanical; `ruff --fix` for F401 only |
| Pydantic models in `core/models.py` (85 classes) | every class is referenced outside its definition; the 6 with no outside reference are nested sub-models used inside `models.py` | **no dead Pydantic model** |

### 2c. Dependencies (`pyproject.toml`)

| Dep | Imported where | Verdict |
|---|---|---|
| `lightgbm` | nowhere (the ML evidence report benchmarks it in an external `.scratch/ml-audit` script; the product forecaster uses scipy) | remove (5 MB, plus `libgomp1` in the Dockerfile exists for it) |
| `matplotlib` | only `scripts/paper_figures/*`, `scripts/archive/*` | move to a `figures` dependency group (23 MB out of the image) |
| `httpx` | tests only (TestClient / ASGITransport) | move to `dev` group |
| `greenlet` | not imported; already a dependency of `sqlalchemy[asyncio]` | remove explicit pin (or drop entirely if the async stack goes, section 6) |
| `pyarrow` | not imported, but required by `to_parquet(engine="pyarrow")` (`data/cache.py:52`) | keep (string-based use) |
| `asyncpg`, `aiosqlite` | loaded by URL scheme (`db/session.py`) | keep while the async stack exists |
| `python-dotenv` | installed transitively by `uvicorn[standard]`; unused | see section 4 |
| `playwright` | imported by 4 scripts, **not declared** | scripts are dead (below) |
| project metadata | `name = "app"`, `description = "Add your description here"` | cosmetic |

### 2d. Scripts and repo artefacts

| File | What it is | Verdict |
|---|---|---|
| `scripts/capture_all_snapshots.py`, `capture_snapshots.py`, `capture_modals.py` | near-duplicate Playwright screenshot scripts, hardcoded `D:\Codebase\QuantNiti\docs\review\ours\snapshots`, `localhost:8000` | delete |
| `scripts/test_and_analyze_all.py` (431 lines), `test_portfolio_tracking.py` | Playwright UI checks against a live server; named `test_*` but outside `testpaths`; playwright undeclared | delete (the frontend vitest suite and `test_end_to_end_integration.py` cover this) |
| `scripts/verify_all_endpoints.py` | runs `create_app()` plus TestClient **at import time** (`:7-8`), duplicating `tests/integration`; README claims a `--url` flag it doesn't have | delete |
| `scripts/verify_all_ai_services.py` | constructs real services (live Yahoo, Gemini) and prints; duplicates the service tests | delete |
| `scripts/archive/` (10 files) | archived report/figure/APK helpers | delete from git (history keeps them) |
| `scripts/paper_figures/` (6) | academic figures, matplotlib | keep, but move matplotlib out of runtime deps; owner may move under `docs/research_paper/` |
| `scripts/serve_production.py` | Docker `CMD`; picks `workers = cpu_count` (max 4) when `WEB_CONCURRENCY` is unset, which is unsafe with in-memory state | keep for now or replace `CMD` with plain `uvicorn ... --proxy-headers` (needs go-ahead) |
| `scripts/serve_mobile.py`, `start_all.py` (285 lines) | two dev launchers. `start_all.py` builds the web bundle, `kill -9`s whatever holds port 8000 (`start_all.py:92-118`), boots an Android emulator and opens the app on it | keep one; `start_all.py` with its 7 tests is the heavier. Owner choice |
| `scripts/build_apk.py` | used by `package.json` `apk:build` and `build-apk.yml` | keep |
| `src/app/static/QuantNiti-debug.apk` (5.8 MB) | committed binary, served at `/apk`; also copied into the Docker node stage | remove from git; publish via the CI artifact (`build-apk.yml` already uploads it) or a release |
| `.scratch/**` (≈80 tracked files including PNGs and `.py`), `.hallmark/`, `.commandcode/`, `.opencode/`, `.agents/skills/**` (1,209 files) | agent tooling and working notes | owner decision; not backend. `.dockerignore` already excludes `.scratch` and `.agents` |
| `docs/pdfs` (37 MB, third-party papers), `docs/review` (27 MB) | committed PDFs/PPTX | owner decision (copyright and repo weight); not backend |

Stale Docker and CI steps: `QUANTNITI_USE_VITE` (dead). `build-essential` in the runtime image (every dependency ships wheels). `libgomp1` (needed only by lightgbm). `COPY scripts/` (only `serve_production.py` is needed). Compose publishes `8000:8000` to the host, which bypasses Caddy/TLS (`docker-compose.yml:23-24`); the deploy health probe depends on it, so change both together.

---

## 3. Duplication (DRY)

1. **Engine and session setup, three copies.**
   - `db/session.py:81-126` (async; SQLite pragma at `:94-101`)
   - `data/storage.py:182-204` (sync; pragma `:196-201`; `create_all`)
   - `data/reviews_repo.py:24-38` (sync; no FK pragma; `create_all` again on the same `Base` imported from `storage.py:18`)

   The default path is also built twice (`storage.py:183-187`, `reviews_repo.py:25-29`). The fallback files differ: `./quantniti.db` (`config.py:49`) versus `./data/quantniti.db`, and both are relative to the cwd.
2. **Two declarative Bases**: `db/base.py:6` and `data/storage.py:44`, so two separate metadata trees and two schema-creation paths.
3. **The same concept in several shapes**: see finding 10.
   - Portfolio and holding: `PortfolioState`/`PortfolioHolding` (`core/models.py`), `PortfolioRecord`/`HoldingRecord` (`storage.py:48-111`), `PortfolioBasket`/`BasketHolding` (`db/models.py:105-169`), `CreateBasketRequest`/`HoldingItem` (`workspace.py:29-45`).
   - Trades: `TransactionRecord` (`storage.py:114`) and `PaperTradeOrder` (`db/models.py:200`).
   - Mapping is by hand: `save_portfolio` copies about 20 fields twice (`storage.py:221-262`), and `_build_portfolio_state` maps them back (`:338-415`) with three copy-pasted enum lookup loops (`:377-394`; `MarketRegimeType(value)` would do). `ReviewRecord` and `ReviewItem` have the same two-way hand mapping (`reviews_repo.py:43-58`, `91-107`).
4. **Workspace resolution**: the block that resolves "the given workspace or the default one, else 404/403" is pasted 3 times (`workspace.py:244-257`, `293-305`, `395-407`). Default workspace plus risk-calibration provisioning is pasted twice (`auth.py:140-158`, `workspace.py:178-195`).
5. **Route boilerplate**:
   - Nine `get_*_service(request)` helpers behave three different ways when the service is missing: 500 (`portfolio.py:20-28`, `grow.py:16-24`, `backtest.py:19-27`), 503 (`chat.py:16-24`), or a new service built lazily on the spot, which is hidden state (`alerts.py:20-27`, `reviews.py:18-25`, `stream.py:14-22`). The rest just return `app.state.x` (`market.py:21`, `regime.py:13`, `explore.py:18`).
   - About 20 `try/except → HTTPException(detail=str(e))` blocks (`regime.py:28-58`, `explore.py:31-66`, `market.py:112-115`, `backtest.py:58-174`, `grow.py:45-75`). The same KeyError→404 block appears 5 times in `portfolio.py:94-221`.
   - GET/POST twins and aliases call the same service with the same arguments (`grow.py:27-88`, `backtest.py:35-187`).
6. **Friction and cost constants.** `core/friction.py` is the one statutory engine, used by `ml/backtest/engine.py:8` and `ml/simulation/rebalance.py:6`. But the 15 bps / 5 bps defaults are repeated in `core/models.py:465-466`, `routes/backtest.py:77-78`, `ml/backtest/service.py:68-69` and `ml/backtest/engine.py:223-224`. `ml/backtest/service.py:105` then uses them as a sentinel: `use_statutory_friction=(cost_bps == 15.0 and slippage_bps == 5.0)`, so a client that sends exactly the defaults gets a different cost model than one that sends 15.01. `routes/portfolio.py:206` uses `expected_return_pct == 12.0` as a sentinel in the same way, and hardcodes persona return and volatility tables (`:207-216`) that belong in ml/.
7. **Indicators**: two RSI implementations with different numbers:
   - `ml/backtest/engine.py:31-42`: `ewm(com=period-1)`, `adjust=True`, `fillna(50)`
   - `ml/forecasting/factors.py:13-24`: Wilder, `alpha=1/period`, `adjust=False`, no fillna; `ml/alerts/service.py:23` uses this one.

   They aren't interchangeable, so they can't be merged without a numeric check (behaviour-frozen).
8. **Helpers**: `_is_synthetic_or_empty` is defined twice (`ml/alerts/service.py:32`, `ml/reviews/agent.py:23`). There are two `.env` loaders (`config.py:11`, `ml/assistant/service.py:29`). `get_esg_score` is wrapped three times (`universe.py:358`, then `data/service.py:66`, then `ml/forecasting/service.py:67`). The private `universe._SYMBOL_MAP` is imported in 3 other modules (`routes/market.py:16`, `data/provider.py`, `ml/backtest/service.py`).
9. **Scripts that reimplement app or test code**: `verify_all_endpoints.py`, `verify_all_ai_services.py`; three launchers (`start_all.py`, `serve_mobile.py`, `serve_production.py`); three capture scripts.
10. **ml data loading**: each service fetches history through `MarketDataService` (good, one gateway), and caching is local to each service: `ExploreService._explore_cache` (60 s, `ml/forecasting/service.py:48,205`), `MarketDataService._quote_cache`, and the Parquet cache. This is acceptable and not worth unifying.

---

## 4. Needless complexity (KISS)

**Files over about 400 lines, and what they mix:**

| File | Lines | Mixes |
|---|---|---|
| `core/models.py` | 973 | 85 Pydantic classes across 11 "Ticket" sections (market, regime, forecast, basket/trust card, backtest, portfolio, chat, literacy, compounding, streaming/alerts, reviews). It is the shared import of nearly every module |
| `data/storage.py` | 517 | 5 ORM tables (including `ReviewRecord`, which belongs to reviews), its own engine, the repository, and two-way mapping |
| `ml/portfolio/hrp.py` | 517 | HRP numerics: behaviour-frozen, leave it |
| `universe.py` | 514 | constituent data literals, list-building loops with dedupe repeated 4 times (`:255-310`), ESG JSON loading, lookups, unused aliases |
| `api/routes/workspace.py` | 429 | 5 schemas, an 80-line demo fixture, 6 routes, 3 pasted resolution blocks; zero frontend callers |
| `ml/backtest/service.py` 393, `data/service.py` 391, `data/liquidity.py` 385 (dead), `ml/portfolio/compounding_engine.py` 370 | — | under the bar or ml-frozen |

**Hidden global state and work at import time:**
- `api/app.py:259` builds the whole app at import (`app = create_app()`). Building it constructs `ReviewRepository`, which creates the SQLite file, runs `create_all` and seeds 6 reviews (`reviews_repo.py:24-38`), and `PortfolioRepository` (another `create_all`). So importing `app.api.app`, as `test_auth_and_db.py:11` does, writes `./data/quantniti.db`.
- `db/session.py:118-119` creates the engine at import.
- `core/config.py:31,92` reads `.env` and builds `Settings` at import, and `Settings` fields are default expressions evaluated once (`os.getenv` in the class body), so `monkeypatch.setenv` after import has no effect.
- Module-level caches: `routes/literacy.py:12-34` (global plus `assert`).
- Lazily created services in route helpers (`alerts.py:25`, `reviews.py:23`, `stream.py:20`).
- `PortfolioService._portfolios` (`ml/simulation/service.py:44`) is an unbounded in-memory dict that shadows the DB, and `list_portfolios` re-saves it into the DB when the DB is empty (`:192-199`).
- The `AlertService` lists and the NitiBot memory exist per process, so with `WEB_CONCURRENCY>1` each worker shows different alerts, portfolios cache and chat memory.

**Inconsistent layering:**
- `data/` holds both market-data plumbing and two unrelated persistence repositories; `db/` holds the third.
- `ml/*/service.py` files are application services: they orchestrate persistence (`ml/simulation/service.py:43` builds `PortfolioRepository()` itself; `ml/reviews/service.py:30` builds `ReviewRepository()`).
- Routes do business logic (persona return tables `portfolio.py:197-216`; demo fixtures `workspace.py:65-142`, `auth.py:303-319`; DataFrame-to-response shaping `market.py:63-99`, `137-146`).
- Production code detects the test runner (`data/service.py:34,165`: `"PYTEST_CURRENT_TEST" in os.environ`).

**Configuration**: one `Settings`, but fed by `os.getenv` in the class body plus two hand-written `.env` parsers plus direct `os.environ` reads (`ml/assistant/service.py:100`, `ml/reviews/tier3_llm.py:57`). `Settings` is a plain `BaseModel`, not `pydantic-settings`. The repo-root `.env` path is computed with `parents[3]` (`config.py:8`); the assistant uses `parents[4]` plus cwd plus `..`.

**Sync and async mixed**: 20 `async def` handlers call blocking code (finding 5; ruff `ASYNC240` also flags the `Path` I/O in `app.py:186`). On the other side, an async SQLAlchemy stack (asyncpg, aiosqlite, greenlet) exists only for ~10 small auth/workspace queries, while every heavy path is sync pandas/scipy. That stack is also the only reason `normalize_database_url` exists (`db/session.py:35-78`: rewriting `sslmode` to `ssl` and stripping the libpq-only params that asyncpg rejects). A libpq driver (psycopg) accepts Neon URLs as they are.

**Over-broad exception handling**: 64 `except Exception` in `src/app`; 11 are `except Exception: pass`/silent. Examples:
- `db/session.py:100`, `ml/assistant/service.py:44`, `data/streaming.py:85,117,147`, `ml/forecasting/service.py:165,250`, `ml/simulation/service.py:121`, `ml/reviews/agent.py:64`, `ml/portfolio/allocation.py:183`
- `alerts/service.py` alone has 6. One of them hides the `list_portfolio_ids` AttributeError (section 2).
- `security.verify_password` returns False on any exception (`auth/security.py:27`), which is fine.
- `get_optional_user` swallows everything, including DB outages, and treats them as "guest" (`auth/dependencies.py:111-113`). A Neon outage therefore shows up as being logged out.

**Custom code that reimplements a dependency**:
- Two `.env` parsers when python-dotenv is installed.
- The hand-rolled atomic secret file (`config.py:60-81`), which goes away if production requires `SECRET_KEY`.
- The `to_dict()` serializers (7, `db/models.py`), which Pydantic `from_attributes` replaces.

**`start_all.py` scope**: one script does a frontend build, port-killing with `kill -9`, the backend launch, Android SDK discovery, emulator boot and deep-link opening, and it has 7 unit tests. It's a personal dev tool; it shouldn't be part of the backend's test suite.

---

## 5. Correctness, security and operability risks

Confirmed with line numbers (beyond the top ten):

**Auth**
- Register reveals whether an email exists: 400 "A user with this email address already exists." (`auth.py:123-127`).
- Login timing differs: no bcrypt when the user doesn't exist (`auth.py:204`).
- No rate limit anywhere (no limiter in deps). `/auth/login` and `/auth/register` are open to brute force and spam, and bcrypt with 12 rounds (`security.py:13`) is a CPU cost an attacker can trigger, on the event loop because `login` is `async def` (`auth.py:192-204`).
- Refresh tokens aren't rotated or revocable. `/auth/refresh` mints a new pair (`auth.py:271-272`) but the old refresh token stays valid for 7 days. There is no `jti`, denylist or logout.
- A production run without `SECRET_KEY` silently uses a generated file secret (`config.py:83-89`); it should refuse to start.
- Personas: the backend default `"Moderate"` (`auth.py:153,165`; `workspace.py:32,50`; `db/models.py:116,181`) isn't a `RiskPersona` value (`core/models.py:274-278`), and `RiskCalibrationRequest.persona` / `CreateBasketRequest.risk_persona` are free strings (`workspace.py:32,50`), so any value is stored.

**Authorization**
- `/portfolios*` and `/alerts*` have no auth (finding 4).
- `/notifications/subscribe` stores any endpoint string in an unbounded in-memory list (`alerts/service.py:185-192`), a memory-growth vector. `PushSubscriptionRequest.endpoint` has no `max_length` (`core/models.py:881-884`).

**Input validation gaps**
- `CreatePortfolioRequest.name` has no `max_length` (DB column 128 chars; Postgres would reject with a 500), and `custom_allocations: List[Dict[str, Any]]` is unbounded and unvalidated (`core/models.py:661-667`).
- `ChatMessageRequest.message` has no `max_length`, and the free-form `context: Dict` is fed into the RAG prompt (`core/models.py:674-677`, `ml/assistant/service.py:148-149`), so prompt size and cost are unbounded.
- `/stream/ticks` accepts `interval=0.01` and `max_ticks=None` (`stream.py:29-30`), so each connection can stream 100 events/s forever.
- `BacktestRequest.parameters: Dict[str, Any]` is unvalidated (`core/models.py:467`).
- Date strings everywhere are `Optional[str]` without a format check (market, regime, backtest).

**CORS** (`app.py:70-86`): credentials are allowed for all localhost ports and any `*.jayadityadev.tech` subdomain over http as well as https. Auth uses a bearer header, not cookies, so the real risk is low. Tighten the origins per environment anyway.

**Error responses leak internals**:
- `str(e)` is returned in the 500/400 `detail` at `regime.py:31,44,58`, `explore.py:34,50,66`, `market.py:115` and `backtest.py:114,130,155,174`, where any `Exception` becomes a 400 with its message.
- `chat.py:56-69` returns the redacted exception text.
- The global handler (`app.py:89-101`) is good, but these local handlers bypass it.
- `app.py:59` logs `str(exc)` on `init_db` failure. asyncpg and SQLAlchemy messages carry the DB user and host but normally not the password, so the leak is low, but log `type(exc).__name__`. Also fail startup in production instead of serving with no schema.

**Logging of secrets**: none found (`grep` for logging of `DATABASE_URL`/`api_key`: `db/session.py:69` logs only the dropped parameter's name). `/health` returns only the dialect name (`health.py:13-15`), not the URL. Good.

**Thread and process safety**:
- `RegimeService._ensure_fitted` (`ml/regime/service.py:35-48`) lazily fits a shared sklearn GMM with no lock; concurrent threadpool requests and the open `/regime/train` race on it.
- `ParquetMarketCache.save_history` writes non-atomically (`data/cache.py:52`), so with more than one worker or concurrent threads a reader can see a half-written Parquet file. Write to a temp file and `os.replace` it.
- The SQLite sync engines get no WAL pragma, although `README.md:64` and `docs/ARCHITECTURE.md` claim "WAL Mode" (`grep WAL src/app` finds nothing).

**Correctness bugs on the way** (no fix proposed in ml numerics; route and service level only):
- `ml/alerts/service.py:244` calls a nonexistent method (section 2).
- `GET /` and `/app` return 500 when `static/dist` is missing, because the routes are registered whenever `static/` exists (`app.py:151-159`), not when `dist/index.html` does.
- `GET /portfolios/{id}` writes to the DB (`ml/simulation/service.py:136`): a GET with side effects.
- MTM is computed with `elapsed_days=30` and the benchmark start `nifty_hist.iloc[-30]` hardcoded (`ml/simulation/service.py:115-120,131`), so "alpha versus NIFTY" ignores the portfolio's real creation date. This is a domain question for the owner.
- The basket-review fallback returns all basket reviews when a target has none (`reviews_repo.py:80-87`), so every new basket shows the seed reviews as its own.
- Seeded fake reviews (named people, "Verified" badges, `reviews_repo.py:137-250`) and seeded alerts with `now()` timestamps (`alerts/service.py:69-130`) are presented as live content. Product and compliance question (SEBI framing appears in `CONTEXT.md`).

**Startup cost**: imports are heavy (pandas, scipy, sklearn and, until removed, lightgbm); the cold test start took about 40 s on the busy machine. The first `explore/stocks` request computes over the whole universe, cached 60 s per process. No warm-up, no readiness probe.

**Health checks**: `/health` does no I/O (fine for liveness). `/health/db` exists but no probe uses it. The deploy check (`deploy.yml:46-53`) curls the host port directly.

**Dockerfile** (`Dockerfile`):
- Runs as root (no `USER`).
- `build-essential` and `libgomp1` in the runtime image (`:31-35`).
- `pip install ".[ai]"` ignores `uv.lock`, so builds aren't reproducible (`:46-47`).
- `COPY src/` comes before the dependency install (`:41-47`), so any code change re-installs all dependencies.
- The node stage copies `src/app/static/` including the 5.8 MB APK (`:20`).
- No volume for `/app/data` (finding 1).
- The health check uses curl, which is the reason curl is installed.

**Compose**: port 8000 is published to the internet next to Caddy (`docker-compose.yml:23-24`). There's no `env_file`/`SECRET_KEY`/`ENVIRONMENT`, no data volume, and `WEB_CONCURRENCY` defaults to 1 (correct given the in-memory state).

**Caddyfile**: fine. HSTS with `preload` is a long commitment; the owner should know.

**CI**: `deploy.yml` doesn't depend on any test job, uses `docker compose down` then `up --build` (downtime during the build) and `git reset --hard` on the server, and writes `.env` only if it is missing. `docker-build.yml` runs `-p 8000:8000` and curls `/health` only. `build-apk.yml` builds the APK. **No backend test, lint or type check runs in CI.**

---

## 6. Structure

### Current layout and its inconsistencies

```
src/app/
  api/app.py            app factory + CORS + error handler + SPA/APK serving + inline alias route + module-level app
  api/routes/*.py       14 routers; 2 use async DB, 4 async-wrap sync work, rest sync; mixed service lookup styles
  auth/                 security.py (bcrypt/JWT), dependencies.py (3 user deps)
  core/                 config.py (Settings + .env loader), models.py (973-line schema bag), friction.py (quant), market_clock.py (dead)
  data/                 market data (provider, cache, cleaner, service, streaming, liquidity[dead]) AND persistence (storage.py, reviews_repo.py) AND JSON datasets
  db/                   async engine + ORM for users/workspaces/baskets (a second portfolio model)
  ml/<area>/            numerics + per-area *Service classes that also own persistence and app orchestration
  universe.py           static universe + ESG + symbol helpers (private map leaked)
  static/               PWA assets + committed APK
```

Inconsistencies: there are two places called "persistence" (`data/`, `db/`) with two Bases and two drivers; there are two portfolio domains (virtual portfolios versus workspace baskets) and only one is used; service wiring is part in `create_app`, part created lazily in routes; schemas live in `core/models.py` for most routes but are route-local for auth and workspace; `core/` holds both cross-cutting config and quant logic.

### Target structure (the smallest one that removes the real problems)

```
src/app/
  api/
    app.py              factory only: settings, middleware, exception handlers, include routers once, SPA mount
    deps.py             typed service providers (one style: Annotated[XService, Depends(...)]), get_session, current_user/optional_user (moved from auth/dependencies.py)
    errors.py           domain exceptions -> HTTP (NotFound->404, InvalidInput->400, Unavailable->503); no str(e) on 5xx
    routes/             one module per resource; aliases removed; auth.py keeps its own small schemas
  auth/security.py      unchanged (hashing, JWT)
  core/
    config.py           Settings(BaseSettings) from pydantic-settings; the single place env is read
    friction.py         unchanged (quant, frozen)
  schemas/              core/models.py split by domain: market.py, regime.py, forecast.py, basket.py, backtest.py,
                        portfolio.py, assistant.py, literacy.py, compounding.py, alerts.py, reviews.py
  db/
    base.py             one DeclarativeBase
    session.py          ONE engine + sessionmaker from settings.database_url (default sqlite:///data/quantniti.db)
    models.py           all ORM tables: users, portfolios(+owner_id), holdings, transactions, daily_snapshots, reviews
                        (+ workspace tables only if the owner keeps them)
    repositories/       portfolios.py (from data/storage.py), reviews.py (from data/reviews_repo.py)
    migrations/         Alembic, baseline = current tables
  data/                 market data only: provider, cache, cleaner, service, streaming, universe.py, *.json
  ml/                   unchanged internally (behaviour-frozen); ml/*/service.py stay the application services,
                        but receive repositories by injection instead of constructing them
  static/               PWA assets (no APK)
```

Conventions:
- One API prefix, `/api/v1`. Keep the `/api` mirror until the frontend migrates, then delete it.
- A handler is `def` unless it awaits real async I/O.
- Services are built once in `create_app` and reached only through `api/deps.py`.
- Routes do no business logic and no DataFrame shaping; that moves into the service, returning schemas.
- Every response has a `response_model`; ORM-to-schema goes through `model_validate(..., from_attributes=True)`.
- Env is read only in `core/config.py`.
- No test-runner detection in product code: tests inject `MockDataProvider`.

**Persistence decision: one synchronous SQLAlchemy engine** (psycopg 3 for Postgres/Neon, stdlib sqlite3 locally). Retire the async stack. The reasons:
- Every heavy path is synchronous pandas/scipy/yfinance (the ml services, both repositories, the alert evaluator). Converting them to async would ripple through `ml/` orchestration and about 30 tests, and the CPU work would still need a threadpool.
- The async stack covers only auth (4 handlers) and the product-dead workspace routes.
- Sync `def` handlers run in FastAPI's threadpool, which also fixes finding 5 for portfolio, grow and backtest without `run_in_threadpool` boilerplate.
- psycopg is libpq-based and accepts Neon URLs as they are (`sslmode`, `channel_binding`), so `normalize_database_url` and its LIBPQ workaround (`db/session.py:25-78`) can be deleted.
- Dependency changes: drop `asyncpg`, `aiosqlite`, `greenlet`, `sqlalchemy[asyncio]`; add `psycopg[binary]`.
- Cost: rewrite `auth.py` and `dependencies.py` to sync sessions (about 150 lines of mechanical `await` removal) and convert the async fixtures in `test_auth_and_db.py` (20 tests) and `test_db_config.py`.

The alternative, keeping both stacks but pointing them at one URL and one file, needs a sync Postgres driver anyway and keeps two engines; it's a smaller first step (step 5a below) if the owner wants to stage it.

**What is not worth moving**: `ml/` internals (hrp, regime, forecasting, backtest engine, compounding, allocation, rebalance) stay byte-for-byte, and only their imports change. `ml/*/service.py` doesn't move to a `services/` package; documenting that `ml/<area>/service.py` is the service layer is enough, and moving 9 files is taste. `universe.py` moves to `data/` only as part of the final pure-move step, if at all. `core/friction.py` stays.

**ml invariants the tests protect (treat as frozen):**
- `tests/unit/test_quant_gate_invariants.py` (8 tests):
  - no pre-IPO back-fill leakage in the cleaner, no VIX back-fill leakage in regime features;
  - Itô drift and the suitability NaN guard in the forecaster;
  - HRP weight caps plus NaN-safe shrinkage;
  - T+1 causality in the backtest and the friction None-guard;
  - guardrails for liquidity, reviews, assistant and alerts;
  - stale-cache-first plus synthetic gating in `MarketDataService`;
  - review, alert, context and rebalance hardening.
- `tests/unit/test_quant_audit.py` (25 tests):
  - Ledoit-Wolf positive definiteness and ridge, quasi-diagonalisation, recursive bisection, weight caps, CVaR, diversification ratio;
  - Markov row-stochasticity, stationary distribution, persistence, Hurst, deterministic state order and NaN robustness;
  - forecaster 5.5% repo baseline and quantile monotonicity;
  - Sharpe, Sortino, MaxDD, Calmar, CAPM alpha and beta;
  - lump-sum, SIP and step-up maths and GBM cones;
  - zero drift across repeated runs.
- Also: `test_hrp_optimizer` (13), `test_compounding_engine` (7), `test_discrete_allocation` (6), `test_backtest_engine` (6), `test_indian_statutory_friction` (3), `test_regime_*`, `test_markov_regime`, `test_rebalance_engine`, `test_stock_factors`.

These must pass unchanged, except for import-path edits, after every step.

### Move map

| From | To | Kind |
|---|---|---|
| `data/storage.py` ORM classes (`PortfolioRecord`, `HoldingRecord`, `TransactionRecord`, `DailySnapshotRecord`, `ReviewRecord`) | `db/models.py` (on `db/base.Base`) | move and merge |
| `data/storage.py` `PortfolioRepository` | `db/repositories/portfolios.py` | move; take a sessionmaker instead of building an engine |
| `data/reviews_repo.py` `ReviewRepository` (minus seeding) | `db/repositories/reviews.py` | move; seeding becomes an explicit dev command or migration data step (owner decision) |
| `db/session.py` (async) | `db/session.py` (sync, one engine) | rewrite |
| `auth/dependencies.py` | `api/deps.py` | move (sync) |
| the 9 `get_*_service` helpers in routes | `api/deps.py` | merge into one style |
| `core/models.py` (85 classes) | `schemas/<domain>.py` (11 files) | pure split; then fix imports in about 60 modules and tests in one mechanical commit (no shim left behind) |
| route-local schemas in `workspace.py` | deleted with the routes, or `schemas/workspace.py` if kept | — |
| `api/app.py` inline `/stocks/explore` alias | `routes/explore.py` | move |
| persona return table `routes/portfolio.py:206-216` | `ml/portfolio/compounding_engine.py` (or `schemas` constant) | move, same numbers |
| the two `.env` loaders | deleted; `pydantic-settings` `env_file` | replace |
| `core/market_clock.py`, `data/liquidity.py` (if the owner agrees), `PortfolioSimulator`, dead universe aliases | deleted | delete |
| `universe.py` | `data/universe.py` (optional, last) | pure move |

---

## 7. Tests

**Covered well**: quant numerics (above); review tiers 1 and 2 and the verification agent; NitiBot context, memory, edge cases and service (Gemini mocked); the auth security primitives, register/login/refresh/me happy paths, invalid-token rejection on workspace writes, cascade deletes (`test_auth_and_db.py`, 20 tests); `.env` loading, URL normalisation, health routes (`test_db_config.py`); JWT secret file behaviour (`test_jwt_secret.py`); route contracts for most API groups through httpx `ASGITransport` with `MockDataProvider`.

**Slow or network-bound**: none under pytest, because product code switches to `MockDataProvider` when `PYTEST_CURRENT_TEST` is set (`data/service.py:34`). The slowest files are `test_backtest_api`, `test_portfolio_service` and `test_portfolio_api` (about 2-3 s each warm). The hazards are `test_start_all.py` (kills a port, probes the LAN), the dist-dependent tests (6), and tier-3 Gemini calls if `GEMINI_API_KEY` leaks in through the assistant's own `.env` loader when tests run from the main checkout.

**Tests that assert implementation details** (will break during the restructure; update them in the same commit):
- `test_portfolio_storage.py:23,93` builds `PortfolioRepository(database_url=...)` and asserts `get_table_names()`.
- `test_multi_portfolio_api.py:26`, `test_review_service.py:15-19` and `test_reviews_api.py:28` construct repositories by URL or set `app.state.*`.
- `test_alerts_api.py:31,58,83` reaches into `app.state.alert_service.add_alert` and calls the routes slated for deletion.
- `test_db_config.py:11,34-66,72,100` tests `load_env_file` directly and monkeypatches `health.db_session.engine`. Rewrite these for `Settings` from pydantic-settings and the sync engine.
- `test_auth_and_db.py:41-86` uses async engine and session fixtures plus `dependency_overrides[get_db]`; convert to sync.
- Route-alias tests: `/portfolio/create` (`test_portfolio_api`, `test_compounding_api`, `test_end_to_end_integration`), `/baskets/recommend`, `/quant-lab/backtest`, GET `/grow/recommend`, GET `/backtest/run`, `/regime/train`, `/market/sync`, `/explore/{t}/esg`. Each assertion moves to the surviving path.
- `test_portfolio_simulator.py`, `test_day_over_day_mtm.py` use the `PortfolioSimulator` wrapper.
- `test_market_session_clock.py`, `test_universe_expansion.py` (liquidity part) and `test_quant_gate_invariants.py:111` (liquidity guard) go away with their dead modules, only if the owner approves deleting `liquidity.py`.
- `test_quant_audit.py:249` calls the private `_compute_derived_metrics` (ml, untouched, so fine).

**Missing**:
- Authorization: no test that one user cannot read or delete another's portfolio (there is no ownership at all yet). No test of `/auth/login` throttling, refresh-token reuse, or production refusing to start without `SECRET_KEY`.
- Persistence: nothing proves portfolios and reviews honour `DATABASE_URL`; no migration test; no test runs against Postgres (a CI service container or a Neon branch would do it).
- Frontend contract: no snapshot of the JSON shapes the 25 used operations return. A cheap guard is one test that freezes `app.openapi()` for exactly those 25 operations and diffs it in CI, so a restructure can't silently change a field the UI reads.
- Hermeticity: an autouse fixture that `chdir`s into `tmp_path` (or settings pointing `data_dir` at `tmp_path`), so tests stop writing `./data`.
- A test that `GET /` without `dist` returns 404 rather than 500, or a skip marker on the dist-dependent tests when `dist` is absent.

---

## Ordered restructure plan

Each step leaves the fast set green (352 pass plus the 6 dist-dependent failures until `npm run build`), is a separate commit, and is listed safest and highest-value first. "FE" lists frontend call sites whose behaviour changes. **[owner]** marks a step that needs the owner's go-ahead (data migration or production deployment files).

**Step 0: Guard rails, no behaviour change (do now, S).**
- Files: new `tests/conftest.py` fixtures (autouse `chdir(tmp_path)`; skip the dist tests when `src/app/static/dist/index.html` is absent); new `tests/integration/test_frontend_contract.py` (OpenAPI snapshot of the 25 used operations); `.github/workflows/ci.yml` running `uv sync --locked` plus the fast set plus `ruff check --select F401,F841` on PRs.
- Risk: low.
- Verify: fast set green; CI green on a PR.
- FE: none.

**Step 1: Delete proven-dead code, scripts and dependencies (do now, M).**
- Delete:
  - `scripts/capture_*.py` (3), `test_and_analyze_all.py`, `test_portfolio_tracking.py`, `verify_all_endpoints.py`, `verify_all_ai_services.py`, `scripts/archive/` (10); update `scripts/README.md`;
  - `core/market_clock.py` plus its test;
  - `PortfolioSimulator` (point its 2 tests at the free functions);
  - unused universe aliases; `get_regime_info`, `get_subscriptions`, `_push_dispatch_log`, `record_transaction`;
  - dead settings fields; the `settings.gemini_api_key` fallback; the unreachable line;
  - 66 F401 imports and 8 F841 locals.
- `pyproject.toml`: remove `lightgbm`, `greenlet`; move `matplotlib` to a `figures` group and `httpx` to `dev`; `uv lock`.
- Risk: low; scripts have no importers (grep).
- Verify: fast set; `uv run python -c "import app.api.app"`.
- FE: none.
- Not in this step (each needs the owner, see open questions): `data/liquidity.py`, the APK, `docs/pdfs`, `.scratch`.

**Step 2: Remove unused route aliases and twins (do now, S).**
- Delete:
  - `/portfolios` POST, `/portfolio/create`, `/portfolio/activate`;
  - `GET /grow/recommend`, `/baskets/recommend`;
  - `GET /backtest/run`, `POST /backtest/{compare,shootout}`, `/quant-lab/backtest`;
  - `/explore/{t}/esg`; `/vite`, `/client`, `/download/apk`.
- Retarget the tests listed in section 7.
- Risk: low; the frontend uses none of them (section 2a).
- Verify: fast set plus the contract snapshot unchanged.
- FE: none. Keep both `/api` and `/api/v1` for now.

**Step 3: One settings object (do now, S-M).**
- `core/config.py` becomes `Settings(BaseSettings)` (add `pydantic-settings`) with `env_file=".env"`; tests pass `_env_file=None` through a conftest env var. Delete `load_env_file` and `ml/assistant/service.py:_load_env_file_if_present`; read `GEMINI_API_KEY` through settings (`assistant/service.py:100`, `reviews/tier3_llm.py:57`).
- Add `environment: Literal["development","test","production"]`. Production requires `SECRET_KEY` (fail fast; keep the file secret for dev only).
- Replace `PYTEST_CURRENT_TEST` detection with explicit injection: tests already pass `MockDataProvider` in most fixtures; the rest get a conftest fixture.
- Make the default SQLite path one value: `data/quantniti.db`.
- Risk: medium, because import-time config is used everywhere.
- Verify: fast set; `test_db_config.py` and `test_jwt_secret.py` rewritten for `BaseSettings`.
- FE: none. Production effect: none until compose passes the variables (step 9).

**Step 4: Error handling and route boilerplate (do now, M).**
- Add `api/errors.py`: `NotFoundError`, `InvalidInputError` and handlers. Services raise those; routes stop catching `Exception`. Remove every `detail=str(e)` on 5xx and the `Exception→400` in backtest.
- `api/deps.py`: one provider style for all 9 services; no lazy construction in routes.
- Turn the 20 blocking `async def` handlers into `def`. `auth.py` stays async until step 5.
- Move the persona table out of `routes/portfolio.py` (same numbers). Fix `GET /` when `dist` is missing.
- Risk: medium. Error bodies change from `"Failed to ...: <exception text>"` to a generic message, and status codes may change for unexpected errors (400 to 500 in backtest).
- Verify: fast set plus the contract snapshot (only `detail` strings differ).
- FE: `ProToolsBacktester.tsx:81`, `StrategyShootout.tsx:75` and `LearnPage.tsx:100` treat any non-OK response as null (`res.ok ? ... : null`), so they're unaffected. Check `NitiBotModal.tsx:91` for display of `detail`.

**Step 5: One persistence layer [owner: touches the production DB schema] (L).**
- 5a (staged, optional): point `PortfolioRepository` and `ReviewRepository` at `settings.database_url` through a sync engine from `db/session.py`; one Base; merge the storage ORM classes into `db/models.py`.
- 5b: convert the auth deps and routes to sync sessions, delete the async engine and `normalize_database_url`, swap drivers (`psycopg[binary]` in, `asyncpg`/`aiosqlite`/`greenlet` out).
- Add Alembic: the baseline revision is today's tables (users, workspaces..., portfolios, holdings, transactions, daily_snapshots, reviews). `init_db` becomes `alembic upgrade head` at deploy, and a failure stops startup in production.
- Move the review seeding out of the constructor (explicit dev command; keep or drop the seeds per the owner). Fix the `list_portfolio_ids` call to `repository.list_portfolios()`. Drop `PortfolioService._portfolios` (the DB is the source of truth). Add the WAL pragma for SQLite.
- Data: today's production portfolios and reviews are in an ephemeral container SQLite (no volume), so there's probably nothing to migrate. The owner must confirm. Users/workspaces in Neon keep their tables, and the new tables don't collide by name.
- Risk: high (driver swap, schema).
- Verify: fast set (repositories by URL in tests become sessionmaker fixtures); plus a one-off run of the persistence tests against a Neon branch or a local Postgres container (needs Docker, not allowed on this machine today).
- FE: none if the shapes hold (contract snapshot).

**Step 6: Auth on user-data routes [owner: changes the product contract] (M).**
- Portfolios: add `owner_id` (FK users) through an Alembic revision. Create, list, get and delete require `current_user`; guests keep the frontend's synthetic Demo Portfolio.
- Alerts and notifications: mutating routes deleted (step 2 follow-up) or require auth; `subscribe` requires auth and stores the subscription in the DB, or the in-memory push simulation is dropped.
- Also here: `/market/sync` and `/regime/train` deleted (or admin-token gated, run as CLI); login and register rate limit (`slowapi`, or a small in-memory limiter for a single worker); a generic register response; refresh rotation with a `jti` stored on the user row (minimal) or a short-lived refresh with reuse detection.
- Risk: medium-high.
- FE: needs the frontend to send `Authorization` on `GrowPage.tsx:130` (`/portfolios/activate`), `PortfolioPage.tsx:41` (`/portfolios`), `PortfolioPage.tsx:140` (`/portfolio/compounding` with `portfolio_id`) and `pwaService.ts:102` (`/notifications/subscribe`). The frontend has no shared authenticated fetch today (`Authorization` appears only in `authSession.ts:112`), so coordinate with the frontend restructure.

**Step 7: Workspace routes [owner] (S).** Either delete `routes/workspace.py`, the four workspace ORM tables (`PortfolioBasket`, `BasketHolding`, `RiskCalibration`, `PaperTradeOrder`), the register auto-provisioning (`auth.py:140-176`) and the `workspaces` list in `/auth/me`, or keep them, deduplicate the 3 resolution blocks, add `response_model`s and fix `"Moderate"` to a `RiskPersona`. Recommendation: delete; the virtual portfolio with `owner_id` (step 6) is the one portfolio concept the UI uses. A table drop on Neon is a data migration. FE: `authSession.ts`/`useAppStore.ts` read `workspaces` from `/auth/me`? Verify against the frontend branch in flight before deleting.

**Step 8: Split oversized modules (M, mechanical).** Split `core/models.py` into `schemas/<domain>.py`. Each moved class keeps its name and fields, so the contract snapshot can't move. Fix all imports in one commit (no re-export shim kept). `universe.py`: replace the 4 copy-pasted dedupe loops with one helper and stop exporting `_SYMBOL_MAP` (add `get_symbol_meta()`). `data/storage.py` is already split by step 5. Risk: low (imports only). Verify: fast set plus the contract snapshot. FE: none.

**Step 9: Deployment hardening [owner: production] (M).**
- Dockerfile:
  - `uv sync --locked --no-dev` in its own layer before `COPY src/`;
  - non-root `USER`;
  - drop `build-essential` and `libgomp1`;
  - healthcheck with `python -c` (or keep curl);
  - no APK copied;
  - `CMD uvicorn app.api.app:app --proxy-headers --forwarded-allow-ips=<caddy>`, which deletes `serve_production.py`.
- Compose:
  - `env_file: .env` or explicit `ENVIRONMENT=production` and `SECRET_KEY`;
  - a named volume for `/app/data` (Parquet cache and, if SQLite stays, the DB);
  - no public `8000` port (health check through the `docker compose exec` network).
- deploy.yml:
  - depends on the CI test job;
  - writes `ENVIRONMENT`/`SECRET_KEY`/`DATABASE_URL` from secrets;
  - `docker compose build` then `up -d` (no `down`) to cut downtime;
  - runs `alembic upgrade head`;
  - probes `/api/v1/health/db`.
- Risk: medium (the production cut-over invalidates current sessions once, when `SECRET_KEY` replaces the file secret).
- FE: none.

**Step 10: Single API prefix [coordinate with frontend] (S).** After the frontend calls only `/api/v1/*` (11 of its 25 call sites already do), stop mounting the `/api` mirror (`app.py:205`); rename `settings.api_v1_prefix`. FE: every call site in section 2a that uses `/api/...` without `v1`: `AuthModal.tsx:41`, `RegimeRadar.tsx:85`, `LandingPage.tsx:24,32`, `NitiBotModal.tsx:56,91`, `MarketPulse.tsx:58`, `NotificationDrawer.tsx:86`, `StrategyShootout.tsx:75`, `StockProfileModal.tsx:149`, `ProToolsBacktester.tsx:81`, `PortfolioPage.tsx:140`, `LearnPage.tsx:100`, `authSession.ts:111,123`, `ExplorePage.tsx:218`.

### Do now versus not worth it

Do now (no owner gate): steps 0-4 and 8. Each is S-M and protected by the fast set plus the contract snapshot.

Needs the owner: steps 5, 6, 7, 9 and 10; deleting `data/liquidity.py`; removing the APK; the seeded reviews and alerts.

Not worth it, and why:
- Converting the codebase to async: every hot path is CPU-bound pandas; sync handlers in the threadpool are simpler and enough at this scale.
- Moving `ml/*/service.py` into a `services/` package: taste, about 9 files of churn, no defect removed.
- Merging the two RSI implementations: they differ numerically (`com`/`adjust`/`fillna`), and both are covered by frozen tests and evidence docs.
- Unifying the per-service caches: they're small and local.
- A generic repository base class: two repositories don't justify the abstraction.
- Replacing `universe.py` data literals with a DB table: static reference data belongs in code or JSON.
- Rewriting `start_all.py`: it's a personal dev tool; delete it or leave it, but keep it out of the backend suite.

---

## Open questions for the owner

1. Is `DATABASE_URL` actually set on the Lightsail server's `.env`, and does `/api/v1/health` in production report `"database": "postgresql"`? (It can't be determined from the repo; the compose file only forwards it.)
2. Is there any production portfolio or review data worth keeping? Without a volume, every deploy wipes them, so probably not; confirm before step 5.
3. Workspaces: delete them (recommended) or make them the ownership model?
4. `data/liquidity.py`: delete (with the liquidity assertions in `test_quant_gate_invariants.py:111` and `test_universe_expansion.py`), or wire it into universe screening as the docs imply?
5. Seeded "verified" reviews with named people and seeded alerts timestamped "now": keep as demo content (then label it as demo), or drop? There's a SEBI-framing concern.
6. Should unused but harmless read routes (`/market/history`, `/market/returns`, `/market/universe`, `/regime/history`, `/explore/forecast`, `/literacy/{key}`, `/portfolio/{id}/rebalance*`, `/order-sheet`) remain as a public API, or go? Rebalance and order-sheet are ADR-0003 features with no UI.
7. Is an anonymous user allowed to create a virtual portfolio (then needs an anonymous owner id, for example a device token), or is login required (simpler)?
8. Benchmark alpha uses a fixed 30-day window (`ml/simulation/service.py:120,131`). Intended?
9. APK distribution: keep `/apk` served from the app (then from a volume or release download), or link to the CI artifact or a release?
10. Which dev launcher stays: `start_all.py` (emulator) or `scripts/serve_mobile.py`?

Not determined here: production runtime facts (questions 1-2); whether the in-flight frontend branch (uncommitted `LoginPage.tsx`/`SignupPage.tsx`/`authSession.ts` edits in this worktree) adds new backend calls such as `/auth/logout` or workspace reads; behaviour against real Postgres (no Docker, no Neon allowed); `test_start_all.py` results (not run); the 6 dist-dependent tests after a frontend build (no frontend runs allowed).
