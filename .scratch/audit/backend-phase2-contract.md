# Backend phase 2 contract (branch refactor/backend-2)

For the frontend/mobile work that follows. Everything is under `/api`. Nothing is mounted under `/api/v1`, and `/api/stocks/explore` is gone (use `/api/explore/stocks`).

## Auth
- `POST /auth/register` -> 201 `{access_token, refresh_token, token_type, user}`. A duplicate email returns a generic 400 `"An account could not be created with these details."`. Limited to 5 per client address per 10 minutes (429).
- `POST /auth/login` (JSON `{email, password}`) -> 200 with the same body as register. Limited to 10 per address per minute and 8 per account (email) per 5 minutes, counting every attempt, successful or not; over the limit it answers 429 `"Too many attempts. Please wait a moment and try again."` with `Retry-After`. Wrong email and wrong password both answer 401 `"Invalid email or password."`. A deactivated account answers 403.
- `POST /auth/refresh` `{refresh_token}` -> `{access_token, refresh_token, token_type}`. Refresh tokens are single use: replaying one returns 401. The client must store the newly returned refresh token every time. Each device holds its own chain. Refresh tokens issued before this deploy are refused (401).
- Access tokens last 60 minutes, refresh tokens 7 days.
- `GET /auth/me` -> `{id, email, full_name, is_active, is_guest, risk_persona, created_at}`. The workspace fields are gone. This route never answers 401: with no token, or with an invalid or expired one, it returns the guest profile (`is_guest: true`, `id: "guest-demo"`). Check `is_guest`, not the status code, to learn whether a token still works.
- `PUT /auth/me/persona` body `{"persona": "<name>"}` -> the updated user (same shape as `/auth/me`). Names are the frontend's four: `Conservative`, `Balanced`, `Aggressive`, `ESG-Conscious`. Anything else is 422. `risk_persona` is null until set. Needs a token.

## Which routes need a token
Needs `Authorization: Bearer <access_token>`; without a valid one the answer is 401 with `WWW-Authenticate: Bearer`:
- Portfolios: `GET /portfolios`, `POST /portfolios/activate`, `GET|DELETE /portfolios/{id}`, `GET /portfolio/{id}/rebalance`, `POST /portfolio/{id}/rebalance/apply`, `GET /portfolio/{id}/order-sheet`.
- Alerts: `GET|DELETE /alerts`, `POST /alerts/evaluate`, `PATCH /alerts/{id}/read`, `POST /alerts/mark-all-read`, `POST /notifications/subscribe`, `POST /notifications/test-push`.
- Reviews: `POST /reviews/submit`, `POST /reviews/verify-preview`.
- `PUT /auth/me/persona`.

Mixed: `POST /portfolio/compounding` is a public calculator; naming a `portfolio_id` in the body needs a token (401 without one, 404 if the portfolio is not the caller's).

Admin key only (see Admin): `POST /market/sync`, `POST /regime/train`.

Public (no token needed; a token is ignored): `/health`, `/health/db`, `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/me` (guest fallback), `/market/universe`, `/market/quote/{symbol}`, `/market/history`, `/market/returns`, `/regime/current`, `/regime/history`, `/explore/stocks`, `/explore/profile/{symbol}`, `/explore/forecast/{symbol}`, `/explore/esg/{ticker}`, `/literacy/all`, `/literacy/{key}`, `GET /backtest/compare`, `POST /backtest/run`, `GET /backtest/shootout`, `POST /grow/recommend`, `POST /chat`, `GET /chat/status`, `GET /notifications/vapid-public-key`, `GET /reviews/{target_type}/{target_id}`, `GET /stream/ticks`.

## Per-user data
Portfolios, alerts and push subscriptions belong to the signed-in user, and so do the reviews they write. Another user's portfolio or alert id answers 404 (not 403), the same as an id that does not exist. Guests get no server portfolios: keep a guest's portfolio on the device.
- The `user_id` field is gone from the push-subscription body (a sent value is ignored).
- Review listings `GET /reviews/{target_type}/{target_id}` (`stock`, `basket`, `portfolio`, `strategy`, `platform`; an unknown type is read as `basket`) are public. A review with `target_type: "portfolio"` can only be submitted or previewed by that portfolio's owner; anyone else gets 404.
- There are no seeded or demo reviews or alerts: new accounts start empty, and reviews stored before accounts existed are not listed.

## Removed
Workspace routes (`/workspace/*`, `/workspaces`), the `/api/v1` mirror, the explore alias, synthetic ticks, seeded reviews/alerts.

## Admin
`POST /market/sync` and `POST /regime/train` need header `X-Admin-Key: $ADMIN_API_KEY`. With no key configured they answer 403 to everyone. A normal user token is not enough (403).

## Market data and the tick stream
- Outside ENVIRONMENT=test there are no simulated prices. If Yahoo fails, history serves the last real cache marked `provenance: "stale_cache"`; with no real data at all `GET /market/history` answers 404. A route that needs a quote when there is neither a live nor a cached one answers 503 `"Live market data is unavailable right now and no recent copy is stored. Please try again shortly."` (`GET /market/quote/{symbol}` most directly).
- `GET /stream/ticks` (SSE, public): query `symbols` (comma-separated, max 20, else 400), `interval` (5-300 s, default 15), `max_ticks` (>= 1). During NSE hours (Mon-Fri 09:15-15:30 IST, holidays not modelled) it sends `event: tick` only when a symbol's real price or volume changed, and skips quotes it could only serve from the stale cache. `event: ping` goes out every 15 s at all times, also while quotes are being fetched. Outside market hours it sends only pings. Ticks carry `is_synthetic: false` and a `provenance`. Do not expect ticks at night or on weekends.

## Portfolios
`max_drawdown_pct` (a negative fraction, e.g. -0.15) is persisted and returned by every portfolio response (list, get, create, rebalance). It is the worst fall seen so far, from the daily value history, and never shrinks back, so drawdown alerts can fire.

## Database and deploy
One sync SQLAlchemy engine (Neon PostgreSQL via psycopg; SQLite file `./data/quantniti.db` locally). Alembic migrations 0001-0004, additive only, applied at app startup. Production needs `ENVIRONMENT=production`, `SECRET_KEY`, `DATABASE_URL`; optional `GEMINI_API_KEY`, `ADMIN_API_KEY`. The server runs one worker. Health probe: `GET /api/health`.

## Frontend impact
- On 401, refresh once and persist the rotated refresh token. If the refresh answers 401, sign the user out.
- `/auth/me` answers 200 even for a dead token: use `is_guest`.
- Handle 429 on login/register (honour `Retry-After`).
- Handle 503 on quotes, and a stream with no ticks out of hours.
- Save persona with `PUT /auth/me/persona` and read it from `/auth/me`, not from the workspace.
- At deploy, every stored refresh token stops working. A signed-in user keeps working until the access token expires (at most 60 minutes, or at once if `SECRET_KEY` changes), then has to sign in again.
