import os

# Keep tests off the developer's real database: app.core.config would otherwise load
# DATABASE_URL from the repo .env at import time.
os.environ.setdefault("QUANTNITI_DISABLE_DOTENV", "1")
