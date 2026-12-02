"""External CSV loading, staged row filtering, anti-leakage group_id, and 80/20 group split."""

from __future__ import annotations

import hashlib
import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit

from pipelines.price_prediction.schema import (
    CORE_CATEGORICAL_FEATURES,
    CORE_NUMERIC_FEATURES,
    ENV_DATA_PATH,
    EXCLUDED_PROPERTY_CATEGORIES,
    FILTER_FLAG_COLUMNS,
    PROPERTY_CATEGORY_COLUMN,
    REQUIRED_INPUT_COLUMNS,
    TARGET_COLUMN,
    PricePipelineError,
    resolve_feature_columns,
)

GROUPING_RULE_DESCRIPTION = "subdistrict_norm|round(latitude,4)|round(longitude,4)"
_WHITESPACE_RE = re.compile(r"\s+")
_TRUTHY_STRINGS = frozenset({"true", "1", "yes", "y", "t"})


@dataclass(frozen=True)
class PreparedDataset:
    """Validated, filtered, and group-split dataset ready for train-only CV and locked test evaluation."""

    source_filename: str
    sha256: str
    scraped_at_min: str | None
    scraped_at_max: str | None
    categorical_cols: tuple[str, ...]
    numeric_cols: tuple[str, ...]
    binary_fac_cols: tuple[str, ...]
    feature_cols: tuple[str, ...]
    row_counts: dict[str, int]
    group_counts: dict[str, int]
    train_price_quantiles: dict[str, float]
    X_train: pd.DataFrame
    y_train: np.ndarray
    groups_train: np.ndarray
    X_test: pd.DataFrame
    y_test: np.ndarray
    groups_test: np.ndarray


def resolve_data_path(
    cli_data: Path | str | None,
    environ: Mapping[str, str] | None = None,
) -> Path:
    """Resolve external CSV path from --data or PRICE_DATA_PATH (never defaults into the repo)."""
    env = os.environ if environ is None else environ
    raw_value: str | None = None
    source_label = ""

    if cli_data is not None and str(cli_data).strip():
        raw_value = str(cli_data).strip()
        source_label = "--data"
    else:
        env_value = env.get(ENV_DATA_PATH, "").strip()
        if env_value:
            raw_value = env_value
            source_label = ENV_DATA_PATH

    if not raw_value:
        raise PricePipelineError(
            "Path dataset harga belum ditentukan. Berikan argumen --data <path-csv> "
            f"atau isi variabel lingkungan {ENV_DATA_PATH} (tidak ada path bawaan ke dalam repo)."
        )

    path = Path(raw_value)
    if not path.exists():
        raise PricePipelineError(
            f"Berkas dataset dari {source_label} tidak ditemukan: {path.name}. "
            "Periksa kembali path berkas eksternal."
        )
    if not path.is_file():
        raise PricePipelineError(
            f"Path dataset dari {source_label} bukan berkas biasa: {path.name}."
        )
    return path


def compute_sha256(path: Path) -> str:
    """Compute hex SHA-256 of a file using streaming reads."""
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _parse_flag_series(series: pd.Series) -> np.ndarray:
    """Convert a CSV flag column (bool/int/string) to a boolean mask."""
    result = np.zeros(len(series), dtype=bool)
    for idx, value in enumerate(series.tolist()):
        if value is None or (isinstance(value, float) and np.isnan(value)):
            result[idx] = False
        elif isinstance(value, (bool, np.bool_)):
            result[idx] = bool(value)
        elif isinstance(value, (int, np.integer)):
            result[idx] = int(value) != 0
        elif isinstance(value, (float, np.floating)):
            result[idx] = bool(value != 0.0)
        else:
            result[idx] = str(value).strip().lower() in _TRUTHY_STRINGS
    return result


def _normalize_text(value: Any) -> str:
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return ""
    text = str(value).strip()
    if not text or text.lower() == "nan":
        return ""
    return _WHITESPACE_RE.sub(" ", text)


def _normalize_categorical_column(series: pd.Series, *, is_gender: bool = False) -> pd.Series:
    """Normalize categorical text/code values into an object Series (np.nan for missing)."""
    out: list[Any] = []
    for value in series.tolist():
        if value is None or (isinstance(value, float) and np.isnan(value)) or pd.isna(value):
            out.append(np.nan)
            continue
        if is_gender and isinstance(value, (int, np.integer)):
            out.append(str(int(value)))
            continue
        if is_gender and isinstance(value, (float, np.floating)) and float(value).is_integer():
            out.append(str(int(value)))
            continue
        text = _normalize_text(value)
        if not text:
            out.append(np.nan)
        elif is_gender and text.endswith(".0") and text[:-2].isdigit():
            out.append(text[:-2])
        else:
            out.append(text)
    return pd.Series(out, dtype=object)


def is_excluded_property_category(series: pd.Series) -> np.ndarray:
    """Return boolean mask for rows outside boarding-house scope (e.g. property_category == kontrakan)."""
    return np.asarray(
        [_normalize_text(v).casefold() in EXCLUDED_PROPERTY_CATEGORIES for v in series.tolist()],
        dtype=bool,
    )


