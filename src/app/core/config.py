"""Configuration settings for QuantNiti."""

from pathlib import Path
from typing import Dict, Optional
import os
from dotenv import dotenv_values
from pydantic import BaseModel, model_validator

REPO_ROOT = Path(__file__).resolve().parents[3]

# The fallback JWT secret this repo once shipped. It is public, so tokens signed with it can be
# forged by anyone: refuse it as the configured secret in every environment.
PUBLISHED_JWT_SECRET = "quantniti-super-secure-jwt-key-2026-dev"


def load_env(path: Path = REPO_ROOT / ".env") -> Dict[str, str]:
    """Return the process environment layered over the values in the .env file.

    Real environment variables win over the file. Set QUANTNITI_DISABLE_DOTENV=1 to ignore
    the file (the test suite does).
    """
    values: Dict[str, str] = {}
    if os.getenv("QUANTNITI_DISABLE_DOTENV") != "1":
        file_values = dotenv_values(path, interpolate=False)
        values.update({key: value for key, value in file_values.items() if value is not None})
    values.update(os.environ)
    return values


_ENV_VARS = {
    "environment": "ENVIRONMENT",
    "database_url": "DATABASE_URL",
    "gemini_api_key": "GEMINI_API_KEY",
    "admin_api_key": "ADMIN_API_KEY",
    "jwt_secret_file": "JWT_SECRET_FILE",
    "jwt_algorithm": "JWT_ALGORITHM",
    "jwt_access_expire_minutes": "JWT_ACCESS_EXPIRE_MINUTES",
    "jwt_refresh_expire_days": "JWT_REFRESH_EXPIRE_DAYS",
}


class Settings(BaseModel):
    """The one place configuration is read. Field values come from the environment
    (see _ENV_VARS), then the repo .env file, then these defaults; keyword arguments win over all."""

    environment: str = "development"
    api_prefix: str = "/api"
    data_dir: Path = Path("./data")
    cache_dir: Path = Path("./data/cache")
    cache_ttl_seconds: int = 3600 * 12  # 12 hours cache TTL
    # Indian Macroeconomic Baseline Grounding (NIFTY 50 ~25,800, VIX ~16.5-17.3, RBI Repo 5.50%)
    default_nifty50_baseline: float = 25800.0
    default_vix_baseline: float = 16.80
    rbi_repo_rate: float = 0.055  # 5.50% RBI Repo Rate

    # Database Configuration (Neon PostgreSQL; empty DATABASE_URL means the SQLite file in data_dir)
    database_url: Optional[str] = None

    gemini_api_key: Optional[str] = None

    # Operator routes (/market/sync, /regime/train) need this key in the X-Admin-Key header.
    # Unset means those routes are switched off.
    admin_api_key: Optional[str] = None

    # JWT Authentication Configuration
    # With no SECRET_KEY/JWT_SECRET set, a random secret is generated once into this file
    # (shared by every worker, kept across restarts). There is no public fallback secret.
    jwt_secret: str = ""
    jwt_secret_file: Path = Path("./data/.jwt_secret")
    jwt_algorithm: str = "HS256"
    jwt_access_expire_minutes: int = 60
    jwt_refresh_expire_days: int = 7

    @model_validator(mode="before")
    @classmethod
    def _read_environment(cls, values: Dict[str, object]) -> Dict[str, object]:
        env = load_env()
        values = dict(values)
        for field, var in _ENV_VARS.items():
            if field not in values and var in env:
                values[field] = env[var]
        if "jwt_secret" not in values:
            values["jwt_secret"] = env.get("SECRET_KEY") or env.get("JWT_SECRET") or ""
        return values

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
    def ensure_jwt_secret(self) -> "Settings":
        if self.jwt_secret == PUBLISHED_JWT_SECRET:
            raise RuntimeError(
                "SECRET_KEY/JWT_SECRET is set to the default secret published in this repository. "
                "Set a private value, or unset it to have one generated."
            )
        if not self.jwt_secret and self.environment == "production":
            raise RuntimeError(
                "SECRET_KEY is required when ENVIRONMENT=production: a secret generated into a file "
                "would differ per container and be lost on redeploy, logging every user out."
            )
        if not self.jwt_secret:
            self.jwt_secret = self._load_or_create_jwt_secret(self.jwt_secret_file)
        return self


settings = Settings()

