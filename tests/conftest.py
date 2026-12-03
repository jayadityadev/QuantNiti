import atexit
import os
import shutil
import tempfile

# Keep tests off the developer's real database and API keys: app.core.config would
# otherwise load them from the repo .env or the shell at import time. ENVIRONMENT=test
# makes MarketDataService use MockDataProvider and keeps mock data out of the real cache.
os.environ["QUANTNITI_DISABLE_DOTENV"] = "1"
os.environ["ENVIRONMENT"] = "test"
os.environ.pop("DATABASE_URL", None)
os.environ.pop("GEMINI_API_KEY", None)

# The app writes ./data/quantniti.db, ./data/.jwt_secret and ./data/cache relative to the
# working directory, and importing app.api.app already does so. Move into a throwaway
# directory before any test module is imported so nothing lands in the checkout.
_SCRATCH_CWD = tempfile.mkdtemp(prefix="quantniti-tests-")
os.chdir(_SCRATCH_CWD)
atexit.register(shutil.rmtree, _SCRATCH_CWD, ignore_errors=True)


def pytest_ignore_collect(collection_path, config):
    """Resolve --ignore paths against the invocation directory: the chdir above makes pytest
    resolve them against the scratch directory, so `--ignore=tests/unit/x.py` matched nothing."""
    invocation_dir = config.invocation_params.dir
    for ignored in config.getoption("ignore") or []:
        if collection_path == (invocation_dir / ignored).resolve():
            return True
    return None


# The app's one database is the SQLite file in the scratch directory; give it the real schema.
from app.db.migrate import upgrade_to_head  # noqa: E402

upgrade_to_head()


import pytest  # noqa: E402

from app.db.session import create_db_engine, make_session_factory  # noqa: E402


@pytest.fixture
def db_engine(tmp_path):
    """A private SQLite database with the real (migrated) schema."""
    engine = create_db_engine(f"sqlite:///{tmp_path / 'test.db'}")
    upgrade_to_head(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def session_factory(db_engine):
    return make_session_factory(db_engine)


from app.auth.ratelimit import ALL_LIMITERS  # noqa: E402
from app.auth.security import create_access_token, hash_password  # noqa: E402
from app.db.models import User  # noqa: E402
from app.db.session import get_db  # noqa: E402


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    """Sign-in rate limits are per process; keep one test's attempts from counting against the next."""
    for limiter in ALL_LIMITERS:
        limiter.reset()


@pytest.fixture
def bind_db(session_factory):
    """Point a FastAPI app's request-scoped sessions at the test database (the `session_factory`)."""

    def bind(app):
        def override_get_db():
            with session_factory() as session:
                try:
                    yield session
                    session.commit()
                except Exception:
                    session.rollback()
                    raise

        app.dependency_overrides[get_db] = override_get_db
        return app

    return bind


@pytest.fixture
def make_user(session_factory):
    """Create a user in the test database and return (user_id, Authorization headers)."""

    def make(email: str = "user@example.com"):
        with session_factory() as session:
            user = User(email=email, hashed_password=hash_password("Password123!"), is_active=True)
            session.add(user)
            session.commit()
            return user.id, {"Authorization": f"Bearer {create_access_token(user.id)}"}

    return make


@pytest.fixture
def auth_headers(make_user):
    """Authorization headers of a freshly created user."""
    return make_user()[1]