def build_group_ids(df: pd.DataFrame) -> np.ndarray:
    """Build deterministic anti-leakage group_id per kost property (PP1).

    Format: "<subdistrict_norm>|<lat:.4f>|<lon:.4f>"
    """
    subdistricts = [_normalize_text(v).casefold() for v in df["subdistrict"].tolist()]
    lats = pd.to_numeric(df["latitude"], errors="coerce").to_numpy(dtype=np.float64)
    lons = pd.to_numeric(df["longitude"], errors="coerce").to_numpy(dtype=np.float64)
    groups = [
        f"{sub}|{lat:.4f}|{lon:.4f}"
        for sub, lat, lon in zip(subdistricts, lats, lons, strict=True)
    ]
    return np.asarray(groups, dtype=object)


def load_and_split_dataset(
    data_path: Path,
    *,
    seed: int = 42,
    test_size: float = 0.2,
    min_cv_groups: int = 5,
) -> PreparedDataset:
    """Load CSV, apply staged quality filters, construct group_id, and split 80/20 by group_id."""
    if not data_path.exists() or not data_path.is_file():
        raise PricePipelineError(f"Berkas dataset tidak ditemukan atau bukan berkas: {data_path.name}")

    sha256 = compute_sha256(data_path)
    try:
        raw_df = pd.read_csv(data_path, encoding="utf-8-sig", low_memory=False)
    except Exception as exc:  # noqa: BLE001
        raise PricePipelineError(
            f"Gagal membaca berkas CSV ({data_path.name}): {exc.__class__.__name__}."
        ) from exc

    if raw_df.empty:
        raise PricePipelineError("Berkas CSV kosong (0 baris).")

    missing_required = [col for col in REQUIRED_INPUT_COLUMNS if col not in raw_df.columns]
    if missing_required:
        raise PricePipelineError(
            f"Kolom wajib tidak lengkap di berkas CSV: {missing_required}"
        )

    categorical_cols, numeric_cols, binary_fac_cols = resolve_feature_columns(raw_df.columns)
    feature_cols = categorical_cols + numeric_cols + binary_fac_cols

    scraped_at_min: str | None = None
    scraped_at_max: str | None = None
    if "scraped_at" in raw_df.columns:
        scraped_values = sorted(
            text for text in (_normalize_text(v) for v in raw_df["scraped_at"].tolist()) if text
        )
        if scraped_values:
            scraped_at_min = scraped_values[0]
            scraped_at_max = scraped_values[-1]

    raw_rows = int(len(raw_df))

    # Stage 1 (PP13): scope filter — exclude whole-house rentals (property_category = kontrakan) before splitting
    kontrakan_mask = is_excluded_property_category(raw_df[PROPERTY_CATEGORY_COLUMN])
    dropped_kontrakan = int(np.sum(kontrakan_mask))
    df_in_scope = raw_df.loc[~kontrakan_mask].reset_index(drop=True)
    after_scope_filter_rows = int(len(df_in_scope))

    if after_scope_filter_rows == 0:
        raise PricePipelineError(
            "Seluruh baris pada berkas CSV termasuk kategori terlarang (kontrakan); tidak ada iklan kamar kost tersisa."
        )

    # Stage 2: valid positive finite monthly price
    prices = pd.to_numeric(df_in_scope[TARGET_COLUMN], errors="coerce").to_numpy(dtype=np.float64)
    valid_price_mask = np.isfinite(prices) & (prices > 0.0)
    dropped_invalid_price = int(np.sum(~valid_price_mask))
    df_price_valid = df_in_scope.loc[valid_price_mask].reset_index(drop=True)
    after_valid_price_rows = int(len(df_price_valid))

    # Stage 3: quality flags + finite coordinates for group_id
    flag_masks = {flag: _parse_flag_series(df_price_valid[flag]) for flag in FILTER_FLAG_COLUMNS}
    lats = pd.to_numeric(df_price_valid["latitude"], errors="coerce").to_numpy(dtype=np.float64)
    lons = pd.to_numeric(df_price_valid["longitude"], errors="coerce").to_numpy(dtype=np.float64)
    missing_coord_mask = ~(np.isfinite(lats) & np.isfinite(lons))

    drop_quality_mask = (
        flag_masks["flag_price_any"]
        | flag_masks["flag_size_invalid"]
        | flag_masks["flag_coord_invalid"]
        | missing_coord_mask
    )
    dropped_quality_union = int(np.sum(drop_quality_mask))
    clean_df = df_price_valid.loc[~drop_quality_mask].reset_index(drop=True)
    valid_rows = int(len(clean_df))

    if valid_rows == 0:
        raise PricePipelineError(
            "Seluruh baris gugur pada tahap penyaringan cakupan/harga/flag; tidak ada data tersisa untuk pelatihan."
        )

    # Defensive verification: zero excluded property_category rows survive into train or test
    clean_kontrakan_mask = is_excluded_property_category(clean_df[PROPERTY_CATEGORY_COLUMN])
    if bool(np.any(clean_kontrakan_mask)):
        raise PricePipelineError(
            "Verifikasi gagal: masih terdapat baris property_category=kontrakan sesudah penyaringan."
        )

    # Extract normalized feature frame (ONLY allowlisted features) and target
    X_dict: dict[str, pd.Series] = {}
    for col in CORE_CATEGORICAL_FEATURES:
        X_dict[col] = _normalize_categorical_column(clean_df[col], is_gender=(col == "gender"))
    for col in CORE_NUMERIC_FEATURES:
        X_dict[col] = pd.to_numeric(clean_df[col], errors="coerce").astype(np.float64)
    for col in binary_fac_cols:
        X_dict[col] = pd.to_numeric(clean_df[col], errors="coerce").astype(np.float64)

    X_all = pd.DataFrame(X_dict, columns=feature_cols)
    y_all = pd.to_numeric(clean_df[TARGET_COLUMN], errors="coerce").to_numpy(dtype=np.float64)
    groups_all = build_group_ids(clean_df)

    total_groups = int(len(set(groups_all.tolist())))
    min_total_groups = min_cv_groups + 1
    if total_groups < min_total_groups:
        raise PricePipelineError(
            f"Jumlah grup properti unik ({total_groups}) terlalu sedikit untuk split 80/20 "
            f"dan GroupKFold {min_cv_groups} lipatan (minimal {min_total_groups} grup)."
        )

    splitter = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=seed)
    train_idx, test_idx = next(splitter.split(X_all, y_all, groups=groups_all))

    X_train = X_all.iloc[train_idx].reset_index(drop=True)
    y_train = y_all[train_idx].copy()
    groups_train = groups_all[train_idx].copy()

    X_test = X_all.iloc[test_idx].reset_index(drop=True)
    y_test = y_all[test_idx].copy()
    groups_test = groups_all[test_idx].copy()

    train_group_set = set(groups_train.tolist())
    test_group_set = set(groups_test.tolist())
    overlapping_groups = len(train_group_set & test_group_set)
    if overlapping_groups != 0:
        raise PricePipelineError(
            f"Terdeteksi kebocoran group_id antara data latih dan uji ({overlapping_groups} grup)."
        )

    if len(train_group_set) < min_cv_groups:
        raise PricePipelineError(
            f"Jumlah grup data latih ({len(train_group_set)}) kurang dari {min_cv_groups} lipatan CV."
        )

    # Compute price quantiles strictly on train split only (never on test)
    quantiles = np.percentile(y_train, [0, 5, 25, 50, 75, 95, 99, 100])
    train_price_quantiles = {
        "min": round(float(quantiles[0]), 2),
        "p05": round(float(quantiles[1]), 2),
        "p25": round(float(quantiles[2]), 2),
        "median": round(float(quantiles[3]), 2),
        "p75": round(float(quantiles[4]), 2),
        "p95": round(float(quantiles[5]), 2),
        "p99": round(float(quantiles[6]), 2),
        "max": round(float(quantiles[7]), 2),
    }

    kontrakan_in_train = int(np.sum(clean_kontrakan_mask[train_idx]))
    kontrakan_in_test = int(np.sum(clean_kontrakan_mask[test_idx]))
    if kontrakan_in_train != 0 or kontrakan_in_test != 0:
        raise PricePipelineError(
            f"Terdeteksi baris kontrakan pada pembagian data (latih={kontrakan_in_train}, uji={kontrakan_in_test})."
        )

    row_counts = {
        "raw_rows": raw_rows,
        "dropped_kontrakan": dropped_kontrakan,
        "after_scope_filter_rows": after_scope_filter_rows,
        "dropped_invalid_price": dropped_invalid_price,
        "after_valid_price_rows": after_valid_price_rows,
        "flagged_flag_price_any": int(np.sum(flag_masks["flag_price_any"])),
        "flagged_flag_size_invalid": int(np.sum(flag_masks["flag_size_invalid"])),
        "flagged_flag_coord_invalid": int(np.sum(flag_masks["flag_coord_invalid"])),
        "flagged_missing_coord": int(np.sum(missing_coord_mask)),
        "dropped_quality_flags_union": dropped_quality_union,
        "valid_rows": valid_rows,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "kontrakan_in_train": kontrakan_in_train,
        "kontrakan_in_test": kontrakan_in_test,
    }
    group_counts = {
        "total_groups": total_groups,
        "train_groups": int(len(train_group_set)),
        "test_groups": int(len(test_group_set)),
        "overlapping_groups": int(overlapping_groups),
    }

    return PreparedDataset(
        source_filename=data_path.name,
        sha256=sha256,
        scraped_at_min=scraped_at_min,
        scraped_at_max=scraped_at_max,
        categorical_cols=tuple(categorical_cols),
        numeric_cols=tuple(numeric_cols),
        binary_fac_cols=tuple(binary_fac_cols),
        feature_cols=tuple(feature_cols),
        row_counts=row_counts,
        group_counts=group_counts,
        train_price_quantiles=train_price_quantiles,
        X_train=X_train,
        y_train=y_train,
        groups_train=groups_train,
        X_test=X_test,
        y_test=y_test,
        groups_test=groups_test,
    )
