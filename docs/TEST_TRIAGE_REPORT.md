# Phase 3 — Forensic Test-Suite Triage Report

**Date:** 2026-12-15  
**Branch:** `rescue/phase-3-test-triage`

## Baseline (before triage)

| Suite | Collected | Passed |
|-------|-----------|--------|
| pytest | 481 | 481 |
| vitest | 337 (51 files) | 337 |

## Post-triage (after Codex audit & per-test split)

| Suite | Collected | Passed |
|-------|-----------|--------|
| pytest | 471 | 471 |
| vitest | 336 (51 files) | 336 |

10 testwashed/P0-antagonistic pytest tests and 1 vitest test were moved to `tests/legacy_quarantine/` (none deleted). All legitimate security and contract tests remain active in `tests/`.

---

## Quarantined Tests (Split by Test)

Moved to `tests/legacy_quarantine/` (preserving subdirectory structure).  
`tests/legacy_quarantine` is excluded from both pytest (`norecursedirs`) and vitest (`exclude`).

| File | Quarantined Tests | Restored / Active Tests | DEFECT ref |
|------|-------------------|-------------------------|------------|
| `unit/test_review_service.py` | `test_service_submits_and_stores_verified_review` (injects `default_basket_return=12.8`) | `test_service_rejects_and_does_not_publish_exaggerated_review` | P1-6 |
| `unit/test_review_verification_agent.py` | 4 tests relying on `default_basket_return=12.5` or asserting hardcoded `13.1` / `1.4` | `test_agent_blocks_tier1_spam_immediately`, `test_agent_approves_qualitative_review`, `test_agent_blocks_stock_tipping_at_tier1` | P1-6 |
| `unit/test_basket_growth_calculator.py` | `test_build_trust_card_pillars` (accepts hardcoded 50–75% hit rate & ₹500 fee floor) | `test_calculate_basket_growth_projections_monotonicity`, `test_build_benchmark_comparisons` | P0-3 |
| `integration/test_chat_api.py` | `test_chat_endpoint_success`, `test_chat_endpoint_graceful_degradation_503` (call unauthenticated `POST /api/chat`) | `test_chat_status_endpoint`, `test_chat_status_endpoint_when_disabled` | P0-2 |
| `integration/test_stream_api.py` | `test_stream_ticks_endpoint_headers_and_event`, `test_stream_ticks_symbol_filter` (call unauthenticated `GET /api/stream/ticks`) | `test_stream_parameters_are_bounded`, `test_stream_is_built_at_startup_without_fetching_quotes` | P1-5 |
| `frontend/integration/FullAppIntegration.test.tsx` | Section 2 (`Home Tab Intelligence Seam`, coarse `global.fetch` mock) | Sections 1, 3, 4, 5, 6, 7, 8 (10 tests) | P1-5 / general |

## Deleted Files

None. All testwashed tests were quarantined rather than deleted to allow recovery when the underlying defects are fixed.

---

## Config Changes

- `pyproject.toml`: added `norecursedirs = ["tests/legacy_quarantine", ".scratch"]`  
  (`.scratch` was also added because `.scratch/archive/` contained two stray test files causing collection errors)
- `vite.config.ts`: added `"tests/legacy_quarantine/**"` to vitest `exclude` array

---

## What to do with quarantined tests when fixing defects

| Quarantine file | Companion defect fix | Action on remediation |
|---|---|---|
| `test_review_service.py` | P1-6: wire `ReviewVerificationAgent` to real `grow_service`/`backtest_service` | Replace fixture with real service injection; assert on real (non-static) `actual_return_pct` |
| `test_review_verification_agent.py` | P1-6: remove hardcoded static lookup table | Rewrite `assert actual_return_pct == 13.1` → assert within a realistic range derived from the actual data source |
| `test_basket_growth_calculator.py` | P0-3: replace hardcoded hit-rate/savings with real backtest derivation | Narrow the hit-rate range to ±2% of the computed value; verify savings is proportional to capital, not a floor |
| `test_chat_api.py` | P0-2: add auth requirement to `POST /api/chat` | Add `Authorization` header to test requests; add a separate test asserting `401` for anonymous callers |
| `test_stream_api.py` | P1-5: add auth to `GET /api/stream/ticks` | Add auth to all stream requests; add a separate test asserting `401` for anonymous callers |
| `FullAppIntegration.test.tsx` | General: replace coarse `global.fetch` mock | Replace `beforeEach` mock with per-section `mockApi(...)` calls, then restore explicit data-flow assertions |
