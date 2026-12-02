"""Configuration settings for QuantNiti."""

from pathlib import Path
from typing import Optional
import os
from pydantic import BaseModel, Field, model_validator


class Settings(BaseModel):
    app_name: str = "QuantNiti Market Data & Portfolio Intelligence"
    environment: str = os.getenv("ENVIRONMENT", "development")
    api_v1_prefix: str = "/api"
    data_dir: Path = Path("./data")
    cache_dir: Path = Path("./data/cache")
    cache_ttl_seconds: int = 3600 * 12  # 12 hours cache TTL
    default_history_period_years: int = 5
    # Indian Macroeconomic Baseline Grounding (NIFTY 50 ~25,800, VIX ~16.5-17.3, RBI Repo 5.50%)
    default_nifty50_baseline: float = 25800.0
    default_vix_baseline: float = 16.80
    rbi_repo_rate: float = 0.055  # 5.50% RBI Repo Rate

    # Database Configuration (Neon PostgreSQL with SQLite fallback)
    database_url: Optional[str] = os.getenv("DATABASE_URL", None)
    sqlite_url: str = os.getenv("SQLITE_URL", "sqlite+aiosqlite:///./quantniti.db")

    # JWT Authentication Configuration
    # With no SECRET_KEY/JWT_SECRET set, a random secret is generated once into this file
    # (shared by every worker, kept across restarts). There is no public fallback secret.
    jwt_secret: str = os.getenv("SECRET_KEY") or os.getenv("JWT_SECRET") or ""
    jwt_secret_file: Path = Path(os.getenv("JWT_SECRET_FILE", "./data/.jwt_secret"))
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    jwt_access_expire_minutes: int = int(os.getenv("JWT_ACCESS_EXPIRE_MINUTES", "60"))
    jwt_refresh_expire_days: int = int(os.getenv("JWT_REFRESH_EXPIRE_DAYS", "7"))

    @staticmethod
    def _load_or_create_jwt_secret(path: Path) -> str:
        import secrets

        if not path.exists():
            # Write a complete file aside, then hard-link it into place: atomic, and a
            # concurrent worker that links first wins while this one reads its secret.
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_name(f"{path.name}.{os.getpid()}.tmp")
            fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(secrets.token_urlsafe(48))
            try:
                os.link(tmp, path)
            except FileExistsError:
                pass
            finally:
                os.unlink(tmp)
        secret = path.read_text(encoding="utf-8").strip()
        if not secret:
            raise RuntimeError(f"JWT secret file {path} is empty. Delete it or set SECRET_KEY.")
        return secret

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        if self.environment == "production" and self.jwt_secret == "quantniti-super-secure-jwt-key-2026-dev":
            raise RuntimeError("FATAL: Insecure default JWT secret detected in production environment. Set SECRET_KEY.")
        if not self.jwt_secret:
            self.jwt_secret = self._load_or_create_jwt_secret(self.jwt_secret_file)
        return self


settings = Settings()

