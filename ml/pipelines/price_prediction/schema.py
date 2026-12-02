"""Feature allowlist, forbidden-column guard, and schema constants for price-prediction."""

from __future__ import annotations

from collections.abc import Iterable, Sequence

TARGET_COLUMN = "price_monthly"
ENV_DATA_PATH = "PRICE_DATA_PATH"
PROPERTY_CATEGORY_COLUMN = "property_category"
EXCLUDED_PROPERTY_CATEGORIES: frozenset[str] = frozenset({"kontrakan"})

FILTER_FLAG_COLUMNS: tuple[str, ...] = (
    "flag_price_any",
    "flag_size_invalid",
    "flag_coord_invalid",
)

GROUPING_COLUMNS: tuple[str, ...] = (
    "subdistrict",
    "latitude",
    "longitude",
)

CORE_CATEGORICAL_FEATURES: tuple[str, ...] = (
    "subdistrict",
    "gender",
    "electricity_included",
    "nearest_campus",
)

CORE_NUMERIC_FEATURES: tuple[str, ...] = (
    "size_m2",
    "facility_total",
    "latitude",
    "longitude",
    "dist_nearest_campus_km",
)

# Derived numeric features created inside the sklearn Pipeline strictly from fit folds (PP9).
DERIVED_LOCATION_FEATURES: tuple[str, ...] = (
    "dist_to_subdistrict_center_km",
    "listing_density_1km",
)

CORE_FEATURES: tuple[str, ...] = CORE_CATEGORICAL_FEATURES + CORE_NUMERIC_FEATURES
FAC_FEATURE_PREFIX = "fac_"

REQUIRED_INPUT_COLUMNS: tuple[str, ...] = (
    TARGET_COLUMN,
    PROPERTY_CATEGORY_COLUMN,
    *FILTER_FLAG_COLUMNS,
    "latitude",
    "longitude",
    *CORE_FEATURES,
)

# Columns explicitly forbidden from entering model features due to target leakage
# or unavailability for Kost Umik Susi rooms (design.md PP3, R4.2).
FORBIDDEN_COLUMNS: frozenset[str] = frozenset(
    {
        # Target & other prices / price derivatives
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
        # Other period offers
        "offers_yearly",
        "offers_quarterly",
        "offers_weekly",
        "offers_daily",
        "offers_semiannual",
        # Platform / engagement metrics not available for Kost Umik Susi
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
        # Identifiers, raw listing text, and scraping metadata
        "url",
        "listing_id",
        "room_title",
        "scraped_at",
        "property_group",
        "kost_type",
        "room_type_clean",
        # Quality flags
        "flag_price_any",
        "flag_size_invalid",
        "flag_coord_invalid",
        "flag_coord_far_from_subdistrict",
        "flag_price_out_of_range",
        "flag_price_per_m2_extreme",
        "flag_price_title_mismatch",
    }
)

FORBIDDEN_PREFIXES: tuple[str, ...] = (
    "offers_",
    "price_",
    "flag_",
)


class PricePipelineError(ValueError):
    """Raised when input data, path, schema, or anti-leakage checks fail."""


def is_allowed_feature_column(column: str) -> bool:
    """Return True only if column belongs to the strict Kost Umik Susi allowlist."""
    if column in CORE_FEATURES:
        return True
    return column.startswith(FAC_FEATURE_PREFIX) and len(column) > len(FAC_FEATURE_PREFIX)


def assert_no_forbidden_features(feature_columns: Sequence[str]) -> None:
    """Reject any forbidden, leaky, prefixed, duplicate, or non-allowlisted feature."""
    if not feature_columns:
        raise PricePipelineError("Daftar fitur kosong; minimal fitur inti wajib tersedia.")

    seen: set[str] = set()
    duplicates: list[str] = []
    forbidden_hits: list[str] = []
    unallowed_hits: list[str] = []

    for col in feature_columns:
        if col in seen:
            duplicates.append(col)
        seen.add(col)

        lowered = col.strip().lower()
        if (
            col in FORBIDDEN_COLUMNS
            or lowered in FORBIDDEN_COLUMNS
            or any(lowered.startswith(prefix) for prefix in FORBIDDEN_PREFIXES)
        ):
            forbidden_hits.append(col)
            continue

        if not is_allowed_feature_column(col):
            unallowed_hits.append(col)

    if duplicates:
        raise PricePipelineError(f"Kolom fitur duplikat terdeteksi: {sorted(set(duplicates))}")
    if forbidden_hits:
        raise PricePipelineError(
            "Kolom terlarang (bocor target atau tidak tersedia untuk Kost Umik Susi) "
            f"ditemukan di daftar fitur: {sorted(set(forbidden_hits))}"
        )
    if unallowed_hits:
        raise PricePipelineError(
            f"Kolom di luar daftar izin fitur Kost Umik Susi terdeteksi: {sorted(set(unallowed_hits))}"
        )


def resolve_feature_columns(available_columns: Iterable[str]) -> tuple[list[str], list[str], list[str]]:
    """Select and validate the exact feature columns from the dataset header.

    Returns (categorical_cols, numeric_cols, binary_fac_cols) in deterministic order.
    """
    available_set = set(available_columns)
    missing_core = [col for col in CORE_FEATURES if col not in available_set]
    if missing_core:
        raise PricePipelineError(
            f"Kolom fitur inti wajib tidak ditemukan di dataset: {missing_core}"
        )

    binary_fac_cols = sorted(
        col for col in available_set if col.startswith(FAC_FEATURE_PREFIX) and len(col) > len(FAC_FEATURE_PREFIX)
    )
    if not binary_fac_cols:
        raise PricePipelineError(
            "Dataset tidak memuat satu pun kolom fasilitas biner berawalan 'fac_'."
        )

    categorical_cols = list(CORE_CATEGORICAL_FEATURES)
    numeric_cols = list(CORE_NUMERIC_FEATURES)
    all_features = categorical_cols + numeric_cols + binary_fac_cols
    assert_no_forbidden_features(all_features)
    return categorical_cols, numeric_cols, binary_fac_cols
