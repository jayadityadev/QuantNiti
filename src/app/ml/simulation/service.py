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
from app.data.service import MarketDataService, MarketDataUnavailableError
from app.data.storage import PortfolioNotFoundError, PortfolioRepository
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

    def _refresh_portfolio(
        self,
        portfolio_id: str,
        owner_id: str,
        *,
        persist: bool = True,
        update_regime: bool = True,
    ) -> PortfolioState:
        """Load `portfolio_id` for `owner_id` and compute mark-to-market valuations."""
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

        next_regime = (
            self.regime_service.get_current_regime().regime
            if update_regime
            else portfolio.current_regime
        )

        updated = update_portfolio_mark_to_market(
            portfolio=portfolio,
            latest_prices=latest_prices,
            previous_close_prices=prev_prices,
            benchmark_index_price=nifty_curr_price,
            benchmark_initial_price=nifty_init_price,
            elapsed_days=elapsed_days,
            current_regime=next_regime,
        )

        if persist:
            drawdown = self.repository.save_portfolio(updated, owner_id, allow_create=False)
            return updated.model_copy(update={"max_drawdown_pct": drawdown})
        return updated

    @_serialised
    def get_portfolio(self, portfolio_id: str, owner_id: str) -> PortfolioState:
        """Retrieve a portfolio of `owner_id` and refresh its mark-to-market valuations.

        A portfolio that does not exist and one owned by someone else look the same: not found.
        """
        return self._refresh_portfolio(portfolio_id, owner_id, persist=True, update_regime=False)

    def _build_rebalance_diff(self, portfolio: PortfolioState) -> RebalanceAlert:
        """Compute rebalance diff against GrowService target basket without overwriting stored regime."""
        active_regime = self.regime_service.get_current_regime().regime

        rec = self.grow_service.recommend_basket(
            capital=portfolio.current_value,
            horizon=portfolio.horizon,
            risk_persona=portfolio.risk_persona,
        )

        has_valid_targets = any(
            item.symbol != "LIQUIDBEES"
            and (
                (getattr(item, "shares", None) is not None and getattr(item, "shares", 0) > 0)
                or (getattr(item, "shares", None) is None and getattr(item, "weight", 0.0) > 0.0)
            )
            for item in rec.allocations
        )
        if not rec.allocations or not has_valid_targets:
            raise MarketDataUnavailableError(
                "Unable to compute rebalance targets: market data unavailable."
            )

        target_allocations = [
            {
                "symbol": item.symbol,
                "name": item.name,
                "sector": item.sector,
                "weight": item.weight,
                "price": item.current_price,
                "shares": getattr(item, "shares", None)
                if getattr(item, "shares", None) is not None
                else getattr(item, "shares_approx", None),
            }
            for item in rec.allocations
        ]

        latest_prices: Dict[str, float] = {}
        for item in rec.allocations:
            latest_prices[item.symbol] = item.current_price
        for h in portfolio.holdings:
            if h.symbol not in latest_prices:
                latest_prices[h.symbol] = h.current_price

        diff_alert = compute_rebalance_diff(
            portfolio=portfolio,
            target_allocations=target_allocations,
            current_regime=active_regime,
            latest_prices=latest_prices,
        )
        if portfolio.holdings and not any(
            item.target_shares > 0 and item.symbol != "LIQUIDBEES" for item in diff_alert.items
        ):
            raise MarketDataUnavailableError(
                "Unable to compute rebalance targets: no executable equity shares."
            )
        return diff_alert

    @_serialised
    def get_rebalance_diff(self, portfolio_id: str, owner_id: str) -> RebalanceAlert:
        """Evaluate and return regime-shift rebalance recommendations."""
        portfolio = self._refresh_portfolio(portfolio_id, owner_id, persist=False, update_regime=False)
        return self._build_rebalance_diff(portfolio)

    @_serialised
    def apply_rebalance(self, portfolio_id: str, owner_id: str) -> PortfolioState:
        """Apply recommended rebalance and update portfolio state."""
        portfolio = self._refresh_portfolio(portfolio_id, owner_id, persist=False, update_regime=False)
        diff_alert = self._build_rebalance_diff(portfolio)

        rebalanced = execute_rebalance(portfolio=portfolio, rebalance_alert=diff_alert)

        traded_items = [
            item for item in diff_alert.items if item.action in ("BUY", "SELL") and item.shares_diff != 0
        ]
        amt_paise = [round(item.estimated_amount * 100) for item in traded_items]
        total_amt_paise = sum(amt_paise)
        total_paise = max(0, round(diff_alert.estimated_friction_inr * 100))
        if traded_items and total_amt_paise > 0:
            quotas = [divmod(total_paise * a, total_amt_paise) for a in amt_paise]
            floor_paise = [q for q, _ in quotas]
            remainder = total_paise - sum(floor_paise)
            by_rem = sorted(range(len(traded_items)), key=lambda i: quotas[i][1], reverse=True)
            for idx in by_rem[:remainder]:
                floor_paise[idx] += 1
        else:
            floor_paise = [0 for _ in traded_items]

        extra_transactions = [
            {
                "symbol": item.symbol,
                "action": item.action,
                "shares": abs(item.shares_diff),
                "price": item.current_price,
                "amount": item.estimated_amount,
                "fee": round(floor_paise[idx] / 100.0, 2),
                "notes": f"Rebalance execution ({diff_alert.new_regime.value})",
            }
            for idx, item in enumerate(traded_items)
        ]

        drawdown = self.repository.save_portfolio(
            rebalanced,
            owner_id,
            allow_create=False,
            extra_transactions=extra_transactions,
        )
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
