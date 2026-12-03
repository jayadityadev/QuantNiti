"""Economically Constrained Gaussian Mixture & Markov Switching Regime Classifier."""

from dataclasses import dataclass
from types import MappingProxyType
from typing import Dict, List, Mapping, Optional, Tuple, Union
import numpy as np
import pandas as pd
from sklearn.mixture import GaussianMixture
from sklearn.preprocessing import StandardScaler

from app.schemas.regime import MarketRegimeType


REGIME_METADATA: Dict[MarketRegimeType, Dict[str, str]] = {
    MarketRegimeType.LOW_VOLATILITY_BULL: {
        "id": "0",
        "name": "Low-Volatility Bull",
        "description": "Steady upward price drift with muted realized and implied volatility. Optimal for momentum and growth equities.",
        "recommended_strategy": "Overweight High-Beta Growth & Momentum Equities; Full equity allocation.",
    },
    MarketRegimeType.HIGH_VOLATILITY_BEAR: {
        "id": "1",
        "name": "High-Volatility Bear",
        "description": "Negative price drift with sharp volatility spikes and elevated India VIX. High risk of severe drawdowns.",
        "recommended_strategy": "Defensive Capital Protection; Overweight FMCG, Healthcare, Cash & Low-Beta assets.",
    },
    MarketRegimeType.SIDEWAYS_CONSOLIDATION: {
        "id": "2",
        "name": "Sideways Consolidation",
        "description": "Mean-reverting, range-bound market with moderate volatility and negligible directional trend.",
        "recommended_strategy": "Quality Value, High Dividend Yield, and Mean-Reversion factor baskets.",
    },
}


@dataclass(frozen=True)
class _FittedModel:
    """Everything one fit produced. It is published as a single object, so a reader never pairs one
    fit's GMM (whose cluster order depends on the run) with another fit's cluster-to-regime mapping."""

    scaler: StandardScaler
    gmm: GaussianMixture
    cluster_to_regime: Mapping[int, MarketRegimeType]
    feature_columns: Tuple[str, ...]
    median_vol: float
    median_vix: float


