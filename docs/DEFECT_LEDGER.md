# QuantNiti — Defect Ledger (Top 10 User Journeys)

> **Audit Scope:** Strictly read-only runtime verification across `src/`, `scripts/`, `android/`, deployment configs, and on-disk DBs. Ranked by user/security/data-integrity impact (`P0` -> `P2`).

---

## P0-1: Portfolio Regime-Shift Rebalance Detection, Empty-Target Liquidation & Accounting / Concurrency Corruption

- **Severity:** `P0` (Core product promise broken + total liquidation on empty targets + financial/concurrency state corruption)
- **Entry Path:** `/#/portfolio` -> `PortfolioPage.tsx:54-77,146-153` -> `GET /api/portfolio/{portfolio_id}/rebalance` & `POST /api/portfolio/{portfolio_id}/rebalance/apply` -> `src/app/api/routes/portfolio.py:88,102` -> `PortfolioService.{get_rebalance_diff,apply_rebalance}` -> `compute_rebalance_diff` / `execute_rebalance` -> `PortfolioRepository.save_portfolio`.
- **Observed Failure Modes:**
  1. **Empty recommendation liquidates 100% of simulated holdings (destructive P0-1 x P0-3 interaction):** When stock histories are unavailable, `GrowService.recommend_basket()` (`ml/portfolio/service.py:83-214`) returns `allocations=[]` (or only a `LIQUIDBEES` sweep with `weight=0.0`). `compute_rebalance_diff()` (`ml/simulation/rebalance.py:70-71,84-86,142`) assigns `target_shares=0` (`action="SELL"`) to every existing holding and sets `is_rebalance_recommended=True`. Calling `apply_rebalance()` -> `execute_rebalance()` (`rebalance.py:164-186`) sells all positions into cash minus friction and persists `holdings=[]`.
  2. **Regime-shift detection is masked before comparison:** `PortfolioService.get_rebalance_diff()` (`src/app/ml/simulation/service.py:172-173`) calls `self.get_portfolio(portfolio_id, owner_id)` first. `get_portfolio()` (`service.py:155-167`) fetches `current_regime`, overwrites `portfolio.current_regime`, and persists it to DB. `compute_rebalance_diff()` (`src/app/ml/simulation/rebalance.py:26`) then evaluates `is_shift = current_regime != portfolio.current_regime`, which is `False` for any prior regime shift (it can only be `True` if two back-to-back `get_current_regime()` calls at lines 155 and 173 return different regimes). Note: `is_rebalance_recommended` (`rebalance.py:142`) still independently triggers on share-count diffs, but `previous_regime`/`new_regime` and shift rationale are lost.
  3. **Rebalance execution corrupts P&L, cost basis, cash & sweeps:** `execute_rebalance()` (`rebalance.py:174-199`) copies stale `total_pnl`/`total_pnl_pct` without deducting `friction_cost`, resets `buy_price = current_price` and `unrealized_pnl = 0.0` for *all* holdings (including unchanged shares), clamps `cash = max(0.0, portfolio.current_value - total_spent - friction_cost)` (silently erasing friction or inventing phantom capital if prices move between the two `get_portfolio()` calls inside `apply_rebalance`), omits `LIQUIDBEES` cash sweep (because `target_allocations` drops `shares` and `GrowService` sets `LIQUIDBEES` `weight=0.0`), and never records rebalance `TransactionRecord` rows.
  4. **Multi-worker lost updates & deleted-portfolio resurrection:** `PortfolioService._lock` (`simulation/service.py:63-67`) is a process-local `threading.RLock`, while `PortfolioRepository.save_portfolio()` (`data/storage.py:55-108,133`) is a full upsert + delete-and-reinsert of holdings (and re-emits initial `BUY` transactions whenever `record is None`). Under `WEB_CONCURRENCY > 1` (`scripts/serve_production.py:31-61`), a concurrent MTM refresh or rebalance in another worker can overwrite updates or resurrect a portfolio deleted concurrently.
  5. **500 Crash on valid portfolios:** Portfolios with `current_value > ₹1 Cr` or `< ₹1,000` or non-preset `horizon` raise `ValueError` inside `GrowService.recommend_basket()` (`ml/portfolio/service.py:64-69`), crashing both rebalance endpoints with HTTP 500 (neither route attaches `value_errors_as_bad_request`).
  6. **Stale compounding UI retained after rebalance:** After `handleApplyRebalance` (`PortfolioPage.tsx:146-153`), `serverPortfolios` is not refetched, so `serverValue` (the `useApi` dependency at `PortfolioPage.tsx:54,68`) remains unchanged and the UI keeps showing the pre-rebalance compounding projection without issuing a refreshed `POST /api/portfolio/compounding`.
