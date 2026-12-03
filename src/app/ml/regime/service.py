"""RegimeService orchestrating market data ingestion, feature engineering, and regime inference."""

import threading
from datetime import datetime, timezone
from typing import Dict, List, Optional
import pandas as pd

from app.schemas.regime import (
    CurrentRegimeResponse,
    MarkovTransitionStats,
    MarketRegimeType,
    RegimeHistoricalPoint,
    RegimeHistoryResponse,
    RegimeProbabilities,
    RegimeTrainResponse,
)
from app.data.service import MarketDataService
from app.ml.regime.classifier import MarketRegimeClassifier, REGIME_METADATA
from app.ml.regime.features import extract_regime_features
from app.ml.regime.markov import MarkovRegimeModel


class RegimeService:
    """Core domain service for Market Regime Intelligence."""

    def __init__(
        self,
        market_service: MarketDataService,
        classifier: Optional[MarketRegimeClassifier] = None,
        markov_model: Optional[MarkovRegimeModel] = None,
    ):
        self.market_service = market_service
        self.classifier = classifier or MarketRegimeClassifier()
        self.markov_model = markov_model or MarkovRegimeModel()
        # Handlers run in FastAPI's threadpool: the first requests after startup arrive together, and
        # only one of them may fit the shared classifier (the others wait and use that fit)
        self._fit_lock = threading.Lock()

    def _ensure_fitted(self, start_date: Optional[str] = None, end_date: Optional[str] = None) -> pd.DataFrame:
        """Fetch index & vix data, compute features, and ensure classifier is trained."""
        index_df = self.market_service.get_history("^NSEI", start_date=start_date, end_date=end_date)
        vix_df = self.market_service.get_history("^INDIAVIX", start_date=start_date, end_date=end_date)

        if index_df.empty:
            raise ValueError("No historical index data available to train regime classifier")

        features_df = extract_regime_features(index_df, vix_df)
        if features_df.empty:
            raise ValueError("Insufficient features extracted for regime classification")

        if not self.classifier.is_fitted:
            with self._fit_lock:
                if not self.classifier.is_fitted:
                    self.classifier.fit(features_df)

        return features_df

    def get_current_regime(self) -> CurrentRegimeResponse:
        """Infer current active market regime, class probabilities, and diagnostic metrics."""
        features_df = self._ensure_fitted()
        latest_features = features_df.iloc[[-1]]
        trailing_features = features_df.iloc[-60:]
        latest_date = str(features_df.index[-1])[:10]

        proba_df = self.classifier.predict_proba(trailing_features)
        latest_proba = proba_df.iloc[-1]

        bull_prob = float(latest_proba[MarketRegimeType.LOW_VOLATILITY_BULL.value])
        bear_prob = float(latest_proba[MarketRegimeType.HIGH_VOLATILITY_BEAR.value])
        sideways_prob = float(latest_proba[MarketRegimeType.SIDEWAYS_CONSOLIDATION.value])
        pred_regime = max(
            (
                (bull_prob, MarketRegimeType.LOW_VOLATILITY_BULL),
                (bear_prob, MarketRegimeType.HIGH_VOLATILITY_BEAR),
                (sideways_prob, MarketRegimeType.SIDEWAYS_CONSOLIDATION),
            ),
            key=lambda item: item[0],
        )[1]

        b_r = round(bull_prob, 4)
        r_r = round(bear_prob, 4)
        s_r = round(sideways_prob, 4)
        diff = round(1.0 - (b_r + r_r + s_r), 4)
        if diff != 0.0:
            if b_r >= r_r and b_r >= s_r:
                b_r = round(b_r + diff, 4)
            elif r_r >= b_r and r_r >= s_r:
                r_r = round(r_r + diff, 4)
            else:
                s_r = round(s_r + diff, 4)

        probs = RegimeProbabilities(
            bull=b_r,
            bear=r_r,
            sideways=s_r,
        )

        regime_meta = REGIME_METADATA.get(pred_regime, {})
        regime_id_map = {
            MarketRegimeType.LOW_VOLATILITY_BULL: 0,
            MarketRegimeType.HIGH_VOLATILITY_BEAR: 1,
            MarketRegimeType.SIDEWAYS_CONSOLIDATION: 2,
        }

        # Extract current driving metrics
        metrics = {
            col: round(float(latest_features.iloc[0][col]), 4)
            for col in latest_features.columns
        }

        confidence = max(bull_prob, bear_prob, sideways_prob)

        # Fit Markov regime transition model over historical predictions
        hist_labels = self.classifier.predict(features_df)
        self.markov_model.fit_from_sequence(hist_labels)

        # Compute Hurst exponent and market memory from index close series
        index_df = self.market_service.get_history("^NSEI")
        price_series = index_df["close"] if not index_df.empty and "close" in index_df.columns else pd.Series(dtype=float)
        hurst, memory_type = self.markov_model.analyze_market_memory(price_series)

        markov_stats = MarkovTransitionStats(
            transition_matrix=self.markov_model.get_transition_dict(),
            expected_durations_days=self.markov_model.expected_durations,
            stationary_distribution=self.markov_model.get_stationary_dict(),
            hurst_exponent=hurst,
            market_memory=memory_type,
            next_day_forecast=self.markov_model.predict_next_step(probs),
        )

        # Reconcile Hurst Contradictions: Dynamically generate mathematical explanation
        ret_20d = metrics.get("log_return_20d", 0.0) * 100.0
        vix = metrics.get("vix_level", 16.0)
        if memory_type == "Persistent Trend":
            memory_desc = f"Persistent Trend (H={hurst:.2f}) indicates strong directional autocorrelation"
        elif memory_type == "Mean-Reverting":
            memory_desc = f"Mean-Reverting memory (H={hurst:.2f}) indicates cyclical oscillation around moving averages"
        else:
            memory_desc = f"Random Walk (H={hurst:.2f}) indicates balanced Brownian memory"

        if pred_regime == MarketRegimeType.LOW_VOLATILITY_BULL:
            dynamic_desc = f"Bullish expansion with positive momentum ({ret_20d:+.1f}% 20d return) and contained volatility (VIX {vix:.1f}). {memory_desc}."
        elif pred_regime == MarketRegimeType.HIGH_VOLATILITY_BEAR:
            drift_str = f"negative price drift ({ret_20d:+.1f}% 20d return)" if ret_20d < 0 else f"volatile rebound ({ret_20d:+.1f}% 20d return)"
            dynamic_desc = f"Bearish contraction with {drift_str} and elevated volatility (VIX {vix:.1f}). {memory_desc}."
        else:
            if hurst > 0.55:
                dynamic_desc = f"Consolidation with underlying directional persistence (H={hurst:.2f}, {ret_20d:+.1f}% 20d return, VIX {vix:.1f}). Trending pressure emerging from consolidation band."
            elif hurst < 0.45:
                dynamic_desc = f"Mean-reverting range-bound market (H={hurst:.2f}, {ret_20d:+.1f}% 20d return, VIX {vix:.1f}) oscillating within established support/resistance bounds."
            else:
                dynamic_desc = f"Range-bound consolidation with neutral drift ({ret_20d:+.1f}% 20d return, VIX {vix:.1f}). {memory_desc}."

        return CurrentRegimeResponse(
            regime=pred_regime,
            regime_id=regime_id_map[pred_regime],
            probabilities=probs,
            confidence=round(confidence, 4),
            metrics=metrics,
            description=dynamic_desc,
            recommended_strategy=regime_meta.get("recommended_strategy", ""),
            as_of_date=latest_date,
            markov_analysis=markov_stats,
        )

    def get_regime_history(
        self, start_date: Optional[str] = None, end_date: Optional[str] = None
    ) -> RegimeHistoryResponse:
        """Compute full historical regime series and overall distribution."""
        features_df = self._ensure_fitted(start_date=start_date, end_date=end_date)
        index_df = self.market_service.get_history("^NSEI", start_date=start_date, end_date=end_date)

        labels = self.classifier.predict(features_df)
        proba_df = self.classifier.predict_proba(features_df)

        regime_id_map = {
            MarketRegimeType.LOW_VOLATILITY_BULL: 0,
            MarketRegimeType.HIGH_VOLATILITY_BEAR: 1,
            MarketRegimeType.SIDEWAYS_CONSOLIDATION: 2,
        }

        points: List[RegimeHistoricalPoint] = []
        counts: Dict[str, int] = {
            MarketRegimeType.LOW_VOLATILITY_BULL.value: 0,
            MarketRegimeType.HIGH_VOLATILITY_BEAR.value: 0,
            MarketRegimeType.SIDEWAYS_CONSOLIDATION.value: 0,
        }

        for idx, (dt, row) in enumerate(features_df.iterrows()):
            date_str = str(dt)[:10]
            regime_label = labels[idx]
            counts[regime_label.value] += 1

            close_p = float(index_df.loc[dt, "close"]) if dt in index_df.index else 0.0
            r_vol = float(row["realized_vol_20d"]) if "realized_vol_20d" in row else 0.0

            probs = RegimeProbabilities(
                bull=round(float(proba_df.loc[dt, MarketRegimeType.LOW_VOLATILITY_BULL.value]), 4),
                bear=round(float(proba_df.loc[dt, MarketRegimeType.HIGH_VOLATILITY_BEAR.value]), 4),
                sideways=round(float(proba_df.loc[dt, MarketRegimeType.SIDEWAYS_CONSOLIDATION.value]), 4),
            )

            points.append(
                RegimeHistoricalPoint(
                    date=date_str,
                    regime=regime_label,
                    regime_id=regime_id_map[regime_label],
                    probabilities=probs,
                    close_price=round(close_p, 2),
                    realized_volatility=round(r_vol, 4),
                )
            )

        total_pts = len(points)
        distribution = {
            k: round(v / total_pts, 4) if total_pts > 0 else 0.0
            for k, v in counts.items()
        }

        start_str = points[0].date if points else (start_date or "")
        end_str = points[-1].date if points else (end_date or "")

        return RegimeHistoryResponse(
            start_date=start_str,
            end_date=end_str,
            count=total_pts,
            regime_distribution=distribution,
            data=points,
        )

    def train_model(
        self, start_date: Optional[str] = None, end_date: Optional[str] = None
    ) -> RegimeTrainResponse:
        """Explicitly re-train the regime model on specified historical window."""
        index_df = self.market_service.get_history("^NSEI", start_date=start_date, end_date=end_date)
        vix_df = self.market_service.get_history("^INDIAVIX", start_date=start_date, end_date=end_date)

        features_df = extract_regime_features(index_df, vix_df)
        with self._fit_lock:
            self.classifier.fit(features_df)

        start_str = str(features_df.index[0])[:10] if not features_df.empty else (start_date or "")
        end_str = str(features_df.index[-1])[:10] if not features_df.empty else (end_date or "")

        return RegimeTrainResponse(
            samples_trained=len(features_df),
            start_date=start_str,
            end_date=end_str,
            trained_at=datetime.now(timezone.utc).isoformat(),
            converged=self.classifier.gmm.converged_,
        )
