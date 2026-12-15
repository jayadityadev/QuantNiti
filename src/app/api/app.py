"""FastAPI Application Factory for QuantNiti."""

from contextlib import asynccontextmanager
import logging
from pathlib import Path
from typing import List, Optional
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes.alerts import router as alerts_router
from app.api.routes.auth import router as auth_router
from app.api.routes.backtest import router as backtest_router
from app.api.routes.chat import router as chat_router
from app.api.routes.explore import router as explore_router
from app.api.routes.grow import router as grow_router
from app.api.routes.health import router as health_router
from app.api.routes.literacy import router as literacy_router
from app.api.routes.market import router as market_router
from app.api.routes.portfolio import router as portfolio_router
from app.api.routes.regime import router as regime_router
from app.api.routes.reviews import router as reviews_router
from app.api.routes.stream import router as stream_router
from app.core.config import settings
from app.data.service import MarketDataService, MarketDataUnavailableError
from app.data.storage import ConcurrentPortfolioUpdateError
from app.data.streaming import MarketTickStream
from app.db.migrate import upgrade_to_head
from app.ml.alerts.service import AlertService
from app.ml.assistant.service import NitiBotService
from app.ml.backtest.service import BacktestService
from app.ml.forecasting.service import ExploreService
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService
from app.ml.reviews.agent import ReviewVerificationAgent
from app.ml.reviews.service import ReviewService
from app.ml.simulation.service import PortfolioNotFoundError, PortfolioService


def service_worker_path(static_dir: Path) -> Path:
    """The worker the Vite build wrote (it lists the current asset hashes), else the tracked fallback."""
    built = static_dir / "dist" / "sw.js"
    return built if built.is_file() else static_dir / "sw.js"


