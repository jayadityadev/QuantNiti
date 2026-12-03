"""PortfolioService domain orchestrator for Virtual Paper Portfolio management."""

import functools
import threading
from datetime import date, datetime, timezone
from typing import Dict, List, Optional

from app.schemas.portfolio import (
    BrokerOrderSheet,
    CreatePortfolioRequest,
    PortfolioState,
    RebalanceAlert,
)
from app.data.service import MarketDataService
from app.data.storage import PortfolioRepository
from app.ml.portfolio.service import GrowService
from app.ml.regime.service import RegimeService
from app.ml.simulation.portfolio import (
    create_portfolio_from_allocations,
    update_portfolio_mark_to_market,
)
from app.ml.simulation.rebalance import (
    compute_rebalance_diff,
    execute_rebalance,
    generate_broker_order_sheet,
)


class PortfolioNotFoundError(KeyError):
    """No stored portfolio has this id."""

    def __init__(self, portfolio_id: str):
        super().__init__(f"Portfolio '{portfolio_id}' not found.")
        self.portfolio_id = portfolio_id


def _serialised(method):
    """Run the method while holding the service's lock (see PortfolioService.__init__)."""

    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        with self._lock:
            return method(self, *args, **kwargs)

    return wrapper


class PortfolioService:
    """Core domain service for Virtual Paper Portfolio tracking and rebalancing."""

    def __init__(
        self,
        market_service: MarketDataService,
        regime_service: Optional[RegimeService] = None,
        grow_service: Optional[GrowService] = None,
        repository: Optional[PortfolioRepository] = None,
    ):
        self.market_service = market_service
        self.regime_service = regime_service or RegimeService(market_service=market_service)
        self.grow_service = grow_service or GrowService(
            market_service=market_service, regime_service=self.regime_service
        )
        self.repository = repository or PortfolioRepository()
        # Handlers run in the threadpool. Each operation below reads a portfolio, changes it and
        # saves it (save is an upsert), so they run one at a time: otherwise a refresh could
        # re-insert a portfolio deleted meanwhile, or overwrite a rebalance applied meanwhile.
        self._lock = threading.RLock()

    @_serialised
    def create_portfolio(self, request: CreatePortfolioRequest, owner_id: str) -> PortfolioState:
        """Create a virtual portfolio for `owner_id` from a basket recommendation or custom allocations."""
        if request.custom_allocations:
            allocations = request.custom_allocations
            regime_info = self.regime_service.get_current_regime()
            active_regime = regime_info.regime
        else:
            rec = self.grow_service.recommend_basket(
                capital=request.capital,
                horizon=request.horizon,
                risk_persona=request.risk_persona,
            )
            active_regime = rec.active_regime
            allocations = [
                {
                    "symbol": item.symbol,
                    "name": item.name,
                    "sector": item.sector,
                    "weight": item.weight,
                    "price": item.current_price,
                    "shares": item.shares_approx,
                }
                for item in rec.allocations
            ]

        portfolio = create_portfolio_from_allocations(
            name=request.name,
            capital=request.capital,
            allocations=allocations,
            risk_persona=request.risk_persona,
            horizon=request.horizon,
            active_regime=active_regime,
        )

        drawdown = self.repository.save_portfolio(portfolio, owner_id)
        return portfolio.model_copy(update={"max_drawdown_pct": drawdown})

    @_serialised
    def get_portfolio(self, portfolio_id: str, owner_id: str) -> PortfolioState:
        """Retrieve a portfolio of `owner_id` and refresh its mark-to-market valuations.

        A portfolio that does not exist and one owned by someone else look the same: not found.
        """
        portfolio = self.repository.get_portfolio(portfolio_id, owner_id)
        if not portfolio:
            raise PortfolioNotFoundError(portfolio_id)

        # Fetch latest prices and previous close prices for all holdings
        latest_prices: Dict[str, float] = {}
        prev_prices: Dict[str, float] = {}
        for h in portfolio.holdings:
            try:
                q = self.market_service.get_latest_quote(h.symbol)
                latest_prices[h.symbol] = q.current_price
                prev_prices[h.symbol] = (
                    q.previous_close
                    if q.previous_close is not None
                    else (q.current_price - q.day_change)
                )
            except Exception:
                latest_prices[h.symbol] = h.current_price
                prev_prices[h.symbol] = (
                    h.prev_close_price
                    if h.prev_close_price is not None
                    else h.current_price
                )

        # The benchmark is measured over the portfolio's own life: from the NIFTY close on its creation
        # date (or the last close before it) to now. A portfolio created today has no such close yet,
        # so it gets no NIFTY figure rather than one from some other window.
        created = date.fromisoformat(portfolio.created_at[:10])
        elapsed_days = max(0, (datetime.now(timezone.utc).date() - created).days)
        nifty_curr_price = None
        nifty_init_price = None
        if elapsed_days > 0:
            try:
                nifty_quote = self.market_service.get_latest_quote("^NSEI")
                nifty_curr_price = nifty_quote.current_price
                closes = self.market_service.get_history("^NSEI")["close"]
                since_creation = closes[closes.index.date <= created]
                if not since_creation.empty:
                    nifty_init_price = float(since_creation.iloc[-1])
            except Exception:
                pass

        current_regime = self.regime_service.get_current_regime().regime

        updated = update_portfolio_mark_to_market(
            portfolio=portfolio,
            latest_prices=latest_prices,
            previous_close_prices=prev_prices,
            benchmark_index_price=nifty_curr_price,
            benchmark_initial_price=nifty_init_price,
            elapsed_days=elapsed_days,
            current_regime=current_regime,
        )

        drawdown = self.repository.save_portfolio(updated, owner_id)
        return updated.model_copy(update={"max_drawdown_pct": drawdown})

    def get_rebalance_diff(self, portfolio_id: str, owner_id: str) -> RebalanceAlert:
        """Evaluate and return regime-shift rebalance recommendations."""
        portfolio = self.get_portfolio(portfolio_id, owner_id)
        active_regime = self.regime_service.get_current_regime().regime

        # Synthesize target basket for the current regime and current portfolio value
        rec = self.grow_service.recommend_basket(
            capital=portfolio.current_value,
            horizon=portfolio.horizon,
            risk_persona=portfolio.risk_persona,
        )

        target_allocations = [
            {
                "symbol": item.symbol,
                "name": item.name,
                "sector": item.sector,
                "weight": item.weight,
                "price": item.current_price,
            }
            for item in rec.allocations
        ]

        latest_prices: Dict[str, float] = {}
        for item in rec.allocations:
            latest_prices[item.symbol] = item.current_price
        for h in portfolio.holdings:
            if h.symbol not in latest_prices:
                latest_prices[h.symbol] = h.current_price

        return compute_rebalance_diff(
            portfolio=portfolio,
            target_allocations=target_allocations,
            current_regime=active_regime,
            latest_prices=latest_prices,
        )

    @_serialised
    def apply_rebalance(self, portfolio_id: str, owner_id: str) -> PortfolioState:
        """Apply recommended rebalance and update portfolio state."""
        diff_alert = self.get_rebalance_diff(portfolio_id, owner_id)
        portfolio = self.get_portfolio(portfolio_id, owner_id)

        rebalanced = execute_rebalance(portfolio=portfolio, rebalance_alert=diff_alert)
        drawdown = self.repository.save_portfolio(rebalanced, owner_id)
        return rebalanced.model_copy(update={"max_drawdown_pct": drawdown})

    def get_order_sheet(self, portfolio_id: str, owner_id: str) -> BrokerOrderSheet:
        """Export 1-click broker order sheet."""
        portfolio = self.get_portfolio(portfolio_id, owner_id)
        return generate_broker_order_sheet(portfolio=portfolio)

    def owns(self, portfolio_id: str, owner_id: str) -> bool:
        """True when `owner_id` owns a stored portfolio with this id (no price refresh)."""
        return self.repository.get_portfolio(portfolio_id, owner_id) is not None

    @_serialised
    def list_portfolios(self, owner_id: str) -> List[PortfolioState]:
        """List the stored portfolios of `owner_id`."""
        return self.repository.list_portfolios(owner_id)

    @_serialised
    def delete_portfolio(self, portfolio_id: str, owner_id: str) -> bool:
        """Delete a portfolio of `owner_id` from the persistent repository."""
        return self.repository.delete_portfolio(portfolio_id, owner_id)
