"""Runtime price predictor loaded strictly from local ml/artifacts/ (price-prediction Phase 2)."""

from __future__ import annotations

import importlib.metadata
import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Mapping, Protocol

import joblib.numpy_pickle
import numpy as np
import pandas as pd
from sklearn.compose import TransformedTargetRegressor
from sklearn.pipeline import Pipeline

from app.services.price_location import (
    LocationFeatureTransformer,
    _normalize_subdistrict_key,
    haversine_km,
)

ML_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ARTIFACTS_DIR = ML_ROOT / "artifacts"
PRICE_MODEL_FILENAME = "price-model.joblib"
PRICE_META_FILENAME = "price-model-meta.json"
PRICE_EVAL_FILENAME = "price-eval.json"
DEFAULT_PREDICT_PRICE_TIMEOUT_SECONDS = 5.0

CHECKED_PRICE_RUNTIME_PACKAGES: tuple[str, ...] = (
    "scikit-learn",
    "numpy",
    "scipy",
    "joblib",
    "pandas",
    "python-dateutil",
    "tzdata",
)

GENDER_TO_MODEL_CODE: dict[str, str] = {
    "campur": "0",
    "putra": "1",
    "putri": "2",
}

ALLOWED_CAMPUSES: tuple[str, ...] = (
    "ITS",
    "UBAYA",
    "UINSA",
    "UK_Petra",
    "UNAIR_B",
    "UNAIR_C",
    "UNESA_Ketintang",
    "UPN_Veteran",
)

FORBIDDEN_FACILITY_KEYS: frozenset[str] = frozenset(
    {
        "price_monthly",
        "price_yearly",
        "price_quarterly",
        "price_weekly",
        "price_daily",
        "price_semiannual",
        "title_price",
        "title_price_unit",
        "price_per_m2",
        "price_title_time",
        "price_remark",
        "price_monthly_source",
        "price_tag",
        "rating",
        "review_count",
        "view_count",
        "love_count",
        "is_booking",
        "is_mamirooms",
        "goldplus_status",
        "level_name",
        "available_room",
        "booking_type",
        "room_tier",
        "url",
        "listing_id",
        "room_title",
        "scraped_at",
        "property_group",
        "property_category",
        "kost_type",
        "room_type_clean",
    }
)

FORBIDDEN_FACILITY_PREFIXES: tuple[str, ...] = ("offers_", "price_", "flag_")


def _installed_package_versions() -> dict[str, str]:
    installed: dict[str, str] = {}
    for name in CHECKED_PRICE_RUNTIME_PACKAGES:
        try:
            installed[name] = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            installed[name] = ""
    return installed


class _PortablePriceUnpickler(joblib.numpy_pickle.NumpyUnpickler):
    """Redirect offline pipeline transformer path to app.services.price_location inside Docker."""

    def find_class(self, module: str, name: str) -> Any:
        if module == "pipelines.price_prediction.location" and name == "LocationFeatureTransformer":
            return LocationFeatureTransformer
        return super().find_class(module, name)


def load_price_model_portable(model_path: Path) -> Any:
    """Load joblib price model without requiring the offline pipelines package to be importable."""
    filename = os.fspath(model_path)
    with open(filename, "rb") as raw_handle:
        with joblib.numpy_pickle._validate_fileobject_and_memmap(raw_handle, filename, None) as (fobj, _):
            if isinstance(fobj, str):
                return joblib.numpy_pickle.load_compatibility(fobj)
            unpickler = _PortablePriceUnpickler(
                filename,
                fobj,
                ensure_native_byte_order=True,
                mmap_mode=None,
            )
            return unpickler.load()


class PricePredictorUnavailableError(Exception):
    """Raised when the trained price artifact is missing, corrupt, or version-mismatched."""


class PricePredictorTimeoutError(Exception):
    """Raised when price prediction exceeds the internal inference timeout."""


class PriceFeatureValidationError(ValueError):
    """Raised when a feature key is forbidden or outside the active model's binary_fac allowlist."""

    def __init__(self, field: str, message: str) -> None:
        super().__init__(message)
        self.field = field
        self.message = message


