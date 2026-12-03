"""ORM models for the one QuantNiti database (PostgreSQL on Neon, or the SQLite fallback).

The schema is created and changed only by the Alembic migrations in app/db/migrations.
The workspace-era tables (workspaces, portfolio_baskets, basket_holdings, risk_calibrations,
paper_trade_orders) are no longer used by the application; they stay in the database as the
baseline migration created them and have no model here.
"""

from datetime import datetime, timezone
from typing import List, Optional
import uuid

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def generate_uuid() -> str:
    """Generate a UUID4 hex string."""
    return str(uuid.uuid4())


def utc_now() -> datetime:
    """Return timezone-aware current UTC datetime."""
    return datetime.now(timezone.utc)


class User(Base):
    """User account model for authentication and multi-tenancy."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Onboarding persona saved server-side: one of app.schemas.basket.RiskPersona (null until chosen)
    risk_persona: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "email": self.email,
            "full_name": self.full_name,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "is_active": self.is_active,
            "risk_persona": self.risk_persona,
        }


class PortfolioRecord(Base):
    """Relational table storing top-level portfolio goals and valuation metrics."""

    __tablename__ = "portfolios"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    # The owning user. Rows written before ownership existed have none and are reachable by nobody.
    owner_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    initial_capital: Mapped[float] = mapped_column(Float, default=0.0)
    cash: Mapped[float] = mapped_column(Float, default=0.0)
    invested_capital: Mapped[float] = mapped_column(Float, default=0.0)
    current_value: Mapped[float] = mapped_column(Float, default=0.0)
    total_pnl: Mapped[float] = mapped_column(Float, default=0.0)
    total_pnl_pct: Mapped[float] = mapped_column(Float, default=0.0)
    pnl_1d: Mapped[float] = mapped_column(Float, default=0.0)
    pnl_1d_pct: Mapped[float] = mapped_column(Float, default=0.0)
    # Worst peak-to-trough fall of the portfolio value as a fraction (-0.15 = -15%); 0.0 when none
    max_drawdown_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True, default=0.0)
    initial_regime: Mapped[str] = mapped_column(String(64), default="Low-Volatility Bull")
    current_regime: Mapped[str] = mapped_column(String(64), default="Low-Volatility Bull")
    risk_persona: Mapped[str] = mapped_column(String(32), default="Balanced")
    horizon: Mapped[str] = mapped_column(String(16), default="6M")
    benchmark_nifty_return: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    benchmark_fd_return: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    alpha_vs_nifty: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    alpha_vs_fd: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    created_at: Mapped[str] = mapped_column(String(32), default="")
    updated_at: Mapped[str] = mapped_column(String(32), default="")
    as_of_date: Mapped[str] = mapped_column(String(32), default="")

    holdings: Mapped[List["HoldingRecord"]] = relationship(
        "HoldingRecord", back_populates="portfolio", cascade="all, delete-orphan"
    )
    transactions: Mapped[List["TransactionRecord"]] = relationship(
        "TransactionRecord", back_populates="portfolio", cascade="all, delete-orphan"
    )
    daily_snapshots: Mapped[List["DailySnapshotRecord"]] = relationship(
        "DailySnapshotRecord", back_populates="portfolio", cascade="all, delete-orphan"
    )


class HoldingRecord(Base):
    """Relational table storing individual asset holdings within a portfolio."""

    __tablename__ = "holdings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    portfolio_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("portfolios.id", ondelete="CASCADE"), index=True
    )
    symbol: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    sector: Mapped[str] = mapped_column(String(64), default="Unknown")
    shares: Mapped[int] = mapped_column(Integer, default=0)
    buy_price: Mapped[float] = mapped_column(Float, default=0.0)
    current_price: Mapped[float] = mapped_column(Float, default=0.0)
    prev_close_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    invested_amount: Mapped[float] = mapped_column(Float, default=0.0)
    current_value: Mapped[float] = mapped_column(Float, default=0.0)
    unrealized_pnl: Mapped[float] = mapped_column(Float, default=0.0)
    unrealized_pnl_pct: Mapped[float] = mapped_column(Float, default=0.0)
    pnl_1d: Mapped[float] = mapped_column(Float, default=0.0)
    pnl_1d_pct: Mapped[float] = mapped_column(Float, default=0.0)
    weight: Mapped[float] = mapped_column(Float, default=0.0)
    updated_at: Mapped[str] = mapped_column(String(32), default="")

    portfolio: Mapped["PortfolioRecord"] = relationship("PortfolioRecord", back_populates="holdings")


class TransactionRecord(Base):
    """Relational table storing ledger transactions (BUY, SELL, REBALANCE)."""

    __tablename__ = "transactions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    portfolio_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("portfolios.id", ondelete="CASCADE"), index=True
    )
    symbol: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(16), nullable=False)  # BUY, SELL, DEPOSIT, WITHDRAW
    shares: Mapped[int] = mapped_column(Integer, default=0)
    price: Mapped[float] = mapped_column(Float, default=0.0)
    amount: Mapped[float] = mapped_column(Float, default=0.0)
    fee: Mapped[float] = mapped_column(Float, default=0.0)
    timestamp: Mapped[str] = mapped_column(String(32), default="")
    notes: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)

    portfolio: Mapped["PortfolioRecord"] = relationship("PortfolioRecord", back_populates="transactions")


class DailySnapshotRecord(Base):
    """Relational table tracking historical daily mark-to-market snapshots."""

    __tablename__ = "daily_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    portfolio_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("portfolios.id", ondelete="CASCADE"), index=True
    )
    date: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    total_value: Mapped[float] = mapped_column(Float, default=0.0)
    invested_capital: Mapped[float] = mapped_column(Float, default=0.0)
    cash: Mapped[float] = mapped_column(Float, default=0.0)
    pnl_1d: Mapped[float] = mapped_column(Float, default=0.0)
    pnl_1d_pct: Mapped[float] = mapped_column(Float, default=0.0)
    total_pnl: Mapped[float] = mapped_column(Float, default=0.0)
    total_pnl_pct: Mapped[float] = mapped_column(Float, default=0.0)
    benchmark_nifty_price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    regime: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    portfolio: Mapped["PortfolioRecord"] = relationship("PortfolioRecord", back_populates="daily_snapshots")


class ReviewRecord(Base):
    """Relational table storing verified user reviews and fact-checking audit logs (Ticket #21)."""

    __tablename__ = "reviews"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    author_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    target_type: Mapped[str] = mapped_column(String(32), index=True)
    target_id: Mapped[str] = mapped_column(String(64), index=True)
    user_name: Mapped[str] = mapped_column(String(128), nullable=False)
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    review_text: Mapped[str] = mapped_column(String(2048), nullable=False)
    claimed_return_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    claimed_duration: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    actual_return_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    return_discrepancy_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(32), index=True, default="APPROVED")
    verification_badge: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    rejection_reason: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)


class AlertRecord(Base):
    """A Smart Alert in one user's notification feed."""

    __tablename__ = "alerts"

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    type: Mapped[str] = mapped_column(String(32), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    title: Mapped[str] = mapped_column(String(256), nullable=False)
    message: Mapped[str] = mapped_column(String(1024), nullable=False)
    timestamp: Mapped[str] = mapped_column(String(40), nullable=False)
    symbol: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    portfolio_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    metric_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    threshold_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    trust_card_context: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class PushSubscriptionRecord(Base):
    """A browser Web Push subscription registered by a user."""

    __tablename__ = "push_subscriptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    endpoint: Mapped[str] = mapped_column(String(2048), nullable=False)
    p256dh: Mapped[str] = mapped_column(String(256), nullable=False)
    auth: Mapped[str] = mapped_column(String(256), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class RefreshTokenRecord(Base):
    """A refresh token that may still be exchanged. Each use deletes it and issues the next one."""

    __tablename__ = "refresh_tokens"

    jti: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
