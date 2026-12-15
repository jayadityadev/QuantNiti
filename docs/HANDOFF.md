# QuantNiti — Rescue Handoff

**Updated:** 2026-12-15T08:48:30Z  
**Active Branch:** `rescue/P0-2-fix`  
**Baseline Tag:** `pre-rescue-baseline` (`c08c9a2`)

## Completed Phases & Slices

| Phase / Slice | Branch | Commit(s) | Status |
|---|---|---|---|
| Phase 1: Quarantine & Baseline Lock | `rescue/phase-1-audit` | `287a92a` | DONE |
| Phase 2: System Cartography | `rescue/phase-1-audit` | `7aa9dfd` | DONE |
| Phase 3: Forensic Test Triage | `rescue/phase-3-test-triage` | `85ffb53` | DONE |
| P0-1 Phase 4: Characterization Tests | `rescue/P0-1-tests` | `76154d8` | DONE |
| P0-1 Phase 5: Strangler-Fig Repair | `rescue/P0-1-fix` | `8e3b183`, `8155488` | DONE |
| P0-2 Phase 4: Characterization Tests | `rescue/P0-2-tests` | `b94fbd6` | DONE |
| P0-2 Phase 5: Strangler-Fig Repair | `rescue/P0-2-fix` | pending commit | DONE |

## Verified Test Counts (Latest Run on `rescue/P0-2-fix`)

- **`uv run pytest -q`**: `493 passed` (exit code `0`)
- **`npm run typecheck`**: `tsc --noEmit && tsc --noEmit -p tsconfig.test.json` (exit code `0`)
- **`npx vitest run`**: `53 passed (53)` files, `338 passed (338)` tests (exit code `0`)
- **`.ci/test-baseline.json`**: `pytest_collected=493`, `pytest_passed=493`, `vitest_passed=338`

## Browser UI Verification (P0-2)

- Verified `http://localhost:5173/static/dist/#/home` via `browser` subagent on desktop (`1280x800`) and mobile (`390x844`):
  - Zero uncaught console or page errors.
  - Zero horizontal overflow on both viewports.
  - `NitiBotModal` opens from desktop sidebar ("Ask NitiBot") and mobile FAB ("Ask NitiBot AI"), displaying the welcome message, horizontally contained suggestion chips, and accessible input form (`maxLength={4000}`).

## Key Changes in P0-2

- **`src/app/api/routes/chat.py` & `src/app/auth/ratelimit.py`**: Enforced `CurrentUserDep` authentication (`401` for anonymous callers) and per-user sliding-window rate limit (`CHAT_BY_USER`: 20 req / 60s -> `429` with `Retry-After`); re-raised `HTTPException` cleanly and replaced raw `str(exc)` HTTP 500 detail with a generic safe message while logging redacted details server-side.
- **`src/app/schemas/assistant.py`**: Added `@field_validator` caps on `ChatMessageRequest` (`message <= 25_000`, `session_id <= 128`, `context <= 65_536` UTF-8 bytes) without altering the OpenAPI snapshot.
- **`src/app/ml/assistant/memory.py`**: Bounded `ConversationMemoryManager` with `OrderedDict` LRU eviction (`max_sessions=1000` default) alongside TTL expiry.
- **`src/app/ml/assistant/service.py`**: Added collision-proof user-scoped `storage_key` (`u:<len>:<user_id>:<session_id>`) with reserved `u:` namespace guard for anonymous callers, injected `request.message` into RAG context for literacy card matching, and deferred memory writes until after `client_adapter.generate()` succeeds (no orphaned user turns on LLM error).
- **`src/app/ml/assistant/context_builder.py`**: Added `_safe_float`/`_safe_int`/`_safe_dict` guards against malformed context values, fixed double-negative drawdown formatting (`-{abs(max_dd):.1f}% (-₹{abs(max_dd_inr):,.2f})`), replaced `"LightGBM Quantile Cones"` with `"Itô-CAPM Conformal Quantile Cones"`, and added the `Virtual Paper Portfolio` RAG pillar.
- **`src/frontend/components/modals/NitiBotModal.tsx`**: Updated `sendChatMessage` to send structured `regime`, `basket`, and `portfolio` context objects and added `maxLength={4000}` on the chat input.
- **`tests/integration/test_chat_api.py`**: Restored quarantined `test_chat_endpoint_success` and `test_chat_endpoint_graceful_degradation_503` with `auth_headers`, added `test_chat_endpoint_rejects_anonymous_401`, and removed `tests/legacy_quarantine/integration/test_chat_api.py`.

## Next Slice

- **P0-3:** Grow Wizard Custom Horizon Basket Generation (`rescue/P0-3-tests` -> `rescue/P0-3-fix` from `rescue/P0-2-fix`), followed by **Phase 6** documentation/finalization.
