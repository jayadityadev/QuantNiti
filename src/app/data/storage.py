"""Portfolio persistence: portfolios, holdings, ledger transactions and daily snapshots.

Runs on the application's one database through a session factory (see app.db.session).
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy.orm import Session, sessionmaker

from app.db.models import (
    DailySnapshotRecord,
    HoldingRecord,
    PortfolioRecord,
    TransactionRecord,
)
from app.db.session import SessionLocal
from app.schemas.regime import MarketRegimeType
from app.schemas.basket import RiskPersona
from app.schemas.portfolio import BenchmarkComparisonLive, PortfolioHolding, PortfolioState


def max_drawdown(values: List[float]) -> float:
    """Worst peak-to-trough fall of a value series as a fraction (0.0 when it never fell)."""
    worst, peak = 0.0, 0.0
    for value in values:
        peak = max(peak, value)
        if peak > 0:
            worst = min(worst, value / peak - 1.0)
    return worst


class PortfolioNotFoundError(KeyError):
    """No stored portfolio has this id."""

    def __init__(self, portfolio_id: str):
        super().__init__(f"Portfolio '{portfolio_id}' not found.")
        self.portfolio_id = portfolio_id


class ConcurrentPortfolioUpdateError(RuntimeError):
    """Portfolio was modified concurrently by another request or worker."""

    def __init__(self, portfolio_id: str):
        super().__init__(f"Portfolio '{portfolio_id}' was modified concurrently; please retry.")
        self.portfolio_id = portfolio_id


class PortfolioRepository:
    """Relational persistence repository for QuantNiti Virtual Portfolios."""

    def __init__(self, session_factory: Optional["sessionmaker[Session]"] = None):
        self.SessionLocal = session_factory or SessionLocal

    @staticmethod
    def _owned(session: Session, portfolio_id: str, owner_id: str) -> Optional[PortfolioRecord]:
        """The portfolio record if `owner_id` owns it. Another user's portfolio is simply absent."""
        record = session.get(PortfolioRecord, portfolio_id)
        return record if record is not None and record.owner_id == owner_id else None

    def save_portfolio(
        self,
        portfolio: PortfolioState,
        owner_id: str,
        *,
        allow_create: bool = True,
        extra_transactions: Optional[List[Dict[str, Any]]] = None,
    ) -> float:
        """Persist or update a portfolio of `owner_id`: record, holdings, transactions, daily snapshot.

        Returns the stored max drawdown (see below), which the caller's state may not carry.
        """
        now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")
        date_str = portfolio.as_of_date or datetime.now(timezone.utc).strftime("%Y-%m-%d")

        with self.SessionLocal() as session:
            # Check if portfolio already exists
            record = session.get(PortfolioRecord, portfolio.portfolio_id)
            if record is not None and record.owner_id != owner_id:
                raise ValueError("Portfolio belongs to another user.")
            is_new = record is None
            if is_new and not allow_create:
                raise PortfolioNotFoundError(portfolio.portfolio_id)

            if is_new:
                record = PortfolioRecord(
                    id=portfolio.portfolio_id,
                    owner_id=owner_id,
                    name=portfolio.name,
                    initial_capital=portfolio.initial_capital,
                    cash=portfolio.cash,
                    invested_capital=portfolio.invested_capital,
                    current_value=portfolio.current_value,
                    total_pnl=portfolio.total_pnl,
                    total_pnl_pct=portfolio.total_pnl_pct,
                    pnl_1d=portfolio.pnl_1d,
                    pnl_1d_pct=portfolio.pnl_1d_pct,
                    initial_regime=getattr(portfolio.initial_regime, "value", str(portfolio.initial_regime)),
                    current_regime=getattr(portfolio.current_regime, "value", str(portfolio.current_regime)),
                    max_drawdown_pct=portfolio.max_drawdown_pct,
                    risk_persona=getattr(portfolio.risk_persona, "value", str(portfolio.risk_persona)),
                    horizon=portfolio.horizon,
                    benchmark_nifty_return=portfolio.benchmark_comparison.nifty_return_pct if portfolio.benchmark_comparison else None,
                    benchmark_fd_return=portfolio.benchmark_comparison.bank_fd_return_pct if portfolio.benchmark_comparison else None,
                    alpha_vs_nifty=portfolio.benchmark_comparison.alpha_vs_nifty if portfolio.benchmark_comparison else None,
                    alpha_vs_fd=portfolio.benchmark_comparison.alpha_vs_fd if portfolio.benchmark_comparison else None,
                    created_at=portfolio.created_at or now_str,
                    updated_at=now_str,
                    as_of_date=date_str,
                )
                session.add(record)
                session.flush()
            else:
                if portfolio._persisted_updated_at is None and not allow_create:
                    raise ConcurrentPortfolioUpdateError(portfolio.portfolio_id)
                if portfolio._persisted_updated_at is not None:
                    update_values = {
                        "name": portfolio.name,
                        "cash": portfolio.cash,
                        "invested_capital": portfolio.invested_capital,
                        "current_value": portfolio.current_value,
                        "total_pnl": portfolio.total_pnl,
                        "total_pnl_pct": portfolio.total_pnl_pct,
                        "pnl_1d": portfolio.pnl_1d,
                        "pnl_1d_pct": portfolio.pnl_1d_pct,
                        "current_regime": getattr(portfolio.current_regime, "value", str(portfolio.current_regime)),
                        "updated_at": now_str,
                        "as_of_date": date_str,
                    }
                    if portfolio.benchmark_comparison:
                        update_values["benchmark_nifty_return"] = portfolio.benchmark_comparison.nifty_return_pct
                        update_values["benchmark_fd_return"] = portfolio.benchmark_comparison.bank_fd_return_pct
                        update_values["alpha_vs_nifty"] = portfolio.benchmark_comparison.alpha_vs_nifty
                        update_values["alpha_vs_fd"] = portfolio.benchmark_comparison.alpha_vs_fd
                    updated_rows = (
                        session.query(PortfolioRecord)
                        .filter_by(
                            id=portfolio.portfolio_id,
                            owner_id=owner_id,
                            updated_at=portfolio._persisted_updated_at,
                        )
                        .update(update_values, synchronize_session=False)
                    )
                    if updated_rows == 0:
                        raise ConcurrentPortfolioUpdateError(portfolio.portfolio_id)
                    session.expire(record)
                    record = session.get(PortfolioRecord, portfolio.portfolio_id)
                else:
                    record.name = portfolio.name
                    record.cash = portfolio.cash
                    record.invested_capital = portfolio.invested_capital
                    record.current_value = portfolio.current_value
                    record.total_pnl = portfolio.total_pnl
                    record.total_pnl_pct = portfolio.total_pnl_pct
                    record.pnl_1d = portfolio.pnl_1d
                    record.pnl_1d_pct = portfolio.pnl_1d_pct
                    record.current_regime = getattr(portfolio.current_regime, "value", str(portfolio.current_regime))
                    record.updated_at = now_str
                    record.as_of_date = date_str
                    if portfolio.benchmark_comparison:
                        record.benchmark_nifty_return = portfolio.benchmark_comparison.nifty_return_pct
                        record.benchmark_fd_return = portfolio.benchmark_comparison.bank_fd_return_pct
                        record.alpha_vs_nifty = portfolio.benchmark_comparison.alpha_vs_nifty
                        record.alpha_vs_fd = portfolio.benchmark_comparison.alpha_vs_fd

                # Remove existing holdings to replace with updated state
                session.query(HoldingRecord).filter_by(portfolio_id=portfolio.portfolio_id).delete()

            # Insert updated holdings
            for h in portfolio.holdings:
                h_rec = HoldingRecord(
                    portfolio_id=portfolio.portfolio_id,
                    symbol=h.symbol,
                    name=h.name,
                    sector=h.sector,
                    shares=h.shares,
                    buy_price=h.buy_price,
                    current_price=h.current_price,
                    prev_close_price=h.prev_close_price,
                    invested_amount=h.invested_amount,
                    current_value=h.current_value,
                    unrealized_pnl=h.unrealized_pnl,
                    unrealized_pnl_pct=h.unrealized_pnl_pct,
                    pnl_1d=h.pnl_1d,
                    pnl_1d_pct=h.pnl_1d_pct,
                    weight=h.weight,
                    updated_at=now_str,
                )
                session.add(h_rec)

            # Record initial BUY transactions for new portfolios
            if is_new:
                for h in portfolio.holdings:
                    if h.shares > 0:
                        tx = TransactionRecord(
                            id=f"tx_{uuid.uuid4().hex[:12]}",
                            portfolio_id=portfolio.portfolio_id,
                            symbol=h.symbol,
                            action="BUY",
                            shares=h.shares,
                            price=h.buy_price,
                            amount=h.invested_amount,
                            fee=0.0,
                            timestamp=now_str,
                            notes="Initial basket activation",
                        )
                        session.add(tx)

            if extra_transactions:
                for tx_data in extra_transactions:
                    tx = TransactionRecord(
                        id=f"tx_{uuid.uuid4().hex[:12]}",
                        portfolio_id=portfolio.portfolio_id,
                        symbol=str(tx_data["symbol"]),
                        action=str(tx_data["action"]),
                        shares=int(tx_data["shares"]),
                        price=float(tx_data["price"]),
                        amount=float(tx_data["amount"]),
                        fee=float(tx_data.get("fee", 0.0)),
                        timestamp=now_str,
                        notes=str(tx_data.get("notes", "Rebalance execution")),
                    )
                    session.add(tx)

            # Capture Daily Snapshot
            existing_snap = (
                session.query(DailySnapshotRecord)
                .filter_by(portfolio_id=portfolio.portfolio_id, date=date_str)
                .first()
            )
            if existing_snap:
                existing_snap.total_value = portfolio.current_value
                existing_snap.invested_capital = portfolio.invested_capital
                existing_snap.cash = portfolio.cash
                existing_snap.pnl_1d = portfolio.pnl_1d
                existing_snap.pnl_1d_pct = portfolio.pnl_1d_pct
                existing_snap.total_pnl = portfolio.total_pnl
                existing_snap.total_pnl_pct = portfolio.total_pnl_pct
            else:
                snap = DailySnapshotRecord(
                    portfolio_id=portfolio.portfolio_id,
                    date=date_str,
                    total_value=portfolio.current_value,
                    invested_capital=portfolio.invested_capital,
                    cash=portfolio.cash,
                    pnl_1d=portfolio.pnl_1d,
                    pnl_1d_pct=portfolio.pnl_1d_pct,
                    total_pnl=portfolio.total_pnl,
                    total_pnl_pct=portfolio.total_pnl_pct,
                    regime=record.current_regime,
                )
                session.add(snap)

            # The stored max drawdown is the worst of what the caller reported, what was stored before
            # (the day's snapshot is overwritten, so a same-day recovery would hide an earlier fall)
            # and what the daily value history shows, so a fallen portfolio can raise a drawdown alert.
            session.flush()
            history = [
                value
                for (value,) in session.query(DailySnapshotRecord.total_value)
                .filter_by(portfolio_id=portfolio.portfolio_id)
                .order_by(DailySnapshotRecord.date)
            ]
            record.max_drawdown_pct = min(
                portfolio.max_drawdown_pct, record.max_drawdown_pct or 0.0, max_drawdown(history)
            )
            stored_drawdown = record.max_drawdown_pct

            session.commit()
            portfolio._persisted_updated_at = now_str
            return stored_drawdown

    def _build_portfolio_state(self, session: Session, record: PortfolioRecord) -> PortfolioState:
        """Helper to construct PortfolioState from record within an existing session."""
        holdings_recs = (
            session.query(HoldingRecord)
            .filter_by(portfolio_id=record.id)
            .order_by(HoldingRecord.weight.desc())
            .all()
        )

        holdings = [
            PortfolioHolding(
                symbol=h.symbol,
                name=h.name,
                sector=h.sector,
                shares=h.shares,
                buy_price=h.buy_price,
                current_price=h.current_price,
                prev_close_price=h.prev_close_price,
                invested_amount=h.invested_amount,
                current_value=h.current_value,
                unrealized_pnl=h.unrealized_pnl,
                unrealized_pnl_pct=h.unrealized_pnl_pct,
                pnl_1d=h.pnl_1d,
                pnl_1d_pct=h.pnl_1d_pct,
                weight=h.weight,
            )
            for h in holdings_recs
        ]

        bench_comp = None
        if record.benchmark_nifty_return is not None:
            bench_comp = BenchmarkComparisonLive(
                portfolio_return_pct=record.total_pnl_pct,
                nifty_return_pct=record.benchmark_nifty_return or 0.0,
                bank_fd_return_pct=record.benchmark_fd_return or 0.0,
                alpha_vs_nifty=record.alpha_vs_nifty or 0.0,
                alpha_vs_fd=record.alpha_vs_fd or 0.0,
            )

        # Match enum types safely
        reg_init = MarketRegimeType.LOW_VOLATILITY_BULL
        for r in MarketRegimeType:
            if r.value == record.initial_regime or r.name == record.initial_regime:
                reg_init = r
                break

        reg_curr = MarketRegimeType.LOW_VOLATILITY_BULL
        for r in MarketRegimeType:
            if r.value == record.current_regime or r.name == record.current_regime:
                reg_curr = r
                break

        persona = RiskPersona.BALANCED
        for p in RiskPersona:
            if p.value == record.risk_persona or p.name == record.risk_persona:
                persona = p
                break

        state = PortfolioState(
            portfolio_id=record.id,
            name=record.name,
            initial_capital=record.initial_capital,
            cash=record.cash,
            invested_capital=record.invested_capital,
            current_value=record.current_value,
            total_pnl=record.total_pnl,
            total_pnl_pct=record.total_pnl_pct,
            pnl_1d=record.pnl_1d,
            pnl_1d_pct=record.pnl_1d_pct,
            max_drawdown_pct=record.max_drawdown_pct or 0.0,
            holdings=holdings,
            benchmark_comparison=bench_comp,
            initial_regime=reg_init,
            current_regime=reg_curr,
            risk_persona=persona,
            horizon=record.horizon,
            created_at=record.created_at,
            as_of_date=record.as_of_date,
        )
        state._persisted_updated_at = record.updated_at
        return state

    def get_portfolio(self, portfolio_id: str, owner_id: str) -> Optional[PortfolioState]:
        """Fetch complete portfolio state by ID, if `owner_id` owns it."""
        with self.SessionLocal() as session:
            record = self._owned(session, portfolio_id, owner_id)
            if not record:
                return None
            return self._build_portfolio_state(session, record)

    def list_portfolios(self, owner_id: str) -> List[PortfolioState]:
        """List the portfolios of `owner_id`, newest first."""
        with self.SessionLocal() as session:
            records = (
                session.query(PortfolioRecord)
                .filter_by(owner_id=owner_id)
                .order_by(PortfolioRecord.created_at.desc())
                .all()
            )
            return [self._build_portfolio_state(session, r) for r in records]

    def delete_portfolio(self, portfolio_id: str, owner_id: str) -> bool:
        """Delete a portfolio of `owner_id` and all cascading child records."""
        with self.SessionLocal() as session:
            record = self._owned(session, portfolio_id, owner_id)
            if not record:
                return False
            session.delete(record)
            session.commit()
            return True

    def get_transactions(self, portfolio_id: str) -> List[Dict[str, Any]]:
        """Retrieve transaction history for a portfolio."""
        with self.SessionLocal() as session:
            txs = (
                session.query(TransactionRecord)
                .filter_by(portfolio_id=portfolio_id)
                .order_by(TransactionRecord.timestamp.asc())
                .all()
            )
            return [
                {
                    "id": t.id,
                    "symbol": t.symbol,
                    "action": t.action,
                    "shares": t.shares,
                    "price": t.price,
                    "amount": t.amount,
                    "fee": t.fee,
                    "timestamp": t.timestamp,
                    "notes": t.notes,
                }
                for t in txs
            ]

    def get_daily_snapshots(self, portfolio_id: str) -> List[Dict[str, Any]]:
        """Retrieve daily MTM snapshots for a portfolio."""
        with self.SessionLocal() as session:
            snaps = (
                session.query(DailySnapshotRecord)
                .filter_by(portfolio_id=portfolio_id)
                .order_by(DailySnapshotRecord.date.asc())
                .all()
            )
            return [
                {
                    "id": s.id,
                    "date": s.date,
                    "total_value": s.total_value,
                    "invested_capital": s.invested_capital,
                    "cash": s.cash,
                    "pnl_1d": s.pnl_1d,
                    "pnl_1d_pct": s.pnl_1d_pct,
                    "total_pnl": s.total_pnl,
                    "total_pnl_pct": s.total_pnl_pct,
                }
                for s in snaps
            ]