- **Files Involved:** `src/app/ml/simulation/service.py:63-67,155-215`, `src/app/ml/simulation/rebalance.py:19-208`, `src/app/api/routes/portfolio.py:83-109`, `src/app/ml/portfolio/service.py:64-179,257`, `src/app/data/storage.py:55-148`, `src/frontend/pages/PortfolioPage.tsx:54-69,74-77,146-153`.
- **How to Reproduce:**
  1. With `^NSEI` available and stock histories unavailable, call `GET /api/portfolio/{id}/rebalance` then `POST /api/portfolio/{id}/rebalance/apply` on a ₹50,000 portfolio -> all holdings are marked `SELL` and liquidated to cash minus friction (`holdings=[]`).
  2. Create a portfolio (`POST /api/portfolios/activate`) while regime is A (or update `portfolios.current_regime` in DB to a different `MarketRegimeType`), then call `GET /api/portfolio/{id}/rebalance` -> observe `previous_regime == new_regime` and `trigger_reason == "Periodic portfolio risk re-alignment."`.
  3. Call `POST /api/portfolio/{id}/rebalance/apply` -> observe `total_pnl` unchanged despite `estimated_friction_inr > 0`, every holding's `unrealized_pnl == 0.0`, and `transactions` table missing rebalance entries.
  4. Activate a portfolio with `custom_allocations` and `capital: 20000000` -> `GET /api/portfolio/{id}/rebalance` returns HTTP `500`.

---

## P0-2: NitiBot AI Assistant — Unauthenticated Quota Abuse, Session Context Contamination & Discarded RAG Context

- **Severity:** `P0` (Security + cost/OOM DoS + broken core feature)
- **Entry Path:** Sidebar / Mobile FAB "Ask NitiBot" -> `src/frontend/components/modals/NitiBotModal.tsx:38-51` -> `POST /api/chat` -> `src/app/api/routes/chat.py:27` -> `NitiBotService.chat` -> `RAGContextBuilder.build_context` / `ConversationMemoryManager` -> Google Gemini API.
- **Observed Failure Modes:**
  1. **Unauthenticated paid LLM endpoint + OOM DoS (when Gemini is configured):** `POST /api/chat` (`routes/chat.py:21-51`) has **no authentication**, **no rate limit**, and no `max_length` on `message` or `session_id` (`schemas/assistant.py:7-11`). When `service.is_available()` is `True` (i.e. `GEMINI_API_KEY` is configured; otherwise `routes/chat.py:31-36` returns HTTP `503`), any anonymous caller can burn Gemini quota or exhaust server RAM via random `session_id`s (`ConversationMemoryManager._sessions` has a 2h TTL with **no max session count**, `ml/assistant/memory.py:23-27`).
  2. **Cross-user session context contamination:** `ConversationMemoryManager` keys sessions solely by caller-supplied `session_id` with zero user binding. Reusing a known/guessed `session_id` contaminates that session's conversation history and permits model-mediated disclosure through subsequent prompts (there is no direct transcript-retrieval endpoint).
  3. **All frontend RAG context & literacy grounding silently dropped:** `NitiBotModal.tsx:43-47` sends `context: { regime: regime?.regime, basket_id: currentBasket?.basket_id, portfolio_value: activePortfolio?.current_value }`. `RAGContextBuilder.build_context()` (`ml/assistant/context_builder.py:50-51,80-87`) checks `isinstance(..., dict)` for `regime` and `basket`, ignores `basket_id` and `portfolio_value`, and `NitiBotService._answer()` (`ml/assistant/service.py:136-138`) never passes `request.message` into `user_context` (breaking literacy card lookup at `context_builder.py:256`). Every question silently falls back to a default ₹50,000 / 6M / Balanced basket.
  4. **Prompt & memory corruption + raw exception details:** `context_builder.py:173` formats negative drawdown with an extra `-` (`--7.5% (-₹-3,750.00)`); line 158 falsely claims `"LightGBM Quantile Cones"`; `assistant/service.py:141,163-169` persists the user turn *before* Gemini responds, leaving orphaned user turns on LLM error; malformed `context` dict values crash numeric format strings and expose raw `str(exc)` in HTTP `500` (though `routes/chat.py:40-51` explicitly redacts `service.api_key`, `AIza...`, and `key=...`).
