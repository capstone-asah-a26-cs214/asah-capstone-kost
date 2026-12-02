"""Train-only GroupKFold CV, locked test evaluation, error breakdowns, and artifact writer."""

from __future__ import annotations

import importlib.metadata
import json
import platform
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.compose import TransformedTargetRegressor
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import Pipeline

from pipelines.price_prediction.data import (
    GROUPING_RULE_DESCRIPTION,
    PreparedDataset,
    load_and_split_dataset,
)
from pipelines.price_prediction.location import LocationFeatureTransformer
from pipelines.price_prediction.models import (
    ModelConfigSpec,
    build_estimator,
    get_model_specs,
)
from pipelines.price_prediction.schema import (
    DERIVED_LOCATION_FEATURES,
    TARGET_COLUMN,
    PricePipelineError,
    assert_no_forbidden_features,
)

ML_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ARTIFACTS_DIR = ML_ROOT / "artifacts"

MODEL_FILENAME = "price-model.joblib"
META_FILENAME = "price-model-meta.json"
EVAL_FILENAME = "price-eval.json"
EVAL_CANDIDATE_FILENAME = "price-eval-candidate.json"

ARTIFACT_VERSION = "4.0.0"
ITERATION_NUMBER = 4
ITERATION_DISCLOSURE = (
    "Iterasi 4 menambahkan fitur jarak ke kampus (nearest_campus dan dist_nearest_campus_km) "
    "pada dataset kos-saja yang sama dengan iterasi 3; v4 dipilih dari CV dan menggantikan v3 "
    "hanya bila CV R2 v4 > CV R2 v3; data uji sudah dibuka pada iterasi 1 sampai 3."
)
DEFAULT_SEED = 42
DEFAULT_CV_SPLITS = 5
DEFAULT_TEST_SIZE = 0.2
TARGET_R2_THRESHOLD = 0.80
DEFAULT_SUBDISTRICT_MIN_SUPPORT = 20
DEFAULT_PERMUTATION_REPEATS = 10
DEFAULT_TOP_IMPORTANCE_COUNT = 15

PRICE_BANDS: tuple[tuple[str, float, float | None], ...] = (
    ("< Rp750.000", 0.0, 750_000.0),
    ("Rp750.000 - < Rp1.250.000", 750_000.0, 1_250_000.0),
    ("Rp1.250.000 - < Rp2.000.000", 1_250_000.0, 2_000_000.0),
    (">= Rp2.000.000", 2_000_000.0, None),
)

TRACKED_PACKAGES: tuple[str, ...] = (
    "scikit-learn",
    "numpy",
    "scipy",
    "joblib",
    "pandas",
    "python-dateutil",
    "tzdata",
    "cloudpickle",
    "narwhals",
    "threadpoolctl",
)

STANDARD_LIMITATIONS: tuple[str, ...] = (
    "Hasil prediksi adalah perkiraan harga pasar sebagai bahan pertimbangan pemilik Kost Umik Susi, bukan harga resmi.",
    "Harga pada dataset (price_monthly) merupakan harga penawaran iklan di Mamikos, bukan harga transaksi akhir setelah negosiasi.",
    "Dataset hanya merekam satu waktu pengambilan (potret 12 November 2026) sehingga tidak menangkap perubahan musiman maupun inflasi.",
    "Bias platform: hanya mencakup iklan kost Surabaya di Mamikos; kost tradisional sekitar kampus yang tidak beriklan di platform tidak terwakili.",
    "Faktor kualitas non-terstruktur (kondisi fisik/foto kamar, kebersihan, lebar gang, reputasi pengelola) tidak tersedia sebagai fitur yang setara.",
    "Keterangan electricity_included didominasi nilai tidak_diketahui (~60,1% pada data bersih kos-saja); baris property_category=kontrakan telah dikeluarkan sejak tahap cakupan agar model khusus pasar kamar kost.",
    "Fitur kepadatan iklan 1 km memakai agregasi matriks grid spasial 0,0025 derajat (~278 m) agar artefak model bebas koordinat iklan individual, sehingga jarak tepi 1 km merupakan aproksimasi blok wilayah.",
    "Iterasi 4 menambahkan fitur jarak garis lurus ke 8 kampus Surabaya (nearest_campus dan dist_nearest_campus_km) pada dataset kos-saja yang sama dengan iterasi 3; v4 dipilih dari CV; data uji sudah dibuka pada iterasi 1 sampai 3.",
    "Syarat penggunaan (Terms of Service) Mamikos belum diperiksa (risiko diterima pemilik repo); dataset hanya untuk analisis internal dan tidak dipublikasikan ulang.",
)


