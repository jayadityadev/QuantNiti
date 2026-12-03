"""Domain service orchestrating Smart Alert evaluations, history, and Web Push dispatch."""

from datetime import datetime, timezone
import logging
import threading
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session, sessionmaker

from app.db.models import AlertRecord, PushSubscriptionRecord
from app.db.session import SessionLocal
from app.schemas.regime import MarketRegimeType
from app.schemas.alerts import AlertSeverity, PushSubscriptionRequest, SmartAlert, SmartAlertType
from app.data.service import MarketDataService
from app.ml.alerts.evaluator import (
    evaluate_52w_high_breakout,
    evaluate_drawdown_breach,
    evaluate_factor_anomaly,
    evaluate_portfolio_drift,
    evaluate_regime_transition,
    evaluate_rsi_extreme,
)
from app.ml.forecasting.factors import compute_rsi
from app.ml.forecasting.service import ExploreService
from app.ml.regime.service import RegimeService
from app.ml.simulation.service import PortfolioService

logger = logging.getLogger(__name__)


def _is_synthetic_or_empty(hist_df: Any) -> bool:
    """Return True if a market history DataFrame is None, empty, or synthetic."""
    if hist_df is None or getattr(hist_df, "empty", False) is True:
        return True
    attrs = getattr(hist_df, "attrs", None)
    return isinstance(attrs, dict) and bool(attrs.get("is_synthetic", False))


# Default VAPID keypair for Web Push demo & integration
DEFAULT_VAPID_PUBLIC_KEY = (
    "BK8e8O5Z-4mU-JgM6o9_uU9Q9Y7yY-Y3Y6Y_e4U5Z-4mU-JgM6o9_uU9Q9Y7yY-Y3Y6Y_e4U5Z"
)
DEFAULT_VAPID_PRIVATE_KEY = "dummy_private_key_for_offline_resilient_testing"


def _alert_from_record(record: AlertRecord) -> SmartAlert:
    return SmartAlert(
        id=record.id,
        type=SmartAlertType(record.type),
        severity=AlertSeverity(record.severity),
        title=record.title,
        message=record.message,
        timestamp=record.timestamp,
        symbol=record.symbol,
        portfolio_id=record.portfolio_id,
        metric_value=record.metric_value,
        threshold_value=record.threshold_value,
        trust_card_context=record.trust_card_context,
        read=record.read,
    )


