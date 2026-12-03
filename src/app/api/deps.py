"""Shared route dependencies: service lookup and error mapping."""

import threading
from typing import Annotated, Iterator, Optional

from fastapi import Depends, HTTPException, Request, status

from app.auth.dependencies import get_current_user, get_optional_user
from app.data.service import MarketDataService
from app.db.models import User
from app.data.streaming import MarketTickGenerator
from app.ml.alerts.service import AlertService
from app.ml.assistant.service import NitiBotService
from app.ml.backtest.service import BacktestService
from app.ml.forecasting.service import ExploreService
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService
from app.ml.reviews.service import ReviewService
from app.ml.simulation.service import PortfolioService


def _state(name: str):
    """Dependency provider for the service create_app attached to app.state under `name`."""

    def provider(request: Request):
        return getattr(request.app.state, name)

    return provider


MarketServiceDep = Annotated[MarketDataService, Depends(_state("market_service"))]
RegimeServiceDep = Annotated[RegimeService, Depends(_state("regime_service"))]
ExploreServiceDep = Annotated[ExploreService, Depends(_state("explore_service"))]
GrowServiceDep = Annotated[GrowService, Depends(_state("grow_service"))]
BacktestServiceDep = Annotated[BacktestService, Depends(_state("backtest_service"))]
PortfolioServiceDep = Annotated[PortfolioService, Depends(_state("portfolio_service"))]
NitiBotServiceDep = Annotated[NitiBotService, Depends(_state("nitibot_service"))]
AlertServiceDep = Annotated[AlertService, Depends(_state("alert_service"))]
ReviewServiceDep = Annotated[ReviewService, Depends(_state("review_service"))]
CurrentUserDep = Annotated[User, Depends(get_current_user)]  # 401 without a valid access token
OptionalUserDep = Annotated[Optional[User], Depends(get_optional_user)]  # None for guests
_tick_generator_lock = threading.Lock()


def _tick_generator(request: Request) -> MarketTickGenerator:
    """The app's one tick generator, built on first use (its constructor fetches quotes)."""
    state = request.app.state
    with _tick_generator_lock:
        if getattr(state, "tick_generator", None) is None:
            state.tick_generator = MarketTickGenerator(market_service=state.market_service, mode="synthetic")
        return state.tick_generator


TickGeneratorDep = Annotated[MarketTickGenerator, Depends(_tick_generator)]


def value_errors_as_bad_request() -> Iterator[None]:
    """Route dependency: a ValueError raised by the service (invalid input) becomes a 400."""
    try:
        yield
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