@dataclass(frozen=True)
class CvOutcome:
    """Best CV metrics and hyperparameters for one model configuration, chosen solely on train."""

    spec: ModelConfigSpec
    best_params: dict[str, Any]
    cv_metrics: dict[str, dict[str, Any]]
    candidates_tried: int


@dataclass(frozen=True)
class TrainSelectionResult:
    """Locked selection output derived strictly from training folds (never touches test)."""

    by_config: dict[str, CvOutcome]
    selected_config: str
    selected_cv_r2_mean: float
    selected_cv_r2_std: float


def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute R2, MAE, MAPE (%), and RMSE on the original rupiah scale."""
    y_t = np.asarray(y_true, dtype=np.float64)
    y_p = np.asarray(y_pred, dtype=np.float64)
    r2 = float(r2_score(y_t, y_p))
    mae = float(mean_absolute_error(y_t, y_p))
    rmse = float(root_mean_squared_error(y_t, y_p))
    mape_pct = float(np.mean(np.abs((y_t - y_p) / y_t)) * 100.0)
    return {
        "r2": round(r2, 6),
        "mae": round(mae, 2),
        "mape_pct": round(mape_pct, 4),
        "rmse": round(rmse, 2),
    }


def _summarize_fold_metrics(fold_results: list[dict[str, float]]) -> dict[str, dict[str, Any]]:
    summary: dict[str, dict[str, Any]] = {}
    precision = {"r2": 6, "mae": 2, "mape_pct": 4, "rmse": 2}
    for key in ("r2", "mae", "mape_pct", "rmse"):
        vals = [row[key] for row in fold_results]
        digits = precision[key]
        summary[key] = {
            "mean": round(float(np.mean(vals)), digits),
            "std": round(float(np.std(vals, ddof=0)), digits),
            "folds": [round(float(v), digits) for v in vals],
        }
    return summary


def select_models_from_train(
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    groups_train: np.ndarray,
    *,
    categorical_cols: tuple[str, ...],
    numeric_cols: tuple[str, ...],
    binary_fac_cols: tuple[str, ...],
    seed: int = DEFAULT_SEED,
    cv_splits: int = DEFAULT_CV_SPLITS,
    specs: tuple[ModelConfigSpec, ...] | None = None,
    rf_estimators: int = 150,
    hgb_max_iter: int = 300,
    hgb_max_iter_cap: int | None = None,
) -> TrainSelectionResult:
    """Run GroupKFold CV and pick best hyperparameters and winning config strictly on train."""
    assert_no_forbidden_features(list(X_train.columns))
    model_specs = get_model_specs() if specs is None else specs
    gkf = GroupKFold(n_splits=cv_splits)
    folds = list(gkf.split(X_train, y_train, groups=groups_train))

    by_config: dict[str, CvOutcome] = {}
    for spec in model_specs:
        best_choice: tuple[tuple[float, float], dict[str, Any], dict[str, dict[str, Any]]] | None = None

        for params in spec.param_grid:
            fold_metrics: list[dict[str, float]] = []
            for fold_train_idx, fold_val_idx in folds:
                X_fold_tr = X_train.iloc[fold_train_idx]
                y_fold_tr = y_train[fold_train_idx]
                X_fold_val = X_train.iloc[fold_val_idx]
                y_fold_val = y_train[fold_val_idx]

                estimator = build_estimator(
                    spec,
                    params,
                    categorical_cols=categorical_cols,
                    numeric_cols=numeric_cols,
                    binary_fac_cols=binary_fac_cols,
                    seed=seed,
                    rf_estimators=rf_estimators,
                    hgb_max_iter=hgb_max_iter,
                    hgb_max_iter_cap=hgb_max_iter_cap,
                )
                estimator.fit(X_fold_tr, y_fold_tr)
                preds = estimator.predict(X_fold_val)
                fold_metrics.append(compute_regression_metrics(y_fold_val, preds))

            cv_summary = _summarize_fold_metrics(fold_metrics)
            # Rank strictly by higher CV R2 mean, tie-breaking by lower CV MAE mean.
            rank_key = (cv_summary["r2"]["mean"], -cv_summary["mae"]["mean"])
            if best_choice is None or rank_key > best_choice[0]:
                best_choice = (rank_key, dict(params), cv_summary)

        assert best_choice is not None
        by_config[spec.config_name] = CvOutcome(
            spec=spec,
            best_params=best_choice[1],
            cv_metrics=best_choice[2],
            candidates_tried=len(spec.param_grid),
        )

    winner_name = max(
        by_config.keys(),
        key=lambda name: (
            by_config[name].cv_metrics["r2"]["mean"],
            -by_config[name].cv_metrics["mae"]["mean"],
            name,
        ),
    )
    winner_cv = by_config[winner_name].cv_metrics["r2"]
    return TrainSelectionResult(
        by_config=by_config,
        selected_config=winner_name,
        selected_cv_r2_mean=float(winner_cv["mean"]),
        selected_cv_r2_std=float(winner_cv["std"]),
    )


def compute_error_by_price_band(y_true: np.ndarray, y_pred: np.ndarray) -> list[dict[str, Any]]:
    """Compute error breakdown across fixed monthly price ranges on the test set."""
    rows: list[dict[str, Any]] = []
    for label, lower, upper in PRICE_BANDS:
        if upper is None:
            mask = y_true >= lower
        else:
            mask = (y_true >= lower) & (y_true < upper)
        count = int(np.sum(mask))
        if count == 0:
            rows.append(
                {
                    "band": label,
                    "n": 0,
                    "mae": None,
                    "mape_pct": None,
                    "rmse": None,
                    "median_abs_error": None,
                    "bias": None,
                }
            )
            continue

        yt = y_true[mask]
        yp = y_pred[mask]
        abs_err = np.abs(yt - yp)
        rows.append(
            {
                "band": label,
                "n": count,
                "mae": round(float(np.mean(abs_err)), 2),
                "mape_pct": round(float(np.mean(abs_err / yt) * 100.0), 4),
                "rmse": round(float(root_mean_squared_error(yt, yp)), 2),
                "median_abs_error": round(float(np.median(abs_err)), 2),
                "bias": round(float(np.mean(yp - yt)), 2),
            }
        )
    return rows


def compute_error_by_subdistrict(
    subdistricts: pd.Series,
    y_true: np.ndarray,
    y_pred: np.ndarray,
    *,
    min_support: int = DEFAULT_SUBDISTRICT_MIN_SUPPORT,
) -> dict[str, Any]:
    """Compute test error per subdistrict for subdistricts with >= min_support test rows."""
    labels = [
        "__missing__" if pd.isna(v) or not str(v).strip() else str(v).strip()
        for v in subdistricts.tolist()
    ]
    indices_by_sub: dict[str, list[int]] = {}
    for idx, label in enumerate(labels):
        indices_by_sub.setdefault(label, []).append(idx)

    included: list[dict[str, Any]] = []
    excluded_count = 0
    excluded_rows = 0

    for sub, idxs in sorted(indices_by_sub.items()):
        if len(idxs) < min_support:
            excluded_count += 1
            excluded_rows += len(idxs)
            continue
        yt = y_true[idxs]
        yp = y_pred[idxs]
        abs_err = np.abs(yt - yp)
        has_variance = float(np.std(yt)) > 0.0
        entry: dict[str, Any] = {
            "subdistrict": sub,
            "n": len(idxs),
            "median_actual_price": round(float(np.median(yt)), 2),
            "mae": round(float(np.mean(abs_err)), 2),
            "mape_pct": round(float(np.mean(abs_err / yt) * 100.0), 4),
            "rmse": round(float(root_mean_squared_error(yt, yp)), 2),
            "r2": round(float(r2_score(yt, yp)), 6) if has_variance else None,
        }
        if not has_variance:
            entry["r2_note"] = "Varians harga aktual pada kecamatan ini 0 sehingga R2 tidak terdefinisi."
        included.append(entry)

    included.sort(key=lambda item: (-int(item["n"]), str(item["subdistrict"])))
    return {
        "min_support": int(min_support),
        "included_subdistricts_count": len(included),
        "excluded_below_min_support_count": excluded_count,
        "excluded_below_min_support_rows": excluded_rows,
        "subdistricts": included,
    }


def compute_feature_importance(
    estimator: BaseEstimator,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
    *,
    seed: int = DEFAULT_SEED,
    n_repeats: int = DEFAULT_PERMUTATION_REPEATS,
    top_k: int = DEFAULT_TOP_IMPORTANCE_COUNT,
) -> dict[str, Any]:
    """Compute post-lock permutation importance on raw feature columns of the held-out test set."""
    perm = permutation_importance(
        estimator,
        X_test,
        y_test,
        scoring="r2",
        n_repeats=n_repeats,
        random_state=seed,
        n_jobs=1,
    )
    ranked = [
        {
            "feature": col,
            "importance_mean": round(float(mean), 6),
            "importance_std": round(float(std), 6),
        }
        for col, mean, std in zip(
            X_test.columns.tolist(),
            perm.importances_mean.tolist(),
            perm.importances_std.tolist(),
            strict=True,
        )
    ]
    ranked.sort(key=lambda item: (-float(item["importance_mean"]), str(item["feature"])))
    room_bath_top = [
        item for item in ranked if str(item["feature"]).startswith(("fac_room_", "fac_bath_"))
    ][:top_k]
    share_park_near_top = [
        item for item in ranked if str(item["feature"]).startswith(("fac_share_", "fac_park_", "fac_near_"))
    ][:top_k]
    return {
        "method": "permutation_importance",
        "scoring": "r2",
        "n_repeats": int(n_repeats),
        "seed": int(seed),
        "computed_on": "locked_test_set_post_selection",
        "note": "Dihitung sekali pada data uji setelah model dikunci; tidak dipakai untuk seleksi fitur.",
        "total_features_evaluated": len(ranked),
        "top_features": ranked[:top_k],
        "top_by_group": {
            "room_bath": room_bath_top,
            "share_park_near": share_park_near_top,
        },
    }


class _FittedPostLocationEstimator(BaseEstimator, RegressorMixin):
    """Read-only wrapper around fitted (preprocessor -> model) for post-location permutation importance."""

    def __init__(self, sub_pipeline: Pipeline, is_log_target: bool = False) -> None:
        self.sub_pipeline = sub_pipeline
        self.is_log_target = is_log_target

    def fit(self, X: Any, y: Any = None) -> _FittedPostLocationEstimator:  # noqa: ARG002
        return self

    def predict(self, X: Any) -> np.ndarray:
        raw_preds = np.asarray(self.sub_pipeline.predict(X), dtype=np.float64)
        return np.exp(raw_preds) if self.is_log_target else raw_preds


def _extract_location_step(estimator: BaseEstimator) -> tuple[LocationFeatureTransformer | None, Pipeline | None, bool]:
    is_log = isinstance(estimator, TransformedTargetRegressor)
    inner = estimator.regressor_ if is_log else estimator
    if not isinstance(inner, Pipeline) or "location" not in inner.named_steps:
        return None, None, is_log
    loc_step = inner.named_steps["location"]
    if not isinstance(loc_step, LocationFeatureTransformer):
        return None, None, is_log
    sub_pipeline = Pipeline(
        steps=[
            ("preprocessor", inner.named_steps["preprocessor"]),
            ("model", inner.named_steps["model"]),
        ]
    )
    return loc_step, sub_pipeline, is_log


def compute_post_location_feature_importance(
    estimator: BaseEstimator,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
    *,
    seed: int = DEFAULT_SEED,
    n_repeats: int = DEFAULT_PERMUTATION_REPEATS,
    top_k: int = DEFAULT_TOP_IMPORTANCE_COUNT,
) -> dict[str, Any] | None:
    """Compute post-lock permutation importance on the 86 post-location features (PP12)."""
    loc_step, sub_pipeline, is_log = _extract_location_step(estimator)
    if loc_step is None or sub_pipeline is None:
        return None

    X_test_with_loc = loc_step.transform(X_test)
    wrapped = _FittedPostLocationEstimator(sub_pipeline=sub_pipeline, is_log_target=is_log)
    perm = permutation_importance(
        wrapped,
        X_test_with_loc,
        y_test,
        scoring="r2",
        n_repeats=n_repeats,
        random_state=seed,
        n_jobs=1,
    )
    ranked = [
        {
            "feature": col,
            "importance_mean": round(float(mean), 6),
            "importance_std": round(float(std), 6),
        }
        for col, mean, std in zip(
            X_test_with_loc.columns.tolist(),
            perm.importances_mean.tolist(),
            perm.importances_std.tolist(),
            strict=True,
        )
    ]
    ranked.sort(key=lambda item: (-float(item["importance_mean"]), str(item["feature"])))
    derived_scores = {
        entry["feature"]: entry
        for entry in ranked
        if entry["feature"] in (*DERIVED_LOCATION_FEATURES, "latitude", "longitude", "subdistrict")
    }
    return {
        "method": "permutation_importance_post_location",
        "scoring": "r2",
        "n_repeats": int(n_repeats),
        "seed": int(seed),
        "computed_on": "locked_test_set_post_selection",
        "note": (
            "Dihitung sekali pada data uji setelah transformasi lokasi (pasca-kunci) untuk melihat "
            "kontribusi terpisah latitude, longitude, dist_to_subdistrict_center_km, dan listing_density_1km."
        ),
        "total_features_evaluated": len(ranked),
        "location_features_summary": derived_scores,
        "top_features": ranked[:top_k],
    }


def _load_baseline_eval(baseline_eval_path: Path) -> dict[str, Any]:
    """Load and validate v1 baseline evaluation JSON before starting training (PP11)."""
    if not baseline_eval_path.exists() or not baseline_eval_path.is_file():
        raise PricePipelineError(
            f"Berkas evaluasi pembanding (--baseline-eval) tidak ditemukan: {baseline_eval_path.name}"
        )
    try:
        payload = json.loads(baseline_eval_path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        raise PricePipelineError(
            f"Gagal membaca JSON evaluasi pembanding ({baseline_eval_path.name}): {exc.__class__.__name__}."
        ) from exc

    selection = payload.get("selection")
    models = payload.get("models")
    if not isinstance(selection, dict) or not isinstance(models, dict):
        raise PricePipelineError("Struktur berkas evaluasi pembanding tidak valid (selection/models hilang).")

    selected_cfg = selection.get("selected_config")
    cv_r2 = selection.get("selected_cv_r2_mean")
    if not isinstance(selected_cfg, str) or not isinstance(cv_r2, (int, float)):
        raise PricePipelineError("Berkas evaluasi pembanding tidak memuat selected_config / selected_cv_r2_mean.")
    if selected_cfg not in models:
        raise PricePipelineError(f"Konfigurasi terpilih '{selected_cfg}' tidak ditemukan di models pembanding.")
    return payload


def collect_package_versions() -> dict[str, str]:
    versions: dict[str, str] = {}
    for pkg in TRACKED_PACKAGES:
        try:
            versions[pkg] = importlib.metadata.version(pkg)
        except importlib.metadata.PackageNotFoundError:
            versions[pkg] = "not_installed"
    return versions


def _write_json_deterministic(path: Path, payload: dict[str, Any]) -> None:
    text = json.dumps(payload, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    path.write_bytes(text.encode("utf-8"))


def run_pipeline(
    *,
    data_path: Path,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    baseline_eval_path: Path | None = None,
    seed: int = DEFAULT_SEED,
    test_size: float = DEFAULT_TEST_SIZE,
    cv_splits: int = DEFAULT_CV_SPLITS,
    subdistrict_min_support: int = DEFAULT_SUBDISTRICT_MIN_SUPPORT,
    permutation_repeats: int = DEFAULT_PERMUTATION_REPEATS,
    specs: tuple[ModelConfigSpec, ...] | None = None,
    rf_estimators: int = 150,
    hgb_max_iter: int = 300,
    hgb_max_iter_cap: int | None = None,
) -> dict[str, Any]:
    """Run the full deterministic price-prediction pipeline and persist artifacts."""
    random.seed(seed)
    np.random.seed(seed)

    baseline_eval: dict[str, Any] | None = None
    baseline_cv_r2_mean: float | None = None
    if baseline_eval_path is not None:
        baseline_eval = _load_baseline_eval(baseline_eval_path)
        baseline_cv_r2_mean = float(baseline_eval["selection"]["selected_cv_r2_mean"])

    dataset: PreparedDataset = load_and_split_dataset(
        data_path,
        seed=seed,
        test_size=test_size,
        min_cv_groups=cv_splits,
    )

    # Phase 1: Train-only CV and model selection (test set is NOT passed in)
    selection = select_models_from_train(
        dataset.X_train,
        dataset.y_train,
        dataset.groups_train,
        categorical_cols=dataset.categorical_cols,
        numeric_cols=dataset.numeric_cols,
        binary_fac_cols=dataset.binary_fac_cols,
        seed=seed,
        cv_splits=cv_splits,
        specs=specs,
        rf_estimators=rf_estimators,
        hgb_max_iter=hgb_max_iter,
        hgb_max_iter_cap=hgb_max_iter_cap,
    )

    # Lock replacement decision BEFORE opening test set (PP14: when baseline_eval_path is omitted,
    # e.g. scope change in Iteration 3, candidate replaces active model unconditionally without CV gate)
    replaces_active = (
        True
        if baseline_cv_r2_mean is None
        else bool(selection.selected_cv_r2_mean > baseline_cv_r2_mean)
    )
    replacement_basis = (
        "scope_change_no_cv_gate"
        if baseline_cv_r2_mean is None
        else "train_cv_r2_strictly_greater"
    )

    # Phase 2: Refit each locked configuration on 100% train and open test set ONCE
    models_report: dict[str, dict[str, Any]] = {}
    winner_estimator: BaseEstimator | None = None
    winner_test_preds: np.ndarray | None = None

    for config_name, outcome in selection.by_config.items():
        estimator = build_estimator(
            outcome.spec,
            outcome.best_params,
            categorical_cols=dataset.categorical_cols,
            numeric_cols=dataset.numeric_cols,
            binary_fac_cols=dataset.binary_fac_cols,
            seed=seed,
            rf_estimators=rf_estimators,
            hgb_max_iter=hgb_max_iter,
            hgb_max_iter_cap=hgb_max_iter_cap,
        )
        estimator.fit(dataset.X_train, dataset.y_train)
        test_preds = np.asarray(estimator.predict(dataset.X_test), dtype=np.float64)
        test_metrics = compute_regression_metrics(dataset.y_test, test_preds)

        models_report[config_name] = {
            "model_family": outcome.spec.model_family,
            "target_transform": outcome.spec.target_transform,
            "best_params": outcome.best_params,
            "candidates_tried": outcome.candidates_tried,
            "cv": outcome.cv_metrics,
            "test": test_metrics,
            "target_r2_met": bool(test_metrics["r2"] > TARGET_R2_THRESHOLD),
        }

        if config_name == selection.selected_config:
            winner_estimator = estimator
            winner_test_preds = test_preds

    assert winner_estimator is not None and winner_test_preds is not None

    error_by_price_band = compute_error_by_price_band(dataset.y_test, winner_test_preds)
    error_by_subdistrict = compute_error_by_subdistrict(
        dataset.X_test["subdistrict"],
        dataset.y_test,
        winner_test_preds,
        min_support=subdistrict_min_support,
    )
    perm_importance = compute_feature_importance(
        winner_estimator,
        dataset.X_test,
        dataset.y_test,
        seed=seed,
        n_repeats=permutation_repeats,
    )
    perm_importance_post_location = compute_post_location_feature_importance(
        winner_estimator,
        dataset.X_test,
        dataset.y_test,
        seed=seed,
        n_repeats=permutation_repeats,
    )

    loc_step, _, _ = _extract_location_step(winner_estimator)
    location_metadata = loc_step.aggregate_metadata() if loc_step is not None else None

    package_versions = collect_package_versions()
    winner_outcome = selection.by_config[selection.selected_config]
    winner_test_metrics = models_report[selection.selected_config]["test"]

    baseline_comparison: dict[str, Any] | None = None
    if baseline_eval is not None and baseline_eval_path is not None and baseline_cv_r2_mean is not None:
        base_sel = baseline_eval["selection"]
        base_cfg = str(base_sel["selected_config"])
        base_cv = baseline_eval["models"][base_cfg]["cv"]
        base_test = baseline_eval["models"][base_cfg]["test"]
        base_iter = int(baseline_eval.get("iteration", 1))
        cand_cv = winner_outcome.cv_metrics
        baseline_comparison = {
            "baseline_filename": baseline_eval_path.name,
            "baseline_iteration": base_iter,
            "rule": "Kandidat menggantikan model aktif hanya bila CV R2 rata-rata kandidat > CV R2 rata-rata pembanding pada dataset yang sama (dikunci sebelum data uji dibuka).",
            "baseline_selected_config": base_cfg,
            "baseline_cv": {
                "r2_mean": float(base_cv["r2"]["mean"]),
                "r2_std": float(base_cv["r2"]["std"]),
                "mae_mean": float(base_cv["mae"]["mean"]),
                "mape_pct_mean": float(base_cv["mape_pct"]["mean"]),
                "rmse_mean": float(base_cv["rmse"]["mean"]),
            },
            "baseline_test": {
                "r2": float(base_test["r2"]),
                "mae": float(base_test["mae"]),
                "mape_pct": float(base_test["mape_pct"]),
                "rmse": float(base_test["rmse"]),
            },
            "candidate_selected_config": selection.selected_config,
            "candidate_cv": {
                "r2_mean": float(cand_cv["r2"]["mean"]),
                "r2_std": float(cand_cv["r2"]["std"]),
                "mae_mean": float(cand_cv["mae"]["mean"]),
                "mape_pct_mean": float(cand_cv["mape_pct"]["mean"]),
                "rmse_mean": float(cand_cv["rmse"]["mean"]),
            },
            "candidate_test": {
                "r2": float(winner_test_metrics["r2"]),
                "mae": float(winner_test_metrics["mae"]),
                "mape_pct": float(winner_test_metrics["mape_pct"]),
                "rmse": float(winner_test_metrics["rmse"]),
            },
            "cv_r2_delta": round(float(selection.selected_cv_r2_mean - baseline_cv_r2_mean), 6),
            "test_r2_delta": round(float(winner_test_metrics["r2"] - float(base_test["r2"])), 6),
            "replaces_active": replaces_active,
            "active_model_iteration": ITERATION_NUMBER if replaces_active else base_iter,
        }

    dataset_summary = {
        "source_filename": dataset.source_filename,
        "sha256": dataset.sha256,
        "scraped_at_min": dataset.scraped_at_min,
        "scraped_at_max": dataset.scraped_at_max,
        "target_column": TARGET_COLUMN,
        "grouping_rule": GROUPING_RULE_DESCRIPTION,
        "split_ratio": {"train": round(1.0 - test_size, 4), "test": round(test_size, 4)},
        "cv_splits": int(cv_splits),
        "row_counts": dataset.row_counts,
        "group_counts": dataset.group_counts,
        "train_price_quantiles": dataset.train_price_quantiles,
        "feature_counts": {
            "total_input": len(dataset.feature_cols),
            "total_with_derived_location": len(dataset.feature_cols) + len(DERIVED_LOCATION_FEATURES),
            "categorical": len(dataset.categorical_cols),
            "numeric_input": len(dataset.numeric_cols),
            "derived_location": len(DERIVED_LOCATION_FEATURES),
            "binary_fac": len(dataset.binary_fac_cols),
        },
        "leakage_check": {
            "overlapping_groups": dataset.group_counts["overlapping_groups"],
            "forbidden_columns_verified": True,
            "test_used_for_selection": False,
            "location_features_fit_inside_folds": True,
            "individual_coordinates_stored_in_artifact": False,
            "kontrakan_excluded": True,
            "kontrakan_in_train": dataset.row_counts["kontrakan_in_train"],
            "kontrakan_in_test": dataset.row_counts["kontrakan_in_test"],
        },
    }

    meta_payload: dict[str, Any] = {
        "artifact_version": ARTIFACT_VERSION,
        "iteration": ITERATION_NUMBER,
        "seed": int(seed),
        "python_version": platform.python_version(),
        "package_versions": package_versions,
        "dataset": {
            "source_filename": dataset.source_filename,
            "sha256": dataset.sha256,
            "scraped_at_min": dataset.scraped_at_min,
            "scraped_at_max": dataset.scraped_at_max,
            "row_counts": dataset.row_counts,
            "group_counts": dataset.group_counts,
        },
        "target_column": TARGET_COLUMN,
        "grouping_rule": GROUPING_RULE_DESCRIPTION,
        "selected_model": {
            "config_name": selection.selected_config,
            "model_family": winner_outcome.spec.model_family,
            "target_transform": winner_outcome.spec.target_transform,
            "best_params": winner_outcome.best_params,
            "selection_basis": "train_group_kfold_cv_r2_rupiah",
            "cv_r2_mean": selection.selected_cv_r2_mean,
            "cv_r2_std": selection.selected_cv_r2_std,
            "cv_mape_pct_mean": float(winner_outcome.cv_metrics["mape_pct"]["mean"]),
            "test_r2": winner_test_metrics["r2"],
        },
        "feature_columns": {
            "all": list(dataset.feature_cols),
            "categorical": list(dataset.categorical_cols),
            "numeric": list(dataset.numeric_cols),
            "derived_location": list(DERIVED_LOCATION_FEATURES),
            "binary_fac": list(dataset.binary_fac_cols),
        },
        "location_transformer": location_metadata,
        "forbidden_columns_verified": True,
    }

    eval_payload: dict[str, Any] = {
        "artifact_version": ARTIFACT_VERSION,
        "iteration": ITERATION_NUMBER,
        "iteration_disclosure": ITERATION_DISCLOSURE,
        "seed": int(seed),
        "target_r2_threshold": TARGET_R2_THRESHOLD,
        "baseline_comparison": baseline_comparison,
        "dataset": dataset_summary,
        "selection": {
            "selected_config": selection.selected_config,
            "selected_model_family": winner_outcome.spec.model_family,
            "selected_target_transform": winner_outcome.spec.target_transform,
            "selected_best_params": winner_outcome.best_params,
            "selection_basis": "train_group_kfold_cv_r2_rupiah",
            "selected_cv_r2_mean": selection.selected_cv_r2_mean,
            "selected_cv_r2_std": selection.selected_cv_r2_std,
            "selected_test_r2": winner_test_metrics["r2"],
            "selected_test_mae": winner_test_metrics["mae"],
            "selected_test_mape_pct": winner_test_metrics["mape_pct"],
            "selected_test_rmse": winner_test_metrics["rmse"],
            "target_r2_met": bool(winner_test_metrics["r2"] > TARGET_R2_THRESHOLD),
            "replaces_active": replaces_active,
            "replacement_basis": replacement_basis,
        },
        "location_transformer": location_metadata,
        "models": models_report,
        "error_by_price_band": error_by_price_band,
        "error_by_subdistrict": error_by_subdistrict,
        "permutation_importance": perm_importance,
        "permutation_importance_post_location": perm_importance_post_location,
        "limitations": list(STANDARD_LIMITATIONS),
        "package_versions": package_versions,
    }

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    if replaces_active:
        joblib.dump(winner_estimator, artifacts_dir / MODEL_FILENAME, compress=3)
        _write_json_deterministic(artifacts_dir / META_FILENAME, meta_payload)
        _write_json_deterministic(artifacts_dir / EVAL_FILENAME, eval_payload)
    else:
        # Preserve active artifacts untouched (and never overwrite archived v1/v2 evals).
        _write_json_deterministic(artifacts_dir / EVAL_CANDIDATE_FILENAME, eval_payload)
    return eval_payload
