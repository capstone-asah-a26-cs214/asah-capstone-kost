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
from sklearn.base import BaseEstimator
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import GroupKFold

from pipelines.price_prediction.data import (
    GROUPING_RULE_DESCRIPTION,
    PreparedDataset,
    load_and_split_dataset,
)
from pipelines.price_prediction.models import (
    ModelConfigSpec,
    build_estimator,
    get_model_specs,
)
from pipelines.price_prediction.schema import (
    TARGET_COLUMN,
    assert_no_forbidden_features,
)

ML_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ARTIFACTS_DIR = ML_ROOT / "artifacts"

MODEL_FILENAME = "price-model.joblib"
META_FILENAME = "price-model-meta.json"
EVAL_FILENAME = "price-eval.json"

ARTIFACT_VERSION = "1.0.0"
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
    "Keterangan electricity_included didominasi nilai tidak_diketahui (~60,5% pada data bersih), dan sebagian kecil baris (~88 baris) berlabel kontrakan.",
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
    return {
        "method": "permutation_importance",
        "scoring": "r2",
        "n_repeats": int(n_repeats),
        "seed": int(seed),
        "computed_on": "locked_test_set_post_selection",
        "note": "Dihitung sekali pada data uji setelah model dikunci; tidak dipakai untuk seleksi fitur.",
        "total_features_evaluated": len(ranked),
        "top_features": ranked[:top_k],
    }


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
    seed: int = DEFAULT_SEED,
    test_size: float = DEFAULT_TEST_SIZE,
    cv_splits: int = DEFAULT_CV_SPLITS,
    subdistrict_min_support: int = DEFAULT_SUBDISTRICT_MIN_SUPPORT,
    permutation_repeats: int = DEFAULT_PERMUTATION_REPEATS,
    specs: tuple[ModelConfigSpec, ...] | None = None,
    rf_estimators: int = 150,
    hgb_max_iter: int = 300,
) -> dict[str, Any]:
    """Run the full deterministic price-prediction pipeline and persist artifacts."""
    random.seed(seed)
    np.random.seed(seed)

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

    package_versions = collect_package_versions()
    winner_outcome = selection.by_config[selection.selected_config]
    winner_test_metrics = models_report[selection.selected_config]["test"]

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
            "total": len(dataset.feature_cols),
            "categorical": len(dataset.categorical_cols),
            "numeric": len(dataset.numeric_cols),
            "binary_fac": len(dataset.binary_fac_cols),
        },
        "leakage_check": {
            "overlapping_groups": dataset.group_counts["overlapping_groups"],
            "forbidden_columns_verified": True,
            "test_used_for_selection": False,
        },
    }

    meta_payload: dict[str, Any] = {
        "artifact_version": ARTIFACT_VERSION,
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
            "test_r2": winner_test_metrics["r2"],
        },
        "feature_columns": {
            "all": list(dataset.feature_cols),
            "categorical": list(dataset.categorical_cols),
            "numeric": list(dataset.numeric_cols),
            "binary_fac": list(dataset.binary_fac_cols),
        },
        "forbidden_columns_verified": True,
    }

    eval_payload: dict[str, Any] = {
        "artifact_version": ARTIFACT_VERSION,
        "seed": int(seed),
        "target_r2_threshold": TARGET_R2_THRESHOLD,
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
        },
        "models": models_report,
        "error_by_price_band": error_by_price_band,
        "error_by_subdistrict": error_by_subdistrict,
        "permutation_importance": perm_importance,
        "limitations": list(STANDARD_LIMITATIONS),
        "package_versions": package_versions,
    }

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(winner_estimator, artifacts_dir / MODEL_FILENAME, compress=3)
    _write_json_deterministic(artifacts_dir / META_FILENAME, meta_payload)
    _write_json_deterministic(artifacts_dir / EVAL_FILENAME, eval_payload)
    return eval_payload
