"""Shared preprocessing, subdistrict-median baseline, and model grid definitions (PP4, PP5)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.utils.validation import check_is_fitted

from pipelines.price_prediction.location import LocationFeatureTransformer
from pipelines.price_prediction.schema import DERIVED_LOCATION_FEATURES

TARGET_RAW = "raw"
TARGET_LOG = "log"

FAMILY_BASELINE = "baseline_subdistrict_median"
FAMILY_RIDGE = "ridge"
FAMILY_RF = "random_forest"
FAMILY_HGB = "hist_gradient_boosting"


class SubdistrictMedianRegressor(BaseEstimator, RegressorMixin):
    """Baseline regressor predicting the training median price per subdistrict.

    Falls back to the global training median for unseen or missing subdistricts.
    """

    def __init__(self, subdistrict_col: str = "subdistrict") -> None:
        self.subdistrict_col = subdistrict_col

    def _extract_keys(self, X: Any) -> list[str]:
        if isinstance(X, pd.DataFrame):
            if self.subdistrict_col in X.columns:
                values = X[self.subdistrict_col].tolist()
            else:
                values = X.iloc[:, 0].tolist()
        else:
            arr = np.asarray(X)
            values = arr[:, 0].tolist() if arr.ndim > 1 else arr.tolist()

        keys: list[str] = []
        for value in values:
            if value is None or (isinstance(value, float) and np.isnan(value)) or pd.isna(value):
                keys.append("__missing__")
            else:
                text = str(value).strip().casefold()
                keys.append(text if text else "__missing__")
        return keys

    def fit(self, X: Any, y: Any) -> SubdistrictMedianRegressor:
        keys = self._extract_keys(X)
        y_arr = np.asarray(y, dtype=np.float64).ravel()
        if len(keys) != len(y_arr):
            raise ValueError("Jumlah baris X dan y tidak sama pada SubdistrictMedianRegressor.")

        self.global_median_ = float(np.median(y_arr))
        buckets: dict[str, list[float]] = {}
        for key, target_val in zip(keys, y_arr.tolist(), strict=True):
            buckets.setdefault(key, []).append(target_val)
        self.subdistrict_medians_ = {
            key: float(np.median(vals)) for key, vals in sorted(buckets.items())
        }
        return self

    def predict(self, X: Any) -> np.ndarray:
        check_is_fitted(self, ("global_median_", "subdistrict_medians_"))
        keys = self._extract_keys(X)
        preds = [self.subdistrict_medians_.get(key, self.global_median_) for key in keys]
        return np.asarray(preds, dtype=np.float64)


def build_preprocessor(
    categorical_cols: Sequence[str],
    numeric_cols: Sequence[str],
    binary_fac_cols: Sequence[str],
) -> ColumnTransformer:
    """Build identical leakage-safe preprocessing shared by all ML model families (PP4)."""
    numeric_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    binary_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
        ]
    )
    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="constant", fill_value="__missing__")),
            ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_pipeline, list(numeric_cols)),
            ("bin", binary_pipeline, list(binary_fac_cols)),
            ("cat", categorical_pipeline, list(categorical_cols)),
        ],
        remainder="drop",
        sparse_threshold=0.0,
    )


@dataclass(frozen=True)
class ModelConfigSpec:
    """One model configuration (family x target_transform) and its CV hyperparameter grid."""

    config_name: str
    model_family: str
    target_transform: str
    param_grid: tuple[dict[str, Any], ...]


def get_model_specs() -> tuple[ModelConfigSpec, ...]:
    """Return the 8 official model configurations (4 families x raw/log target)."""
    ridge_grid = tuple({"alpha": alpha} for alpha in (0.1, 1.0, 10.0, 50.0, 100.0))
    rf_grid = (
        {"max_depth": 16, "min_samples_leaf": 2, "max_features": "sqrt"},
        {"max_depth": 16, "min_samples_leaf": 5, "max_features": "sqrt"},
        {"max_depth": None, "min_samples_leaf": 1, "max_features": "sqrt"},
        {"max_depth": None, "min_samples_leaf": 3, "max_features": "sqrt"},
        {"max_depth": 20, "min_samples_leaf": 2, "max_features": 0.5},
        {"max_depth": None, "min_samples_leaf": 5, "max_features": 0.5},
    )
    hgb_grid = tuple(
        {
            "learning_rate": lr,
            "max_leaf_nodes": leaves,
            "min_samples_leaf": min_leaf,
            "max_iter": max_iter,
            "l2_regularization": l2_reg,
        }
        for lr in (0.05, 0.1)
        for leaves in (31, 63)
        for min_leaf in (10, 20)
        for max_iter, l2_reg in ((300, 1.0), (500, 1.0), (500, 5.0))
    )

    return (
        ModelConfigSpec(
            config_name=f"{FAMILY_BASELINE}_{TARGET_RAW}",
            model_family=FAMILY_BASELINE,
            target_transform=TARGET_RAW,
            param_grid=({},),
        ),
        ModelConfigSpec(
            config_name=f"{FAMILY_BASELINE}_{TARGET_LOG}",
            model_family=FAMILY_BASELINE,
            target_transform=TARGET_LOG,
            param_grid=({},),
        ),
        ModelConfigSpec(
            config_name=f"{FAMILY_RIDGE}_{TARGET_RAW}",
            model_family=FAMILY_RIDGE,
            target_transform=TARGET_RAW,
            param_grid=ridge_grid,
        ),
        ModelConfigSpec(
            config_name=f"{FAMILY_RIDGE}_{TARGET_LOG}",
            model_family=FAMILY_RIDGE,
            target_transform=TARGET_LOG,
            param_grid=ridge_grid,
        ),
        ModelConfigSpec(
            config_name=f"{FAMILY_RF}_{TARGET_RAW}",
            model_family=FAMILY_RF,
            target_transform=TARGET_RAW,
            param_grid=rf_grid,
        ),
        ModelConfigSpec(
            config_name=f"{FAMILY_RF}_{TARGET_LOG}",
            model_family=FAMILY_RF,
            target_transform=TARGET_LOG,
            param_grid=rf_grid,
        ),
        ModelConfigSpec(
            config_name=f"{FAMILY_HGB}_{TARGET_RAW}",
            model_family=FAMILY_HGB,
            target_transform=TARGET_RAW,
            param_grid=hgb_grid,
        ),
        ModelConfigSpec(
            config_name=f"{FAMILY_HGB}_{TARGET_LOG}",
            model_family=FAMILY_HGB,
            target_transform=TARGET_LOG,
            param_grid=hgb_grid,
        ),
    )


def build_estimator(
    spec: ModelConfigSpec,
    params: dict[str, Any],
    *,
    categorical_cols: Sequence[str],
    numeric_cols: Sequence[str],
    binary_fac_cols: Sequence[str],
    seed: int,
    rf_estimators: int = 150,
    hgb_max_iter: int = 300,
    hgb_max_iter_cap: int | None = None,
) -> BaseEstimator:
    """Instantiate an unfitted sklearn estimator for a given config and parameter set."""
    if spec.model_family == FAMILY_BASELINE:
        base_pipeline: BaseEstimator = Pipeline(
            steps=[("model", SubdistrictMedianRegressor(subdistrict_col="subdistrict"))]
        )
    else:
        location_transformer = LocationFeatureTransformer()
        all_numeric_cols = [*numeric_cols, *DERIVED_LOCATION_FEATURES]
        preprocessor = build_preprocessor(categorical_cols, all_numeric_cols, binary_fac_cols)
        if spec.model_family == FAMILY_RIDGE:
            regressor: BaseEstimator = Ridge(alpha=float(params["alpha"]))
        elif spec.model_family == FAMILY_RF:
            regressor = RandomForestRegressor(
                n_estimators=rf_estimators,
                max_depth=params["max_depth"],
                min_samples_leaf=int(params["min_samples_leaf"]),
                max_features=params["max_features"],
                random_state=seed,
                n_jobs=1,
            )
        elif spec.model_family == FAMILY_HGB:
            resolved_max_iter = int(params.get("max_iter", hgb_max_iter))
            if hgb_max_iter_cap is not None:
                resolved_max_iter = min(resolved_max_iter, int(hgb_max_iter_cap))
            regressor = HistGradientBoostingRegressor(
                learning_rate=float(params["learning_rate"]),
                max_leaf_nodes=int(params["max_leaf_nodes"]),
                min_samples_leaf=int(params["min_samples_leaf"]),
                max_iter=resolved_max_iter,
                l2_regularization=float(params.get("l2_regularization", 1.0)),
                early_stopping=False,
                random_state=seed,
            )
        else:
            raise ValueError(f"Keluarga model tidak dikenal: {spec.model_family}")

        base_pipeline = Pipeline(
            steps=[
                ("location", location_transformer),
                ("preprocessor", preprocessor),
                ("model", regressor),
            ]
        )

    if spec.target_transform == TARGET_LOG:
        return TransformedTargetRegressor(
            regressor=base_pipeline,
            func=np.log,
            inverse_func=np.exp,
            check_inverse=False,
        )
    if spec.target_transform == TARGET_RAW:
        return base_pipeline
    raise ValueError(f"Skala target tidak dikenal: {spec.target_transform}")
