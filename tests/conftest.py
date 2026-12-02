import atexit
import os
import shutil
import tempfile

# Keep tests off the developer's real database: app.core.config would otherwise load
# DATABASE_URL from the repo .env at import time.
os.environ.setdefault("QUANTNITI_DISABLE_DOTENV", "1")

# The app writes ./data/quantniti.db, ./data/.jwt_secret and ./data/cache relative to the
# working directory, and importing app.api.app already does so. Move into a throwaway
# directory before any test module is imported so nothing lands in the checkout.
_SCRATCH_CWD = tempfile.mkdtemp(prefix="quantniti-tests-")
os.chdir(_SCRATCH_CWD)
atexit.register(shutil.rmtree, _SCRATCH_CWD, ignore_errors=True)