class AlertService:
    """Per-user alert feed and push subscriptions on the application's database, plus the
    micro-batch evaluation that fills the feed. Every method takes the owning user's id."""

    def __init__(
        self,
        session_factory: Optional["sessionmaker[Session]"] = None,
        cooldown_seconds: float = 600.0,  # 10 minutes deduplication window
        vapid_public_key: str = DEFAULT_VAPID_PUBLIC_KEY,
        vapid_private_key: str = DEFAULT_VAPID_PRIVATE_KEY,
    ):
        self.SessionLocal = session_factory or SessionLocal
        self.cooldown_seconds = cooldown_seconds
        self.vapid_public_key = vapid_public_key
        self.vapid_private_key = vapid_private_key

        # Cooldown and last-seen regime are evaluation bookkeeping, not user data: they may reset
        # on restart (worst case a duplicate alert after a restart).
        self._last_alert_time: Dict[Tuple[str, str, Optional[str], Optional[str]], float] = {}
        self._last_regime: Dict[str, MarketRegimeType] = {}
        self._lock = threading.Lock()

    def add_alert(self, user_id: str, alert: SmartAlert) -> bool:
        """Add an alert to a user's feed unless the same (type, symbol, portfolio) fired within the cooldown."""
        key = (user_id, alert.type.value, alert.symbol, alert.portfolio_id)
        now = datetime.now(timezone.utc).timestamp()

        with self._lock:
            if now - self._last_alert_time.get(key, float("-inf")) < self.cooldown_seconds:
                return False  # Suppressed by cooldown
            self._last_alert_time[key] = now

        with self.SessionLocal() as session:
            session.add(
                AlertRecord(
                    id=alert.id,
                    user_id=user_id,
                    type=alert.type.value,
                    severity=alert.severity.value,
                    title=alert.title[:256],
                    message=alert.message[:1024],
                    timestamp=alert.timestamp,
                    symbol=alert.symbol,
                    portfolio_id=alert.portfolio_id,
                    metric_value=alert.metric_value,
                    threshold_value=alert.threshold_value,
                    trust_card_context=alert.trust_card_context[:1024] if alert.trust_card_context else None,
                    read=alert.read,
                )
            )
            session.commit()
        return True

    def get_alerts(
        self,
        user_id: str,
        type: Optional[SmartAlertType] = None,
        unread_only: bool = False,
    ) -> List[SmartAlert]:
        """A user's alerts, newest first, optionally filtered by type or unread status."""
        stmt = select(AlertRecord).where(AlertRecord.user_id == user_id)
        if type:
            stmt = stmt.where(AlertRecord.type == type.value)
        if unread_only:
            stmt = stmt.where(AlertRecord.read.is_(False))
        with self.SessionLocal() as session:
            records = session.execute(stmt.order_by(AlertRecord.timestamp.desc(), AlertRecord.id)).scalars()
            return [_alert_from_record(r) for r in records]

    def mark_as_read(self, user_id: str, alert_id: str) -> bool:
        """Mark one of the user's alerts as read; False if it is not theirs or does not exist."""
        with self.SessionLocal() as session:
            record = session.get(AlertRecord, alert_id)
            if record is None or record.user_id != user_id:
                return False
            record.read = True
            session.commit()
            return True

    def mark_all_as_read(self, user_id: str) -> int:
        """Mark all of the user's alerts as read and return how many changed."""
        with self.SessionLocal() as session:
            result = session.execute(
                update(AlertRecord)
                .where(AlertRecord.user_id == user_id, AlertRecord.read.is_(False))
                .values(read=True)
            )
            session.commit()
            return result.rowcount

    def clear_alerts(self, user_id: str) -> int:
        """Delete the user's alerts (their explicit request) and reset their cooldowns."""
        with self.SessionLocal() as session:
            result = session.execute(delete(AlertRecord).where(AlertRecord.user_id == user_id))
            session.commit()
        with self._lock:
            for key in [k for k in self._last_alert_time if k[0] == user_id]:
                del self._last_alert_time[key]
        return result.rowcount

    def register_push_subscription(self, user_id: str, subscription: PushSubscriptionRequest) -> None:
        """Store a browser Web Push subscription for the user (one row per endpoint)."""
        with self.SessionLocal() as session:
            session.execute(
                delete(PushSubscriptionRecord).where(
                    PushSubscriptionRecord.user_id == user_id,
                    PushSubscriptionRecord.endpoint == subscription.endpoint,
                )
            )
            session.add(
                PushSubscriptionRecord(
                    user_id=user_id,
                    endpoint=subscription.endpoint,
                    p256dh=subscription.keys.p256dh,
                    auth=subscription.keys.auth,
                )
            )
            session.commit()

    def count_push_subscriptions(self, user_id: str) -> int:
        with self.SessionLocal() as session:
            return session.scalar(
                select(func.count()).select_from(PushSubscriptionRecord).where(PushSubscriptionRecord.user_id == user_id)
            )

    def evaluate_micro_batch(
        self,
        user_id: str,
        market_service: Optional[MarketDataService] = None,
        regime_service: Optional[RegimeService] = None,
        portfolio_service: Optional[PortfolioService] = None,
        explore_service: Optional[ExploreService] = None,
    ) -> List[SmartAlert]:
        """Run the micro-batch scan across all 6 quantitative alert triggers for one user."""
        new_alerts: List[SmartAlert] = []

        # 1. Market Regime Transition
        if regime_service:
            try:
                curr_regime_info = regime_service.get_current_regime()
                regime_alert = evaluate_regime_transition(
                    current_regime=curr_regime_info.regime,
                    previous_regime=self._last_regime.get(user_id),
                )
                if regime_alert and self.add_alert(user_id, regime_alert):
                    new_alerts.append(regime_alert)
                self._last_regime[user_id] = curr_regime_info.regime
            except Exception as exc:
                logger.warning("Regime alert evaluation failed: %s", exc)

        # 2. Portfolio Allocation Drift & 4. Drawdown Breach
        if portfolio_service:
            try:
                portfolios = portfolio_service.list_portfolios(user_id)

                for port in portfolios:
                    # Trigger 2: Drift
                    drift_alerts = evaluate_portfolio_drift(port, drift_threshold=0.05)
                    for da in drift_alerts:
                        if self.add_alert(user_id, da):
                            new_alerts.append(da)

                    # Trigger 4: Drawdown Breach
                    dd_alert = evaluate_drawdown_breach(port)
                    if dd_alert and self.add_alert(user_id, dd_alert):
                        new_alerts.append(dd_alert)
            except Exception as exc:
                logger.warning("Portfolio alert evaluation failed: %s", exc)

        # 3. RSI-14 Extremes & 5. 52-Week High Milestone
        if market_service:
            target_symbols = ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "BHARTIARTL", "SBIN", "ITC"]
            for sym in target_symbols:
                try:
                    hist_df = market_service.get_history(sym)
                    if _is_synthetic_or_empty(hist_df):
                        continue
                    if "close" in hist_df.columns and len(hist_df) >= 15:
                        # RSI
                        rsi_series = compute_rsi(hist_df["close"], period=14)
                        if not rsi_series.dropna().empty:
                            latest_rsi = float(rsi_series.dropna().iloc[-1])
                            rsi_alert = evaluate_rsi_extreme(sym, rsi=latest_rsi)
                            if rsi_alert and self.add_alert(user_id, rsi_alert):
                                new_alerts.append(rsi_alert)

                        # 52W High
                        curr_price = float(hist_df["close"].iloc[-1])
                        high_1y = float(hist_df["high"].iloc[-252:].max()) if len(hist_df) >= 252 else float(hist_df["high"].max())
                        high_alert = evaluate_52w_high_breakout(sym, current_price=curr_price, week_52_high=high_1y)
                        if high_alert and self.add_alert(user_id, high_alert):
                            new_alerts.append(high_alert)
                except Exception as exc:
                    logger.warning("Market alert evaluation failed for %s: %s", sym, exc)

        # 6. Regime-Adjusted Factor Score Anomalies
        if explore_service and market_service:
            try:
                # Evaluate factor anomalies on sample leaders
                for sym in ["RELIANCE", "TCS", "INFY"]:
                    try:
                        hist_df = market_service.get_history(sym)
                        if _is_synthetic_or_empty(hist_df):
                            continue
                        profile = explore_service.get_stock_profile(sym)
                        if profile and profile.factors:
                            # Test if momentum deviates strongly (|z| >= 2.0)
                            if profile.factors.momentum_1m is not None:
                                mom = profile.factors.momentum_1m
                                factor_alert = evaluate_factor_anomaly(
                                    symbol=sym,
                                    factor_name="1M Momentum",
                                    factor_score=round(mom, 3),
                                    mean_score=0.01,
                                    std_score=0.06,
                                    z_threshold=2.0,
                                )
                                if factor_alert and self.add_alert(user_id, factor_alert):
                                    new_alerts.append(factor_alert)
                    except Exception as exc:
                        logger.warning("Factor anomaly evaluation failed for %s: %s", sym, exc)
            except Exception as exc:
                logger.warning("Factor anomaly batch evaluation failed: %s", exc)

        return new_alerts
