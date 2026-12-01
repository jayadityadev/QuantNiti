# Hallmark Backend Sync Report

**Branch:** `feat/hallmark-restyle`
**Spec:** `.hallmark/BACKEND_HANDOFF.md`
**Status:** Reconciled (`18/18` endpoint groups `MATCH`; `0` `DRIFT`; `0` `MISSING`)

## 1. Contract Parity Summary
- **MATCH (unchanged):** 15 endpoint groups
- **DRIFT resolved -> MATCH:** 3 endpoint groups
  1. `GET`/`POST /api/backtest/compare` & `/api/backtest/shootout`: Added `StrategyComparisonRow`, `BacktestCompareResponse`, `ShootoutBestInClass`, `ShootoutStrategyItem`, and `ShootoutResponse` Pydantic v2 models in `src/app/core/models.py` and wired `response_model` in `src/app/api/routes/backtest.py`.
  2. `GET /api/v1/stocks/explore` & `/api/stocks/explore`: Added `response_model=List[ExploreStockSummary]` in `src/app/api/app.py`.
  3. `POST /api/auth/login` & `POST /api/auth/register`: Typed `AuthResponse.user` as `UserResponse` via `_build_user_response()` in `src/app/api/routes/auth.py`.
- **MISSING:** 0

See `.scratch/backend-sync/map.md` for the full route-by-route matrix.

## 2. Verification Results
- **Backend Test Suite (`.venv/bin/pytest -q --tb=short`):** `344 passed` in `109.08s` (includes new contract tests in `tests/integration/test_backtest_api.py` and updated assertions in `tests/unit/test_auth_and_db.py`). `ruff` and `mypy` are not installed in `.venv`.
- **Live OpenAPI & Endpoint Smoke Check (`http://127.0.0.1:8000`):**
  - OpenAPI schema verified (`BacktestCompareResponse`, `ShootoutResponse`, and `AuthResponse.user -> UserResponse` present).
  - All `GET`/`POST` contracts returned `200`/`201` (with `POST /api/chat` returning expected `503` because `google-genai` SDK is not installed), and `GET /api/v1/stream/ticks` returned `200 text/event-stream`.
- **E2E Browser Check (`http://localhost:5173/static/dist/` backed by `127.0.0.1:8000`):**
  - `0` unexpected `4xx`/`5xx` network responses across `#/landing`, `#/home`, `#/explore`, `#/learn`, `#/grow` (full 3-step basket generation), `#/portfolio`, `NitiBotModal`, `NotificationDrawer`, and `AuthModal`.
  - Pre-existing frontend note observed by browser verifier: 1 React console warning (`Maximum update depth exceeded` during `#/explore` / `StockProfileModal`), plus minor frontend formatting quirks (`+-0.3%` in `ProToolsBacktester`, `&lt; 6%` on Step 3 Conservative card).
- **Cross-Vendor Audit (`opencode -m`):**
  - `opencode/deepseek-v4.1-flash-free` stalled with no output and `freellmapi/auto` failed with `ECONNREFUSED` in this environment.