@dataclass(frozen=True)
class PricePredictionInput:
    """Validated input passed from the router to the price predictor."""

    size_m2: float
    gender: str
    electricity_included: str
    latitude: float
    longitude: float
    nearest_campus: str
    dist_nearest_campus_km: float
    facilities: Mapping[str, int]
    subdistrict: str | None = None
    facility_total: int | None = None


@dataclass(frozen=True)
class PricePredictionResult:
    """Output of predicting one room's market price range before HTTP serialization."""

    predicted_price: int
    lower_bound: int
    upper_bound: int
    cv_mape_pct: float
    model_version: str
    resolved_subdistrict: str
    assumed_absent_features: tuple[str, ...]


class PricePredictor(Protocol):
    """Interface implemented by the artifact-backed price predictor and test doubles."""

    def predict(self, features: PricePredictionInput) -> PricePredictionResult: ...


class UnavailablePricePredictor:
    """Stand-in installed when artifacts are absent or invalid so /health stays 200 (R12.3)."""

    def __init__(self, reason: str) -> None:
        self.reason = reason

    def predict(self, features: PricePredictionInput) -> PricePredictionResult:  # noqa: ARG002
        raise PricePredictorUnavailableError(self.reason)


def _extract_location_and_subdistrict_map(model: Any) -> tuple[LocationFeatureTransformer, dict[str, str]]:
    inner = model.regressor_ if isinstance(model, TransformedTargetRegressor) else model
    if not isinstance(inner, Pipeline):
        raise ValueError("invalid_pipeline")
    loc = inner.named_steps.get("location")
    pre = inner.named_steps.get("preprocessor")
    if not isinstance(loc, LocationFeatureTransformer) or pre is None:
        raise ValueError("missing_location_or_preprocessor")
    if not hasattr(loc, "subdistrict_centroids_") or not loc.subdistrict_centroids_:
        raise ValueError("missing_subdistrict_centroids")

    canonical_by_key: dict[str, str] = {}
    named_transformers = getattr(pre, "named_transformers_", {})
    cat_pipe = named_transformers.get("cat")
    if cat_pipe is not None and hasattr(cat_pipe, "named_steps") and "ohe" in cat_pipe.named_steps:
        ohe = cat_pipe.named_steps["ohe"]
        cat_cols: list[str] = []
        for trans_name, _trans, cols in getattr(pre, "transformers_", ()):
            if trans_name == "cat":
                cat_cols = [str(c) for c in cols]
                break
        if "subdistrict" in cat_cols:
            sub_idx = cat_cols.index("subdistrict")
            for raw_cat in ohe.categories_[sub_idx]:
                cat_str = str(raw_cat)
                key = _normalize_subdistrict_key(cat_str)
                if key:
                    canonical_by_key[key] = cat_str

    for key in loc.subdistrict_centroids_:
        canonical_by_key.setdefault(key, key.title())
    return loc, canonical_by_key


def _resolve_cv_mape_pct(meta: dict[str, Any], eval_data: dict[str, Any] | None) -> float | None:
    selected_meta = meta.get("selected_model")
    if isinstance(selected_meta, dict):
        from_meta = selected_meta.get("cv_mape_pct_mean")
        if isinstance(from_meta, (int, float)) and np.isfinite(from_meta) and 0.0 < float(from_meta) < 100.0:
            return float(from_meta)
    if isinstance(eval_data, dict):
        selection = eval_data.get("selection")
        models = eval_data.get("models")
        if isinstance(selection, dict) and isinstance(models, dict):
            cfg = selection.get("selected_config")
            if isinstance(cfg, str) and cfg in models:
                cv_mape = models[cfg].get("cv", {}).get("mape_pct", {}).get("mean")
                if isinstance(cv_mape, (int, float)) and np.isfinite(cv_mape) and 0.0 < float(cv_mape) < 100.0:
                    return float(cv_mape)
    return None