- **Files Involved:** `src/frontend/components/modals/NitiBotModal.tsx:38-51`, `src/app/api/routes/chat.py:21-51`, `src/app/schemas/assistant.py:7-11`, `src/app/ml/assistant/service.py:98-175`, `src/app/ml/assistant/context_builder.py:43-260`, `src/app/ml/assistant/memory.py:16-81`.
- **How to Reproduce:**
  1. With `GEMINI_API_KEY` configured and no `Authorization` header, `curl -X POST http://127.0.0.1:8000/api/chat -H "Content-Type: application/json" -d '{"message":"hi","session_id":"victim-1"}'` -> invokes Gemini with no 401/429 (without `GEMINI_API_KEY`, returns `503`).
  2. In the UI, generate a ₹2,00,000 Aggressive 12M basket, open NitiBot, and ask *"What is my basket capital?"* -> observe payload sends `basket_id` string and backend grounds on default ₹50,000 Balanced 6M basket.
  3. With Gemini enabled, send `{"message":"hi","context":{"regime":{"confidence":"bad"}}}` -> HTTP `500` exposing Python `ValueError`/`TypeError` detail (API keys redacted).

---

## P0-3: Grow Wizard Custom Horizon Basket Generation (Guaranteed HTTP 422 Failure)

- **Severity:** `P0` (Primary acquisition/wizard flow hard-fails on exposed UI control)
- **Entry Path:** `/#/grow` -> Step 1 Capital -> Step 2 Custom Horizon Slider (`src/frontend/components/grow/Step2Horizon.tsx:62-74,150-191`) -> Step 3 Risk Persona -> `GrowPage.tsx:39` -> `POST /api/grow/recommend` -> `src/app/api/routes/grow.py:18` -> `BasketRecommendationRequest.validate_horizon`.
- **Observed Failure Modes:**
  1. **Guaranteed 422 on 32 of 36 slider values:** `Step2Horizon.tsx:62-67` initializes with the `6M` preset selected while displaying `9 Months` on the inactive custom slider; once the user interacts with the 1–36 month slider (`Step2Horizon.tsx:69-74,174-183`), `onHorizonChange(`${val}M`)` emits `"2M"`, `"4M"`, `"9M"`, `"18M"`, `"24M"`, `"36M"`, etc. On `POST /api/grow/recommend`, `BasketRecommendationRequest.validate_horizon()` (`src/app/schemas/basket.py:97-103`) rejects any value outside `{"1M", "3M", "6M", "12M"}` with HTTP `422` before `GrowService.recommend_basket()` executes (direct callers bypassing the schema hit `GrowService`'s `ValueError` at `ml/portfolio/service.py:67-69`, which maps to HTTP `400` via `api/deps.py:44-49` or `500` on unguarded rebalance routes).
  2. **`ESG_CONSCIOUS` persona ignored during stock selection:** `GrowService.recommend_basket()` (`ml/portfolio/service.py:95-103`) has branches only for `CONSERVATIVE` and `AGGRESSIVE`, sending `ESG_CONSCIOUS` into the generic `BALANCED` selection pool before applying an ESG weight tilt afterwards.
  3. **Silent empty basket on data outage & fabricated Trust Card metrics:** When stock histories are unavailable but `^NSEI` is cached, `GrowService` returns HTTP `200` with `allocations=[]`, `total_invested=0` (which in turn causes P0-1's rebalance liquidation), and hardcoded Trust Card hit rates / drawdown limits (`growth_calculator.py:40-45,130-136,198-209`, applying a `₹500` **annualized** fee-savings floor prorated by `days / 365`, e.g., `₹246.58` over `6M` on `₹1,000` capital stored in `estimated_annual_savings_rupees`).
- **Files Involved:** `src/frontend/components/grow/Step2Horizon.tsx:62-74,150-191`, `src/frontend/pages/GrowPage.tsx:39`, `src/app/schemas/basket.py:92-104`, `src/app/api/deps.py:44-49`, `src/app/ml/portfolio/service.py:64-179`, `src/app/ml/portfolio/growth_calculator.py:40-137,198-211`.
- **How to Reproduce:**
  1. Navigate to `/#/grow`, keep default capital, drag the **Custom horizon** slider (initially inactive at `9 Months` while `6M` is selected) to any non-preset value such as `10 Months` or `24 Months`, select any risk persona, and submit.
  2. Observe `POST /api/grow/recommend` with `{"capital":50000,"horizon":"24M","risk_persona":"Balanced"}` immediately fail at schema validation with HTTP `422`: `"Invalid horizon '24M'. Allowed values are: 1M, 3M, 6M, 12M."`.

---

## P1-4: Smart Alerts & Web Push Subscriptions (Dead Push Pipeline, Invalid VAPID Key & False-Positive Drift)

- **Severity:** `P1` (Broken feature + broken alerting correctness)
- **Entry Path:** Header/Sidebar Bell -> `NotificationDrawer.tsx:45,52,90` -> `GET /api/notifications/vapid-public-key`, `POST /api/notifications/subscribe`, `POST /api/alerts/evaluate`, `POST /api/notifications/test-push` -> `src/app/api/routes/alerts.py` -> `AlertService` & `evaluator.py`.
- **Observed Failure Modes:**
  1. **Web Push is completely non-functional:** `DEFAULT_VAPID_PUBLIC_KEY` (`ml/alerts/service.py:41-44`) is a hardcoded 73-char dummy string (~55 bytes, not a valid 65-byte uncompressed P-256 key -> browser `pushManager.subscribe()` rejects with `InvalidAccessError`), `DEFAULT_VAPID_PRIVATE_KEY` is `"dummy_private_key_for_offline_resilient_testing"`, `push_subscriptions` is write-only dead storage, no `pywebpush`/Web Push client exists anywhere, and no background alert scheduler exists.
  2. **`test-push` suppresses real regime alerts & lies on cooldown:** `POST /api/notifications/test-push` (`routes/alerts.py:118-130`) inserts a `REGIME_TRANSITION` alert with `symbol=None, portfolio_id=None`, occupying the exact 600s cooldown key `(user_id, "REGIME_TRANSITION", None, None)` and suppressing genuine regime alerts for 10 minutes; it ignores `add_alert()` returning `False` and always returns `{"dispatched": true}`.
  3. **False-positive portfolio drift alerts post-rebalance:** `HoldingRecord` never stores `target_weight`, so `evaluate_portfolio_drift()` (`ml/alerts/evaluator.py:52-57`) falls back to `holding.invested_amount / portfolio.initial_capital`. After a rebalance when `current_value != initial_capital`, target weights do not sum to 1.0, firing spurious >5% drift alerts on accurately weighted portfolios. `evaluate_micro_batch()` also evaluates stale `list_portfolios()` snapshots without MTM price refresh.
- **Files Involved:** `src/app/ml/alerts/service.py:41-44,86-187,206-225`, `src/app/ml/alerts/evaluator.py:52-57`, `src/app/api/routes/alerts.py:52-130`, `src/app/db/models.py:99-124,217-229`, `src/frontend/services/pwaService.ts:88-105`, `src/frontend/components/modals/NotificationDrawer.tsx:45-95`.
- **How to Reproduce:**
  1. Click "Enable push notifications" in `NotificationDrawer` -> `getVapidPublicKey` returns the 73-char dummy key; `pushManager.subscribe()` fails in Chromium/Firefox.
  2. Call `POST /api/notifications/test-push` twice within 10 minutes -> second call returns `{"dispatched": true}` while inserting 0 alerts and blocking real `REGIME_TRANSITION` alerts during cooldown.
  3. Rebalance a portfolio whose value grew +25% above `initial_capital`, then call `POST /api/alerts/evaluate` -> spurious `PORTFOLIO_DRIFT` alerts fire.

---

## P1-5: Market Cache Poisoning, Outage 500s & Live SSE Stream Coverage / Threadpool Starvation

- **Severity:** `P1` (Shared data corruption + availability DoS + broken live feed on 85%+ of universe)
- **Entry Path:** `GET /api/market/history`, `GET /api/stream/ticks`, and frontend `MarketStreamClient` (`src/frontend/services/marketStream.ts:33`) -> `MarketPulse.tsx` & `useLivePortfolioPrices.ts`.
- **Observed Failure Modes:**
  1. **Parquet cache truncation/poisoning & unauthenticated refresh:** `MarketDataService.get_history()` (`src/app/data/service.py:210-225`) fetches `provider.fetch_history(canonical, start_date=start_date, end_date=end_date)` and saves that **truncated date slice** over `./data/cache/{symbol}.parquet` via non-atomic write (`data/cache.py:51`). Any subsequent 5-year request (regime training, forecasts, backtests) reads the truncated file for 12 hours. `GET /api/market/history?force_refresh=true` is unauthenticated.
  2. **SSE live prices miss 45+ of 50+ universe stocks & false `SNAPSHOT` flip:** `MarketStreamClient` (`marketStream.ts:33`) connects to `/api/stream/ticks` with **no `?symbols=` parameter**, so `MarketTickStream` (`data/streaming.py:22,84`) streams only 7 hardcoded `DEFAULT_SYMBOLS`. Any portfolio holding outside those 7 never gets live updates. Navigating away from `/home` or `/portfolio` drops listener count to 0, disconnecting SSE and clearing `lastTickTimestamp`, flipping the Header market clock from `NSE Live` to `SNAPSHOT`.
  3. **Unauthenticated SSE threadpool starvation:** `GET /api/stream/ticks` (`routes/stream.py:15-53`) has no auth, no rate/connection limit, does not validate `symbols` against `is_valid_symbol`, and never checks `request.is_disconnected()`. Opening concurrent streams with 20 bogus tickers triggers uncached Yahoo Finance calls every 5s via `asyncio.to_thread`, starving all 46 sync REST endpoints.
  4. **Outage 500s & EOD-as-live leak:** `MarketDataService.get_history()` returns an empty DataFrame on outage instead of raising `MarketDataUnavailableError`, turning `/api/regime/*` and `/api/explore/*` outages into HTTP `500` (and poisoning `ExploreService._explore_cache` with `[]` for 60s). `MarketTickStream.fetch_tick()` (`data/streaming.py:54-68`) emits `yahoo_eod_history` fallback closes stamped with `now()` as live ticks.
- **Files Involved:** `src/app/data/service.py:195-255`, `src/app/data/cache.py:51`, `src/app/data/streaming.py:22,54-117`, `src/app/api/routes/market.py:43-55`, `src/app/api/routes/stream.py:14-53`, `src/frontend/services/marketStream.ts:33-43,127-143`, `src/frontend/components/portfolio/useLivePortfolioPrices.ts:35-75`.
- **How to Reproduce:**
  1. Call `GET /api/market/history?symbol=RELIANCE&start_date=2026-12-01&end_date=2026-12-10&force_refresh=true` -> `./data/cache/RELIANCE.parquet` is overwritten with <=10 rows, breaking subsequent `/api/explore/forecast/RELIANCE` and `/api/backtest/run`.
  2. Hold `TCS` + `SUNPHARMA` + `LT` in a portfolio during NSE hours -> inspect `/api/stream/ticks` network events: `SUNPHARMA` and `LT` never appear.
  3. Navigate `/#/home` -> `/#/explore` during NSE hours -> observe `EventSource` closes and Header badge drops `NSE Live`.

---

## P1-6: Verified User Reviews & Fact-Checking (Hardcoded Fake Ground Truth, Silent Fallback & Postgres 500s)

- **Severity:** `P1` (Integrity breach on "audited mathematical verification" + unhandled 500s + LLM abuse)
- **Entry Path:** `StockProfileModal` / `BasketReviews` -> `WriteReviewModal.tsx:29-78` -> `POST /api/reviews/submit`, `POST /api/reviews/verify-preview`, `GET /api/reviews/{target_type}/{target_id}` -> `src/app/api/routes/reviews.py` -> `ReviewService` -> `ReviewVerificationAgent`.
- **Observed Failure Modes:**
  1. **Hardcoded fake ground-truth returns & silent fallback:** `ReviewVerificationAgent` (`ml/reviews/agent.py:42-85,138`) never uses its injected `grow_service` or `backtest_service`; `BASKET` reviews compare against static lookup numbers (`0.8%–26.0%`), `STRATEGY` always compares against `14.5%`, and `PLATFORM` against `13.2%`. Worse, if `PORTFOLIO` lookup fails (`agent.py:60-66`), `except Exception: pass` **falls through to line 138 and returns fake `13.2%`** instead of `None`.
  2. **Broken Tier 1/2/3 moderation logic:** `tier1_filters.py:52-55` bans `"scam"` (rejecting *"Not a scam, great app"*); `tier2_factchecker.py:35-46` extracts the *first* percentage in text (*"Put 50% of my savings, earned 12%"* -> flags `50%` as fraud); `tier3_llm.py:75-76` checks `startswith("REJECTED")` (markdown `**REJECTED**: ...` passes as approved).
  3. **Schema/DB crashes, silent data loss & privacy leak:** `ReviewSubmissionRequest.target_id` allows 100 chars vs `ReviewRecord.target_id` `String(64)` (500 on Postgres); `title` is accepted by FE/schema and silently dropped; `WriteReviewModal.tsx` permits 1–4 char comments (422) and leaks a `1400ms` `setTimeout` without resetting fields; `GET /api/reviews/portfolio/{id}` is public (leaks `actual_return_pct` of private portfolios) and silently coerces invalid `target_type` to `BASKET`; `submit` and `verify-preview` have no rate limit while invoking Gemini.
- **Files Involved:** `src/app/ml/reviews/agent.py:42-139`, `src/app/ml/reviews/{tier1_filters,tier2_factchecker,tier3_llm}.py`, `src/app/api/routes/reviews.py:26-56`, `src/app/schemas/reviews.py:23-51`, `src/app/db/models.py:171-193`, `src/frontend/components/modals/WriteReviewModal.tsx:29-78`.
- **How to Reproduce:**
  1. Submit a review on `target_type="strategy"` claiming `14.5%` for any strategy -> passes "verified ground truth" against hardcoded `14.5%`.
  2. Submit `review_text: "I invested 50% of my savings and made 12%"` on a stock with 12% return -> rejected for claiming `50%`.
  3. On PostgreSQL, submit `POST /api/reviews/submit` with a 70-char `target_id` -> HTTP `500` (`StringDataRightTruncation`).

---

## P1-7: Auth Lifecycle, Session Expiry & Database Migration / Persistence Drift

- **Severity:** `P1` (Security + auth reliability + broken local DB migration state)
- **Entry Path:** `/#/login`, `/#/signup`, `/#/onboarding` -> `POST /api/auth/{register,login,refresh}`, `GET /api/auth/me`, `PUT /api/auth/me/persona`, plus app startup `upgrade_to_head()`.
- **Observed Failure Modes:**
  1. **No server-side logout/revocation & state leakage on sign-in:** There is no `/api/auth/logout` endpoint; signing out clears only `localStorage`, leaving refresh tokens valid 7 days and access tokens valid 60 minutes. `useAppStore.signIn()` (`src/frontend/store/useAppStore.ts:201-222`) does not clear prior visitor's `currentBasket`, `capital`, `horizon`, or `learnedConcepts`.
  2. **Auth error masking, race conditions & lockout DoS:** `POST /api/auth/register` (`routes/auth.py:154-167`) has a TOCTOU duplicate-email race returning HTTP `500` (`IntegrityError`); `POST /api/auth/refresh` (`routes/auth.py:202-224`) has no rate limit and converts DB errors into `401` (forcing client sign-out); `get_optional_user` (`auth/dependencies.py:115`) catches DB errors and downgrades signed-in users on `GET /api/auth/me` to `guest-demo`; `LOGIN_BY_ACCOUNT` allows unauthenticated 5-min per-email lockout DoS; session expiry during `/onboarding` leaves users stranded on `/onboarding` instead of `/` with `AuthNotice`.
  3. **DB migration drift & broken local SQLite:** `./data/quantniti.db` on disk lacks `alembic_version`, `users`, `alerts`, `push_subscriptions`, `refresh_tokens`, `owner_id`, `author_id`, `max_drawdown_pct` (and upgrading leaves its 73 portfolios / 6 reviews permanently orphaned with `owner_id=NULL`). `0001..0004` have 47 nullability mismatches vs `models.py`, omit SQLite FKs on `owner_id`/`author_id`, implement **zero `downgrade()`** functions, and non-prod startup (`app.py:68-71`) swallows migration failures.
- **Files Involved:** `src/app/api/routes/auth.py:148-255`, `src/app/auth/{dependencies,ratelimit}.py`, `src/app/api/app.py:62-72`, `src/app/db/migrations/helpers.py:27`, `src/app/db/migrations/versions/0001..0004*.py`, `src/frontend/store/useAppStore.ts:201-257`, `src/frontend/services/authSession.ts:70-98`, `src/frontend/components/onboarding/OnboardingHero.tsx:65`.
- **How to Reproduce:**
  1. Sign in, copy `refresh_token`, click Log Out in UI, then `POST /api/auth/refresh` with the copied token -> returns HTTP `200` with fresh access & refresh tokens.
  2. Run `uv run alembic downgrade -1` -> crashes with `AttributeError: module '0004_portfolio_max_drawdown_py' has no attribute 'downgrade'`.
  3. Send two concurrent `POST /api/auth/register` requests with the same email -> one returns HTTP `500`.

---

## P1-8: Quant Lab Backtesting, Shootout & Compounding (Look-Ahead Bias & Fabricated Metrics)

- **Severity:** `P1` (Quant/financial correctness & silent error masking)
- **Entry Path:** `/#/learn` (`LearnPage.tsx:30`, `StrategyShootout.tsx:24`) & `/#/explore` (`ProToolsBacktester.tsx:54`) -> `POST /api/backtest/run`, `GET /api/backtest/{compare,shootout}`; `/#/portfolio` -> `POST /api/portfolio/compounding`.
- **Observed Failure Modes:**
  1. **Look-ahead bias & engine math bugs:** `RegimeService._ensure_fitted()` (`ml/regime/service.py:51-55`) fits `StandardScaler` + `GaussianMixture` on the entire dataset including future dates, leaking future regime distributions into `BacktestService.run_backtest()`. `BOLLINGER_BANDS` (`ml/backtest/engine.py:98-113`) uses `min_periods=1` + `.fillna(0)`, forcing a LONG entry on bar 1 unconditionally; `profit_factor` (`ml/backtest/metrics.py:79`) returns raw INR `gross_profit` when `gross_loss == 0`; `extract_trades()` drops trades entered on the last bar and charges unincurred sell friction on open trades; negative `momentum_lookback` creates future lookahead (`pct_change(-N)`).
  2. **Shootout masks failures as winning 0% strategies:** `run_strategy_shootout()` (`ml/backtest/service.py:315-350`) catches all exceptions and returns `"error": str(e)` with zeroed metrics. `ShootoutStrategyItem` (`schemas/backtest.py:145-158`) lacks an `error` field, so FastAPI strips it and serves HTTP `200` fake `0.0` metrics—and marks failed strategies `best_in_class: true` when all runs fail.
  3. **Compounding Step-Up SIP alpha distortion & 500s:** `generate_compounding_projection()` (`ml/portfolio/compounding_engine.py:323-353`) compares `value_step_up` (escalating monthly contributions) against a **flat-SIP** Bank FD, counting the user's extra contributed principal as `alpha_vs_bank_fd`. `CompoundingRequest` (`schemas/compounding.py:8-9`) allows unbounded floats (`1e308`/`Infinity` -> HTTP 500); ISO UTC date strings (`"2025-01-01T00:00:00Z"`) crash date-filtered routes with `TypeError` (500).
- **Files Involved:** `src/app/ml/backtest/{engine,metrics,service}.py`, `src/app/schemas/backtest.py:145-169`, `src/app/ml/regime/service.py:51-55`, `src/app/ml/portfolio/compounding_engine.py:52-58,323-353`, `src/app/schemas/compounding.py:7-15`, `src/frontend/components/explore/ProToolsBacktester.tsx:49-68`.
- **How to Reproduce:**
  1. Call `GET /api/backtest/shootout?symbol=INVALID_TICKER_XYZ` -> returns HTTP `200` with 4 strategies showing `0.0` metrics and `best_in_class: true` (error stripped).
  2. Call `POST /api/portfolio/compounding` with `{"initial_lump_sum":0,"monthly_sip":10000,"tenure_years":10,"expected_return_pct":7.0,"step_up_pct":15.0}` (same 7% return as Bank FD) -> reports huge positive `alpha_vs_bank_fd` solely from extra step-up principal.
  3. Call `POST /api/backtest/run` with `start_date: "2025-01-01T00:00:00Z"` -> HTTP `500` (`TypeError: Cannot compare tz-naive and tz-aware`).

---

## P2-9: Frontend Modal Navigation Races, Negative P&L Sign Drop & Broken Guest Portfolio Flow

- **Severity:** `P2` (Broken UI navigation, misleading loss display, restricted-storage crash)
- **Entry Path:** `CompetitorBenchmarkModal.tsx:214-217`, `NotificationDrawer.tsx:191-194`, `WriteReviewModal.tsx:111-114`, `HoldingsTable.tsx:153-155`, `PortfolioPage.tsx:96-116`, `ThemeContext.tsx:17-33`.
- **Observed Failure Modes:**
  1. **Async `window.history.back()` undoes modal CTA navigation:** `useAppStore.closeModal()` (`store/useAppStore.ts:311-315`) calls `window.history.back()` when a modal history entry is present. Three modals (`CompetitorBenchmarkModal`, `NotificationDrawer`, `WriteReviewModal`) invoke `onClose()` right before `navigate(...)`, causing async `history.back()` to pop the user immediately off `/grow`, `/login`, or `/signup`.
  2. **Negative unrealized P&L drops the minus sign:** `HoldingsTable.tsx:153-155` renders `{isTotalUp ? "+" : ""}{formatRupees(Math.abs(holding.unrealized_pnl ?? 0))}`, displaying losses like `-₹1,150` as `₹1,150 (-4.2%)`. Live ticks in `useLivePortfolioPrices.ts:35-68` also leave `pnl_1d`, `pnl_1d_pct`, and `weight` stale.
  3. **Guest "New Goal" dead end & restricted-storage crash:** Guest `CreatePortfolioModal` (`PortfolioPage.tsx:96-116`) creates an empty `local_` cash portfolio, but `GrowPage.tsx:78-81` redirects guests to `/signup` on Track so `local_` portfolios can never hold stocks. `ThemeProvider` (`ThemeContext.tsx:17-33`) wraps `ErrorBoundary` (`App.tsx:8-9`) and accesses `localStorage` without `try/catch`, crashing the entire SPA in strict private/sandboxed storage modes. Stacked `ModalSheet`s share global `Escape` listeners (closing both sheets at once).
- **Files Involved:** `src/frontend/store/useAppStore.ts:301-315`, `src/frontend/components/modals/{CompetitorBenchmarkModal,NotificationDrawer,WriteReviewModal}.tsx`, `src/frontend/components/portfolio/{HoldingsTable,useLivePortfolioPrices}.tsx`, `src/frontend/pages/{PortfolioPage,GrowPage}.tsx`, `src/frontend/context/ThemeContext.tsx:17-33`, `src/frontend/App.tsx:8-10`, `src/frontend/components/ui/ModalSheet.tsx:34-42`.
- **How to Reproduce:**
  1. Open Header -> Competitor Benchmark modal -> click *"Discover Your Zero-Commission AI Basket"* -> observe URL briefly visits `/#/grow` then pops back to previous route.
  2. Open `/#/portfolio` with a losing holding -> inspect rupee P&L cell: missing leading `-` sign.
  3. Open app in a browser/iframe with `localStorage` blocked -> uncaught `SecurityError` white-screens the app outside `ErrorBoundary`.

---

## P2-10: Deployment, Fresh-Clone Boot & Android APK / PWA Packaging Failures

- **Severity:** `P2` (Broken fresh-clone startup, production hardening gaps, broken APK offline/CI build)
- **Entry Path:** Fresh clone `GET /`, `Dockerfile`, `Caddyfile`, `scripts/serve_production.py`, `start_all.py`, `src/app/static/manifest.json`, `scripts/build_apk.py`, `.github/workflows/build-apk.yml`, `android/.../MainActivity.java`.
- **Observed Failure Modes:**
  1. **Fresh-clone `GET /` crashes with 500 & 500s drop CORS headers:** `src/app/api/app.py:178-186` mounts `serve_app()` whenever `static_dir.exists()` without checking `vite_index.exists()` (unlike `serve_spa_fallback` at line 249), causing `RuntimeError` 500 on `/` when `dist/` is unbuilt. Because `ServerErrorMiddleware` wraps outside `CORSMiddleware` (`app.py:91-113`), any 500 response omits `Access-Control-Allow-Origin`.
  2. **Production & proxy misconfigurations:** `Dockerfile` omits `ENV ENVIRONMENT=production` (boots in `development` mode with local SQLite and ephemeral `.jwt_secret`) and installs unpinned deps via `pip install .` instead of `uv.lock`; `scripts/serve_production.py:65` sets `forwarded_allow_ips="*"` (enabling `X-Forwarded-For` rate-limit spoofing if port 8000 is reachable directly) and relies on CWD-relative `./data` paths; `Caddyfile:14-16` answers plain HTTP `:80` with `200 "QuantNiti Server Live"` instead of redirecting to HTTPS; `start_all.py:121-129` overwrites real process env vars with `.env`.
  3. **Android APK offline blank screen & CI `VITE_API_URL` clobber + broken PWA manifest/SW fallback:** `MainActivity.java:118` loads `file:///android_asset/dist/index.html` while `vite.config.ts:84` emits `/static/dist/assets/*` URLs (404 under `file://` -> blank white screen); `.github/workflows/build-apk.yml:32-53` builds with `VITE_API_URL=...` then invokes `scripts/build_apk.py` *without* `VITE_API_URL`, overwriting `dist/` with relative `/api/...`; `manifest.json:45-74` shortcuts point to `/#grow`, `/#explore`, `/#quantlab`, `/#portfolio` (missing `#/` and dead `/quantlab`); tracked `src/app/static/sw.js` precaches 7 deleted asset hashes.
- **Files Involved:** `src/app/api/app.py:91-113,178-186`, `Dockerfile:46-57`, `Caddyfile:14-16`, `scripts/serve_production.py:15-65`, `start_all.py:121-129,145-157`, `src/app/static/{manifest.json,sw.js,offline.html}`, `scripts/build_apk.py:35-67`, `.github/workflows/build-apk.yml:32-53`, `android/app/src/main/java/com/quantniti/app/MainActivity.java:62-152`.
- **How to Reproduce:**
  1. Remove `src/app/static/dist`, start `uvicorn app.api.app:app --app-dir src`, and `GET /` -> HTTP `500` (`File ... does not exist`).
  2. Run `cd /tmp && python /home/jayaditya/codebase/QuantNiti/scripts/serve_production.py` -> creates/reads `/tmp/data/quantniti.db` instead of repo `data/`.
  3. Launch the Android APK in Airplane Mode -> `MainActivity` loads `file:///android_asset/dist/index.html`, `/static/dist/assets/*.js` fails to load -> blank screen.
