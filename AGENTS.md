## Agent skills

### Issue tracker

Issues and specs live as markdown files in `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles mapped to standard labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repository layout (`CONTEXT.md` and `docs/adr/`). See `docs/agents/domain.md`.

## poteto-mode (pstack)

This repository is configured with `pstack` (`poteto-mode`). All agent sessions follow poteto-mode playbooks, progressive verification, and minimal-diff discipline.

Skills are installed under `.agents/skills/`.

Runtimes & Model Mappings:
- **Google Antigravity (Google AI Pro):** Uses `~/.gemini/config/pstack-models.md` (`pro` for bug-fix/architecture/judgment, `flash` for features/workers, `flash_lite` for mechanical tasks).
- **OpenCode (Free Models / Zen):** Uses `.opencode/pstack-models.md` configured in `.opencode/opencode.json` (`inherit` parent model across free models like DeepSeek Flash / Beam / MiMo).
- **CommandCode (Go Subscription):** Uses `.commandcode/pstack-models.md` tuned for the Go plan catalog (`DeepSeek V4 Pro` & `Qwen 4 Max` for reasoning/architecture, `DeepSeek V4.1 Flash Fast` & `Qwen 3.8 Flash` for high-throughput features, `Flint` for free fallback).
- **Verification:** Always verify changes using the project verification skill `.agents/skills/verify/` (`.\.venv\Scripts\python.exe .agents/skills/verify/scripts/verify_driver.py`).


## Frontend conventions

React 18 + TypeScript + Vite under `src/frontend`; tests under `tests/frontend` (Vitest, jsdom). Check with `npm run typecheck` (covers src and tests) and `npx vitest run`.

**Where things live**
- `pages/`: one component per route (Home, Explore, Grow, Learn, Portfolio, Architecture, Landing, Login, Signup, Onboarding). `components/layout/AppShell.tsx` and `AppLayout.tsx` route to them, and each non-landing page is `React.lazy` with an `AsyncState` loading fallback, so the first download is the landing page only.
- `components/<feature>/`: the parts a page is built from (`home`, `explore`, `grow`, `portfolio`, `learn`, `landing`, `onboarding`, `architecture`, `modals`, `layout`). A file that grows past about 300 lines or mixes data loading with several views is split into child components and hooks.
- `components/ui/`: primitives that at least three call sites share (`GlassCard`, `IconTile`, buttons, `ModalSheet`, `AsyncState`, ...), exported from `components/ui/index.ts`. Add one only when the same markup already repeats.
- `hooks/`: `useApi` (read on mount), `useAction` (user-triggered write), `useMarketClock`. `services/`: the market stream, auth session refresh, PWA helpers. `utils/`: pure helpers (formatters, market clock, friction).
- `api/`: the only layer that talks to the backend. `store/`: client state that is really shared across screens. `tests/frontend/support/`: `mockApi` and shared fixtures.

**Fetching data.** Components never call `fetch`. Each backend call is a function in `api/endpoints.ts` (typed in `api/types.ts`, or `api/portfolioTypes.ts` for portfolio shapes). A screen reads with `useApi(endpoint, deps)` and renders the result through `<AsyncState loading error onRetry isEmpty>`, which owns the loading, offline, error and empty states. Writes go through `useAction`. A failed widget is announced politely; pass `urgent` to `AsyncState` only for the result of something the user just did.

**Honest states.** Never invent data. When the backend does not supply a figure, show `NOT_AVAILABLE` ("Not available" from `utils/formatters`) or an error or offline state, never a placeholder number. The Demo Portfolio (`components/portfolio/demoPortfolioData.ts`, shown by `DemoPortfolio`) is the only fixture in the app and is always labelled as a demo. Tests mock `fetch` at the network boundary with `tests/frontend/support/mockApi`.

**Live labels.** Anything that says "live", "snapshot", "closed" or "stale" comes from `utils/marketClock.ts` (read through `useMarketClock`), which combines the NSE session in IST with the last real tick recorded by `services/marketStream`. Simulated ticks (`is_synthetic`) never count as live.

**Formatting.** Use `utils/formatters`: `formatRupees` (Indian grouping), `formatIndianNumber`, `formatCompactRupees`, `formatPercent`, `formatSignedPercent`, `formatDateTime`, `NOT_AVAILABLE`. Do not call `toLocaleString` or `toFixed` for display in components.

**Accounts and per-user data.** A signed-in user's portfolios, alert read-state and risk persona live on the server (`/portfolios`, `/alerts`, `PUT /auth/me/persona`, read back from `/auth/me`) and follow them across devices; a guest's stay on the device and a guest never calls an authenticated endpoint. The signed-in list is the server's list exactly (`useAccountPortfolios` in `AppLayout`, and the Portfolio page); it is held in memory and never written to `quantniti_portfolios`, which belongs to the guest's device-local goals (ids `local_...`; the server cannot create a cash-only goal, so they are not uploaded and show only while signed out). `api/client.ts` attaches the token and, on a 401, refreshes once (one shared in-flight refresh, since refresh tokens are single use), retries once, and otherwise signs out with a notice; never loop. `signIn` and `logout` in the store reset everything user-bound. The Demo Portfolio is never sent to the server.

**Wording.** The product is educational, not advice (CONTEXT.md "Avoid: Buy signal, Sell signal, Hot tip, Buy list"). Words for model signals live in `utils/signalWording.ts` ("High/Moderate/Low regime fit", "Best-scoring strategy in this comparison"); never write "Strong Buy", "Hold" badges or "Recommended trading stance". `tests/frontend/unit/utils/signalWording.test.ts` scans the source for them.

**Store.** `store/useAppStore.ts` is typed (no `any`; sheets are `ModalName` with `ModalPayloads`). Persistence is explicit, through `store/storage.ts`, on the keys `quantniti_onboarded`, `quantniti_risk_persona`, `quantniti_portfolios`, `quantniti_active_portfolio_id`, `quantniti_learned_concepts` and `quantniti_auth_session` (theme and the onboarding draft keep their own modules). Existing keys stay readable. Opening a sheet pushes one history entry and closing it pops that entry.

**Motion on the landing story.** Durations, easings, springs and the number-roll timing come from `components/architecture/storyMotion.ts`; do not hard-code new ones in story components. Respect `prefers-reduced-motion` (`useReducedMotion`) everywhere.

**Service worker and icons.** The worker source is `src/frontend/serviceWorker.template.js`; the build writes the filled-in `sw.js` into the build output only and never rewrites `src/app/static/sw.js`. The backend's `/sw.js` route serves that built copy, falling back to the tracked `src/app/static/sw.js` only when no build exists. Manifest, icons and the offline page live once, in `src/app/static`, and the dev server serves them from there.