class ArtifactPricePredictor:
    """Loads one selected sklearn price pipeline + metadata from ml/artifacts/ (no network)."""

    def __init__(
        self,
        *,
        model: Any,
        model_version: str,
        cv_mape_pct: float,
        all_feature_columns: tuple[str, ...],
        binary_fac_columns: tuple[str, ...],
        location_transformer: LocationFeatureTransformer,
        subdistrict_canonical_by_key: dict[str, str],
    ) -> None:
        self._model = model
        self.model_version = model_version
        self.cv_mape_pct = cv_mape_pct
        self._all_feature_columns = all_feature_columns
        self._binary_fac_columns = binary_fac_columns
        self._binary_fac_set = frozenset(binary_fac_columns)
        self._uses_campus_features = (
            "nearest_campus" in all_feature_columns and "dist_nearest_campus_km" in all_feature_columns
        )
        self._subdistrict_centroids = dict(location_transformer.subdistrict_centroids_)
        self._subdistrict_canonical_by_key = dict(subdistrict_canonical_by_key)

    @classmethod
    def from_dir(cls, artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR) -> PricePredictor:
        """Load local artifact safely; return UnavailablePricePredictor on missing/corrupt/mismatch."""
        model_path = artifacts_dir / PRICE_MODEL_FILENAME
        meta_path = artifacts_dir / PRICE_META_FILENAME
        eval_path = artifacts_dir / PRICE_EVAL_FILENAME

        if not model_path.is_file() or not meta_path.is_file():
            return UnavailablePricePredictor("missing_artifact")

        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError):
            return UnavailablePricePredictor("invalid_metadata")

        if not isinstance(meta, dict):
            return UnavailablePricePredictor("invalid_metadata")

        eval_data: dict[str, Any] | None = None
        if eval_path.is_file():
            try:
                parsed_eval = json.loads(eval_path.read_text(encoding="utf-8"))
                if isinstance(parsed_eval, dict):
                    eval_data = parsed_eval
            except (OSError, UnicodeDecodeError, json.JSONDecodeError):
                return UnavailablePricePredictor("invalid_eval")

        version = meta.get("artifact_version")
        if not isinstance(version, str) or not version.strip():
            return UnavailablePricePredictor("invalid_metadata")

        cv_mape_pct = _resolve_cv_mape_pct(meta, eval_data)
        if cv_mape_pct is None:
            return UnavailablePricePredictor("missing_cv_mape")

        feat_cols = meta.get("feature_columns")
        if not isinstance(feat_cols, dict):
            return UnavailablePricePredictor("invalid_metadata")
        all_cols = feat_cols.get("all")
        bin_cols = feat_cols.get("binary_fac")
        if (
            not isinstance(all_cols, list)
            or not all(isinstance(c, str) for c in all_cols)
            or not isinstance(bin_cols, list)
            or not all(isinstance(c, str) for c in bin_cols)
            or not bin_cols
        ):
            return UnavailablePricePredictor("invalid_metadata")

        # Verify runtime ML & pandas package versions BEFORE unpickling joblib artifact (R12.3).
        recorded_versions = meta.get("package_versions")
        if not isinstance(recorded_versions, dict):
            return UnavailablePricePredictor("version_mismatch")
        installed_versions = _installed_package_versions()
        for package_name in CHECKED_PRICE_RUNTIME_PACKAGES:
            recorded = recorded_versions.get(package_name)
            if not isinstance(recorded, str) or recorded != installed_versions[package_name]:
                return UnavailablePricePredictor("version_mismatch")

        try:
            model = load_price_model_portable(model_path)
            loc_transformer, canonical_by_key = _extract_location_and_subdistrict_map(model)
        except Exception:  # noqa: BLE001 - corrupt joblib must degrade cleanly to 503
            return UnavailablePricePredictor("corrupt_model")

        if not hasattr(model, "predict"):
            return UnavailablePricePredictor("invalid_model")

        return cls(
            model=model,
            model_version=version.strip(),
            cv_mape_pct=cv_mape_pct,
            all_feature_columns=tuple(all_cols),
            binary_fac_columns=tuple(sorted(bin_cols)),
            location_transformer=loc_transformer,
            subdistrict_canonical_by_key=canonical_by_key,
        )

    def resolve_subdistrict(self, latitude: float, longitude: float, explicit: str | None) -> str:
        """Resolve canonical Title Case subdistrict from explicit value or nearest fitted centroid."""
        if explicit is not None and explicit.strip():
            key = _normalize_subdistrict_key(explicit)
            return self._subdistrict_canonical_by_key.get(key, explicit.strip())

        best_key = ""
        best_dist = float("inf")
        for key, (c_lat, c_lon) in sorted(self._subdistrict_centroids.items()):
            dist = float(haversine_km(latitude, longitude, c_lat, c_lon))
            if dist < best_dist:
                best_dist = dist
                best_key = key
        return self._subdistrict_canonical_by_key.get(best_key, best_key.title())

    def _validate_facilities(self, facilities: Mapping[str, int]) -> None:
        for raw_key in sorted(facilities.keys()):
            lowered = raw_key.strip().lower()
            if (
                raw_key in FORBIDDEN_FACILITY_KEYS
                or lowered in FORBIDDEN_FACILITY_KEYS
                or any(lowered.startswith(prefix) for prefix in FORBIDDEN_FACILITY_PREFIXES)
            ):
                raise PriceFeatureValidationError(
                    f"facilities.{raw_key}",
                    f"Kolom fitur '{raw_key}' dilarang pada prediksi harga.",
                )
            if raw_key not in self._binary_fac_set:
                raise PriceFeatureValidationError(
                    f"facilities.{raw_key}",
                    f"Kolom fasilitas '{raw_key}' tidak dikenal oleh model aktif.",
                )

    def predict(self, features: PricePredictionInput) -> PricePredictionResult:
        """Validate facility keys, assemble exact model DataFrame, and predict rupiah bounds."""
        self._validate_facilities(features.facilities)

        resolved_subdistrict = self.resolve_subdistrict(
            features.latitude,
            features.longitude,
            features.subdistrict,
        )
        gender_code = GENDER_TO_MODEL_CODE[features.gender]

        row: dict[str, Any] = {
            "subdistrict": resolved_subdistrict,
            "gender": gender_code,
            "electricity_included": features.electricity_included,
            "size_m2": float(features.size_m2),
            "latitude": float(features.latitude),
            "longitude": float(features.longitude),
        }
        if self._uses_campus_features:
            row["nearest_campus"] = features.nearest_campus
            row["dist_nearest_campus_km"] = float(features.dist_nearest_campus_km)

        assumed_absent: list[str] = []
        active_fac_count = 0
        for col in self._binary_fac_columns:
            if col in features.facilities:
                val = 1 if int(features.facilities[col]) == 1 else 0
            else:
                val = 0
                assumed_absent.append(col)
            row[col] = float(val)
            active_fac_count += val

        row["facility_total"] = (
            float(features.facility_total) if features.facility_total is not None else float(active_fac_count)
        )

        frame = pd.DataFrame([row], columns=list(self._all_feature_columns))
        raw_pred = float(np.asarray(self._model.predict(frame), dtype=np.float64)[0])
        if not np.isfinite(raw_pred) or raw_pred <= 0.0:
            raise PricePredictorUnavailableError("non_finite_prediction")

        predicted_price = int(round(raw_pred))
        ratio = self.cv_mape_pct / 100.0
        lower_bound = max(0, int(round(predicted_price * (1.0 - ratio))))
        upper_bound = int(round(predicted_price * (1.0 + ratio)))

        return PricePredictionResult(
            predicted_price=predicted_price,
            lower_bound=lower_bound,
            upper_bound=upper_bound,
            cv_mape_pct=round(self.cv_mape_pct, 4),
            model_version=self.model_version,
            resolved_subdistrict=resolved_subdistrict,
            assumed_absent_features=tuple(assumed_absent),
        )
