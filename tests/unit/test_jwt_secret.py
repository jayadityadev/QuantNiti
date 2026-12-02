"""JWT signing secret resolution: never fall back to a secret published in the repo."""

import jwt
import pytest

from app.core.config import Settings

PUBLIC_DEFAULT = "quantniti-super-secure-jwt-key-2026-dev"


def test_unset_secret_generates_private_file_secret(tmp_path):
    secret_file = tmp_path / "data" / ".jwt_secret"
    first = Settings(jwt_secret="", jwt_secret_file=secret_file)

    assert first.jwt_secret and first.jwt_secret != PUBLIC_DEFAULT
    assert len(first.jwt_secret) >= 32
    assert secret_file.read_text().strip() == first.jwt_secret
    assert secret_file.stat().st_mode & 0o077 == 0  # owner-only
    assert list(secret_file.parent.iterdir()) == [secret_file]  # temp file cleaned up

    # A second process (another worker, or a restart) reuses the same secret
    second = Settings(jwt_secret="", jwt_secret_file=secret_file)
    assert second.jwt_secret == first.jwt_secret


def test_token_signed_with_public_default_is_rejected(tmp_path):
    s = Settings(jwt_secret="", jwt_secret_file=tmp_path / ".jwt_secret")
    forged = jwt.encode({"sub": "victim", "token_type": "access"}, PUBLIC_DEFAULT, algorithm="HS256")
    with pytest.raises(jwt.InvalidSignatureError):
        jwt.decode(forged, s.jwt_secret, algorithms=["HS256"])


def test_explicit_secret_wins_and_writes_no_file(tmp_path):
    secret_file = tmp_path / ".jwt_secret"
    s = Settings(jwt_secret="from-env-secret", jwt_secret_file=secret_file)
    assert s.jwt_secret == "from-env-secret"
    assert not secret_file.exists()


def test_empty_secret_file_fails_loudly(tmp_path):
    secret_file = tmp_path / ".jwt_secret"
    secret_file.write_text("")
    with pytest.raises(RuntimeError, match="empty"):
        Settings(jwt_secret="", jwt_secret_file=secret_file)


@pytest.mark.parametrize("environment", ["development", "production", "test"])
def test_published_default_secret_is_refused_in_every_environment(tmp_path, environment):
    with pytest.raises(RuntimeError, match="published"):
        Settings(environment=environment, jwt_secret=PUBLIC_DEFAULT, jwt_secret_file=tmp_path / "s")


def test_published_default_secret_from_environment_is_refused(tmp_path, monkeypatch):
    monkeypatch.setenv("SECRET_KEY", PUBLIC_DEFAULT)
    with pytest.raises(RuntimeError, match="published"):
        Settings(jwt_secret_file=tmp_path / "s")
