# QuantNiti

Educational quantitative portfolio intelligence and virtual portfolio simulator for Indian equities (NSE), built with FastAPI, SQLAlchemy/Alembic, scikit-learn/SciPy, and a React 18 + TypeScript + Vite frontend.

> QuantNiti is an educational platform, not an investment advisory service.

## Prerequisites

- **Python** `>=3.12` and [`uv`](https://docs.astral.sh/uv/) (see `pyproject.toml`)
- **Node.js** `20+` and `npm` (see `package.json`)

## Setup

```bash
uv sync --locked
npm ci
cp .env.example .env
```

## Running Locally

### All-in-One (Recommended)

Builds the Vite frontend bundle if missing or stale (`src/app/static/dist/index.html`) and starts FastAPI via Uvicorn on `0.0.0.0:${PORT:-8000}`:

```bash
uv run python start_all.py
```

### Split Development (HMR + API Reload)

Run the backend API and Vite dev server (`http://localhost:5173`, proxying `/api` to `http://127.0.0.1:8000` per `vite.config.ts`) in two terminals:

```bash
uv run uvicorn app.api.app:app --app-dir src --reload
npm run dev
```

### Production Server & Docker

Build the frontend bundle first (`src/app/static/dist/`) and set `ENVIRONMENT=production` when running the production runner directly (note that `.env.example` defaults to `ENVIRONMENT=development`):

```bash
npm run build
ENVIRONMENT=production SECRET_KEY=<your-secret> DATABASE_URL=<your-db-url> uv run python scripts/serve_production.py
```

Or with Docker Compose (`Dockerfile`, `docker-compose.yml`, `Caddyfile`) — ensure `ENVIRONMENT=production`, non-empty `SECRET_KEY`, and `DATABASE_URL` are set in `.env` (`.env.example` defaults `ENVIRONMENT=development` and leaves the secrets blank):

```bash
docker compose up -d --build
```

### Database Migrations

Alembic migrations (`alembic.ini`, `src/app/db/migrations/`) run automatically on API startup via `src/app/db/migrate.py`. To run them manually:

```bash
uv run alembic upgrade head
```

### Mobile / Android

- LAN dev server: `npm run mobile:serve` (`scripts/serve_mobile.py`)
- Android APK build: `npm run apk:build` (`scripts/build_apk.py`, `android/`)

## Testing & Verification

```bash
# Backend test suite (excludes tests/legacy_quarantine per pyproject.toml)
uv run pytest -q

# Frontend TypeScript check (src/frontend and tests/frontend)
npm run typecheck

# Frontend unit & integration tests (excludes tests/legacy_quarantine per vite.config.ts)
npx vitest run

# Documentation path integrity check
uv run python scripts/check_doc_paths.py
```

## Environment Variables

Defined in `src/app/core/config.py`, `.env.example`, `start_all.py`, and `scripts/serve_production.py`:

| Variable | Default | Description |
|---|---|---|
| `ENVIRONMENT` | `development` | Runtime mode: `development`, `test`, or `production`. |
| `SECRET_KEY` / `JWT_SECRET` | Auto-generated in non-prod | HS256 JWT signing key. Required in `production` (either `SECRET_KEY` or `JWT_SECRET`); in non-prod a persistent secret is generated once at `JWT_SECRET_FILE`. |
| `JWT_SECRET_FILE` | `./data/.jwt_secret` | File path for the auto-generated non-prod JWT secret. |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm. |
| `JWT_ACCESS_EXPIRE_MINUTES` | `60` | Access token TTL in minutes. |
| `JWT_REFRESH_EXPIRE_DAYS` | `7` | Refresh token TTL in days. |
| `DATABASE_URL` | `None` (SQLite `./data/quantniti.db`) | PostgreSQL (`postgresql://`) or SQLite connection URL. |
| `ADMIN_API_KEY` | `None` (disabled) | Required `X-Admin-Key` header for `POST /api/market/sync` and `POST /api/regime/train`. |
| `GEMINI_API_KEY` | `None` | Google Gemini API key for NitiBot (`POST /api/chat`) and Tier-3 review verification. |
| `QUANTNITI_DISABLE_DOTENV` | `0` | Set to `1` to ignore `.env` in `src/app/core/config.py` (note: `start_all.py` reads `.env` directly). |
| `HOST` | `0.0.0.0` (`scripts/serve_production.py`) | Server bind host. |
| `PORT` | `8000` | Server bind port. |
| `WEB_CONCURRENCY` / `WORKERS` | `1` | Uvicorn worker count in `scripts/serve_production.py`. |
| `LOG_LEVEL` | `info` | Uvicorn log level in `scripts/serve_production.py`. |

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Verified post-rescue system architecture
- [`docs/openapi.json`](docs/openapi.json) — Exported FastAPI OpenAPI 3.x specification
- [`docs/SYSTEM_MAP.md`](docs/SYSTEM_MAP.md) — Ground-truth runtime wiring audit
- [`docs/DEFECT_LEDGER.md`](docs/DEFECT_LEDGER.md) — Prioritized defect ledger (`P0`–`P2`)
- [`docs/TECH_DEBT.md`](docs/TECH_DEBT.md) — Deferred items and quarantined tests
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Rescue phase handoff and verified gate status