def create_app(
    service: Optional[MarketDataService] = None,
    regime_service: Optional[RegimeService] = None,
    explore_service: Optional[ExploreService] = None,
    grow_service: Optional[GrowService] = None,
    backtest_service: Optional[BacktestService] = None,
    portfolio_service: Optional[PortfolioService] = None,
    nitibot_service: Optional[NitiBotService] = None,
    alert_service: Optional[AlertService] = None,
    review_service: Optional[ReviewService] = None,
    static_dir: Optional[Path] = None,
) -> FastAPI:
    """Create and configure the FastAPI application instance.

    `static_dir` defaults to the package's static folder (with the Vite build in its `dist`).
    """
    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        logger = logging.getLogger("uvicorn.error")
        try:
            # Blocking, runs once before the server accepts requests.
            upgrade_to_head()
        except Exception as exc:
            logger.error("Database migration failed: %s", type(exc).__name__)
            if settings.environment == "production":
                raise
        yield

    app = FastAPI(
        title="QuantNiti Core API",
        description="AI-Driven Regime-Adaptive Portfolio & Stock Growth Intelligence Platform",
        version="0.1.0",
        lifespan=lifespan,
    )

    # CORS configuration - avoid wildcard allow_origins with allow_credentials=True
    cors_origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://quantniti.jayadityadev.tech",
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|.*\.jayadityadev\.tech|quantniti\.jayadityadev\.tech)(:\d+)?$",
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allow_headers=["*"],
    )

    # Global unhandled exception handler to prevent leaking traces or secrets
    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        logging.getLogger("uvicorn.error").error(
            f"Unhandled exception on {request.method} {request.url.path}: {exc}",
            exc_info=True,
        )
        return JSONResponse(
            status_code=500,
            content={
                "error": "Internal Server Error",
                "detail": "An internal server error occurred. Please try again later.",
            },
        )

    @app.exception_handler(MarketDataUnavailableError)
    async def market_data_unavailable_handler(request: Request, exc: MarketDataUnavailableError):
        return JSONResponse(
            status_code=503,
            content={"detail": "Live market data is unavailable right now and no recent copy is stored. Please try again shortly."},
        )

    @app.exception_handler(PortfolioNotFoundError)
    async def portfolio_not_found_handler(request: Request, exc: PortfolioNotFoundError):
        return JSONResponse(
            status_code=404,
            content={"detail": f"Portfolio with ID '{exc.portfolio_id}' was not found."},
        )

    @app.exception_handler(ConcurrentPortfolioUpdateError)
    async def concurrent_portfolio_update_handler(request: Request, exc: ConcurrentPortfolioUpdateError):
        return JSONResponse(
            status_code=409,
            content={"detail": str(exc)},
        )

    # Attach Services to state
    market_svc = service or MarketDataService()
    regime_svc = regime_service or RegimeService(market_service=market_svc)
    explore_svc = explore_service or ExploreService(market_service=market_svc, regime_service=regime_svc)
    grow_svc = grow_service or GrowService(
        market_service=market_svc,
        regime_service=regime_svc,
        explore_service=explore_svc,
    )
    backtest_svc = backtest_service or BacktestService(
        market_service=market_svc,
        regime_service=regime_svc,
    )
    portfolio_svc = portfolio_service or PortfolioService(
        market_service=market_svc,
        regime_service=regime_svc,
        grow_service=grow_svc,
    )
    nitibot_svc = nitibot_service or NitiBotService(
        regime_service=regime_svc,
        grow_service=grow_svc,
    )

    alert_svc = alert_service or AlertService()
    review_svc = review_service or ReviewService(
        agent=ReviewVerificationAgent(
            grow_service=grow_svc,
            portfolio_service=portfolio_svc,
            backtest_service=backtest_svc,
            market_service=market_svc,
        )
    )

    app.state.market_service = market_svc
    app.state.regime_service = regime_svc
    app.state.explore_service = explore_svc
    app.state.grow_service = grow_svc
    app.state.backtest_service = backtest_svc
    app.state.portfolio_service = portfolio_svc
    app.state.nitibot_service = nitibot_svc
    app.state.alert_service = alert_svc
    app.state.review_service = review_svc
    app.state.tick_stream = MarketTickStream(market_service=market_svc)

    # Static assets directory - Vite React SPA bundle
    static_dir = static_dir or Path(__file__).resolve().parent.parent / "static"
    dist_dir = static_dir / "dist"
    vite_index = dist_dir / "index.html"

    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

        @app.get("/", response_class=FileResponse, include_in_schema=False)
        @app.get("/app", response_class=FileResponse, include_in_schema=False)
        @app.get("/client", response_class=FileResponse, include_in_schema=False)
        @app.get("/vite", response_class=FileResponse, include_in_schema=False)
        async def serve_app():
            return FileResponse(vite_index)

        @app.get("/manifest.json", response_class=FileResponse, include_in_schema=False)
        async def serve_manifest():
            return FileResponse(
                static_dir / "manifest.json",
                media_type="application/manifest+json",
            )

        @app.get("/sw.js", response_class=FileResponse, include_in_schema=False)
        async def serve_service_worker():
            return FileResponse(
                service_worker_path(static_dir),
                media_type="application/javascript",
                headers={
                    "Service-Worker-Allowed": "/",
                    "Cache-Control": "no-cache, no-store, must-revalidate",
                },
            )

        @app.get("/offline.html", response_class=FileResponse, include_in_schema=False)
        async def serve_offline():
            return FileResponse(static_dir / "offline.html", media_type="text/html")

        @app.get("/download/apk", include_in_schema=False)
        @app.get("/apk", include_in_schema=False)
        async def download_apk():
            root_dir = Path(__file__).resolve().parents[3]
            candidates = [
                root_dir / "build" / "apk" / "QuantNiti-debug.apk",
                root_dir / "build" / "apk" / "QuantNiti-Android-APK" / "QuantNiti-debug.apk",
                static_dir / "QuantNiti-debug.apk",
            ]
            for apk in candidates:
                if apk.is_file():
                    return FileResponse(
                        str(apk),
                        media_type="application/vnd.android.package-archive",
                        filename="QuantNiti-debug.apk",
                        headers={"Content-Disposition": 'attachment; filename="QuantNiti-debug.apk"'}
                    )
            return HTMLResponse("<h3>APK not found. Please place QuantNiti-debug.apk in build/apk/</h3>", status_code=404)



    # Every operation is mounted once, under settings.api_prefix ("/api")
    for router in [
        health_router,
        auth_router,
        market_router,
        regime_router,
        explore_router,
        grow_router,
        backtest_router,
        portfolio_router,
        chat_router,
        literacy_router,
        stream_router,
        alerts_router,
        reviews_router,
    ]:
        app.include_router(router, prefix=settings.api_prefix)

    if static_dir.exists() and vite_index.exists():
        @app.get("/{full_path:path}", response_class=FileResponse, include_in_schema=False)
        async def serve_spa_fallback(full_path: str):
            # An unknown API path is an API 404 (JSON), never the app's HTML with a 200
            api_root = settings.api_prefix.strip("/")
            if full_path == api_root or full_path.startswith(api_root + "/"):
                raise HTTPException(status_code=404, detail="Not Found")

            # Guard against directory traversal attacks (../)
            try:
                resolved_dist = (dist_dir / full_path).resolve()
                if resolved_dist.is_relative_to(dist_dir.resolve()) and resolved_dist.is_file():
                    return FileResponse(resolved_dist)
            except (ValueError, RuntimeError):
                pass

            try:
                resolved_static = (static_dir / full_path).resolve()
                if resolved_static.is_relative_to(static_dir.resolve()) and resolved_static.is_file():
                    return FileResponse(resolved_static)
            except (ValueError, RuntimeError):
                pass

            return FileResponse(vite_index)

    return app


# Default app instance for uvicorn
app = create_app()