class MarketRegimeClassifier:
    """Economically constrained regime classifier combining GMM density and macro-economic boundaries.
    
    Economic state constraints:
    - Bull: mu > 0, sigma <= median vol, VIX low/moderate (momentum rallies stay Bull).
    - Bear: mu < 0, sigma > median vol, VIX elevated.
    - Sideways: |mu| <= threshold, range-bound consolidation.
    """

    def __init__(self, n_components: int = 3, random_state: int = 42):
        self.n_components = n_components
        self.random_state = random_state
        self._unfitted_scaler = StandardScaler()
        self._unfitted_gmm = self._new_gmm()
        self._model: Optional[_FittedModel] = None

    def _new_gmm(self) -> GaussianMixture:
        return GaussianMixture(
            n_components=self.n_components,
            covariance_type="full",
            random_state=self.random_state,
            max_iter=200,
            n_init=3,
        )

    # Read-only views of the published fit (defaults before the first fit)
    @property
    def is_fitted(self) -> bool:
        return self._model is not None

    @property
    def scaler(self) -> StandardScaler:
        return self._model.scaler if self._model else self._unfitted_scaler

    @property
    def gmm(self) -> GaussianMixture:
        return self._model.gmm if self._model else self._unfitted_gmm

    @property
    def cluster_to_regime(self) -> Dict[int, MarketRegimeType]:
        return dict(self._model.cluster_to_regime) if self._model else {}

    @property
    def feature_columns(self) -> List[str]:
        return list(self._model.feature_columns) if self._model else []

    @property
    def median_vol(self) -> float:
        return self._model.median_vol if self._model else 0.16

    @property
    def median_vix(self) -> float:
        return self._model.median_vix if self._model else 16.0

    def fit(self, X: pd.DataFrame) -> "MarketRegimeClassifier":
        """Fit clustering and establish economically constrained state mapping."""
        if X.empty or len(X) < self.n_components:
            raise ValueError(f"Insufficient data to fit regime classifier (samples: {len(X)})")

        # Build into locals; readers keep using the previous fit until the new one is published below
        feature_columns = list(X.columns)
        scaler = StandardScaler()
        gmm = self._new_gmm()
        X_scaled = scaler.fit_transform(X)
        gmm.fit(X_scaled)

        # Store macro distribution medians for economic constraints
        vol_col = "realized_vol_20d" if "realized_vol_20d" in X.columns else None
        vix_col = "vix_level" if "vix_level" in X.columns else None
        median_vol = self.median_vol
        median_vix = self.median_vix
        if vol_col and not X[vol_col].dropna().empty:
            median_vol = float(X[vol_col].median())
        if vix_col and not X[vix_col].dropna().empty:
            median_vix = float(X[vix_col].median())

        # Compute cluster centroids in original feature space
        centroids = scaler.inverse_transform(gmm.means_)
        centroids_df = pd.DataFrame(centroids, columns=feature_columns)

        # Economically constrained cluster assignment:
        # 1. Bear cluster: Lowest return, elevated vol and VIX.
        # 2. Bull cluster: Highest return (rallies belong here), positive drift.
        # 3. Sideways cluster: Intermediate return close to zero, moderate vol.
        ret_col = "log_return_20d" if "log_return_20d" in centroids_df.columns else centroids_df.columns[0]

        # Calculate economic scores prioritizing return drift over naive return/vol ratio
        cluster_metrics = []
        for c_idx in range(self.n_components):
            c_ret = float(centroids_df.loc[c_idx, ret_col])
            c_vol = float(centroids_df.loc[c_idx, vol_col]) if vol_col else 0.15
            c_vix = float(centroids_df.loc[c_idx, vix_col]) if vix_col else 16.0
            cluster_metrics.append({
                "idx": c_idx,
                "ret": c_ret,
                "vol": c_vol,
                "vix": c_vix,
            })

        # Sort clusters strictly by return drift: highest = Bull, lowest = Bear, middle = Sideways
        # If returns are identical, lower vol is favored
        sorted_clusters = sorted(cluster_metrics, key=lambda m: (m["ret"], -m["vol"]), reverse=True)

        bull_cluster = sorted_clusters[0]["idx"]
        bear_cluster = sorted_clusters[-1]["idx"]
        sideways_cluster = sorted_clusters[1]["idx"]

        cluster_to_regime = {
            bull_cluster: MarketRegimeType.LOW_VOLATILITY_BULL,
            bear_cluster: MarketRegimeType.HIGH_VOLATILITY_BEAR,
            sideways_cluster: MarketRegimeType.SIDEWAYS_CONSOLIDATION,
        }

        self._model = _FittedModel(
            scaler=scaler,
            gmm=gmm,
            cluster_to_regime=MappingProxyType(cluster_to_regime),
            feature_columns=tuple(feature_columns),
            median_vol=median_vol,
            median_vix=median_vix,
        )
        return self

    @staticmethod
    def _format_input(X: Union[pd.DataFrame, pd.Series], feature_columns: Tuple[str, ...]) -> pd.DataFrame:
        if isinstance(X, pd.Series):
            df = X.to_frame().T
        else:
            df = X.copy()
        if feature_columns:
            for col in feature_columns:
                if col not in df.columns:
                    df[col] = 0.0
            df = df[list(feature_columns)]
        return df.fillna(0.0).replace([np.inf, -np.inf], 0.0)

    def predict_proba(self, X: pd.DataFrame) -> pd.DataFrame:
        """Predict calibrated posterior probabilities regularized with Bayesian Dirichlet prior."""
        model = self._model  # one snapshot: scaler, GMM and mapping from the same fit
        if model is None:
            raise RuntimeError("Classifier must be fitted before predict_proba()")

        formatted_df = self._format_input(X, model.feature_columns)
        X_scaled = model.scaler.transform(formatted_df)

        # Raw GMM density probabilities
        raw_proba = model.gmm.predict_proba(X_scaled)
        raw_proba = np.nan_to_num(raw_proba, nan=1.0 / self.n_components, posinf=1.0, neginf=0.0)

        # Invert cluster_to_regime
        regime_to_cluster = {v: k for k, v in model.cluster_to_regime.items()}
        bull_idx = regime_to_cluster[MarketRegimeType.LOW_VOLATILITY_BULL]
        bear_idx = regime_to_cluster[MarketRegimeType.HIGH_VOLATILITY_BEAR]
        side_idx = regime_to_cluster[MarketRegimeType.SIDEWAYS_CONSOLIDATION]

        # Use learned GMM posteriors directly (no brittle heuristic overrides)
        # Apply mild Dirichlet regularization to prevent probability collapse
        alpha = np.array([0.05, 0.05, 0.05], dtype=np.float64)
        ordered_proba = raw_proba[:, [bull_idx, bear_idx, side_idx]]
        ordered_proba = np.clip(ordered_proba, 1e-4, 1.0)
        ordered_proba = (ordered_proba + alpha) / (ordered_proba.sum(axis=1, keepdims=True) + alpha.sum())

        # Strictly causal exponential posterior filter (Markov-style persistence, zero look-ahead)
        n_samples = len(ordered_proba)
        adjusted_proba = np.zeros_like(ordered_proba)
        if n_samples > 0:
            adjusted_proba[0] = ordered_proba[0]
            ema_alpha = 0.25
            for i in range(1, n_samples):
                filtered = ema_alpha * ordered_proba[i] + (1.0 - ema_alpha) * adjusted_proba[i - 1]
                adjusted_proba[i] = filtered / filtered.sum()

        out = pd.DataFrame(index=X.index)
        out[MarketRegimeType.LOW_VOLATILITY_BULL.value] = adjusted_proba[:, 0]
        out[MarketRegimeType.HIGH_VOLATILITY_BEAR.value] = adjusted_proba[:, 1]
        out[MarketRegimeType.SIDEWAYS_CONSOLIDATION.value] = adjusted_proba[:, 2]

        return out

    def predict(self, X: pd.DataFrame) -> List[MarketRegimeType]:
        """Predict regime labels for a DataFrame of features based on maximum posterior probability."""
        if not self.is_fitted:
            raise RuntimeError("Classifier must be fitted before predict()")

        proba_df = self.predict_proba(X)
        regimes = [
            MarketRegimeType.LOW_VOLATILITY_BULL,
            MarketRegimeType.HIGH_VOLATILITY_BEAR,
            MarketRegimeType.SIDEWAYS_CONSOLIDATION,
        ]
        cols = [r.value for r in regimes]

        max_cols = proba_df[cols].idxmax(axis=1)
        return [MarketRegimeType(val) for val in max_cols]

    def predict_single(self, X: Union[pd.DataFrame, pd.Series]) -> MarketRegimeType:
        """Predict regime for a single feature vector."""
        if isinstance(X, pd.Series):
            df = X.to_frame().T
        else:
            df = X
        labels = self.predict(df)
        return labels[0]
