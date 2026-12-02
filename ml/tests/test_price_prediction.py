"""Synthetic-data pytest suite for the offline price-prediction pipeline (spec price-prediction).

All data in this file is generated synthetically in tmp_path (never copied from
the external Mamikos dataset).
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from sklearn.compose import TransformedTargetRegressor
from sklearn.pipeline import Pipeline

from pipelines.price_prediction.data import build_group_ids, load_and_split_dataset, resolve_data_path
from pipelines.price_prediction.location import LocationFeatureTransformer, haversine_km
from pipelines.price_prediction.models import get_model_specs
from pipelines.price_prediction.schema import (
    CORE_FEATURES,
    DERIVED_LOCATION_FEATURES,
    FORBIDDEN_COLUMNS,
    PricePipelineError,
    assert_no_forbidden_features,
    resolve_feature_columns,
)
from pipelines.price_prediction.training import (
    EVAL_CANDIDATE_FILENAME,
    EVAL_FILENAME,
    META_FILENAME,
    MODEL_FILENAME,
    run_pipeline,
)
from tests.support.server import ML_ROOT, clean_env

SYNTHETIC_FAC_COLS: tuple[str, ...] = (
    "fac_room_ac",
    "fac_room_kasur",
    "fac_room_lemari_storage",
    "fac_bath_k_mandi_dalam",
    "fac_share_wifi",
    "fac_park_parkir_motor",
    "fac_near_kampus_sekolah",
)


def _generate_synthetic_csv(
    path: Path,
    *,
    n_groups: int = 40,
    rows_per_group: int = 3,
    include_invalid_rows: bool = False,
    include_kontrakan_rows: bool = False,
    seed: int = 123,
) -> Path:
    """Create a small deterministic synthetic CSV including all forbidden columns and flags."""
    rng = np.random.default_rng(seed)
    subdistricts = ["Rungkut", "Sukolilo", "Gubeng", "Wonokromo"]
    sub_base = {"Rungkut": 750_000, "Sukolilo": 950_000, "Gubeng": 1_100_000, "Wonokromo": 850_000}
    campuses = ["UPN_Veteran", "ITS", "UNAIR_B", "UNESA_Ketintang"]
    elec_choices = ["termasuk", "tidak", "tidak_diketahui"]
    genders = [0, 1, 2]

    records: list[dict[str, object]] = []
    idx = 0
    for g in range(n_groups):
        sub = subdistricts[g % len(subdistricts)]
        campus = campuses[g % len(campuses)]
        dist_campus = round(0.4 + (g % 8) * 0.65, 3)
        # Distinct 4-decimal coordinate per group; rooms in the same group differ only at 5th decimal
        base_lat = round(-7.25 - (g // 10) * 0.02 - (g % 10) * 0.0015, 4)
        base_lon = round(112.70 + (g % 10) * 0.0020, 4)
        wifi = int(rng.integers(0, 2))
        motor = 1
        near_campus = int(rng.integers(0, 2))

        for r in range(rows_per_group):
            idx += 1
            ac = int((g + r) % 2 == 0)
            kmd = int((g + r) % 3 != 0)
            kasur = 1
            lemari = int(rng.integers(0, 2))
            size_m2 = float(9.0 + (r * 3.0) + (ac * 3.0))
            fac_total = int(ac + kasur + lemari + kmd + wifi + motor + near_campus + 2)
            elec = elec_choices[(g + r) % len(elec_choices)]
            gender = genders[g % len(genders)]

            price = (
                sub_base[sub]
                + ac * 450_000
                + kmd * 250_000
                + int(size_m2 * 30_000)
                - int(dist_campus * 18_000)
                + (100_000 if elec == "termasuk" else 0)
                + wifi * 50_000
                + int(rng.normal(0, 40_000))
            )
            price = max(350_000, int(round(price / 25_000) * 25_000))

            # Micro jitter at 5th decimal (within 4-decimal rounding of base_lat/base_lon)
            lat = base_lat + (r - 1) * 0.00001
            lon = base_lon + (r - 1) * 0.00001

            records.append(
                {
                    # Forbidden / leaky / identifier columns (must NEVER enter features)
                    "listing_id": f"SYN-{idx:05d}",
                    "url": f"https://contoh-iklan.invalid/kamar/{idx:05d}",
                    "room_title": f"Kost Sintetis Rahasia Judul {idx:05d}",
                    "scraped_at": f"2026-11-12T08:{(idx % 59):02d}:00+00:00",
                    "price_monthly": price,
                    "price_monthly_source": "monthly",
                    "price_yearly": price * 12,
                    "price_quarterly": price * 3,
                    "price_weekly": price // 4,
                    "price_daily": price // 20,
                    "price_semiannual": price * 6,
                    "title_price": price,
                    "title_price_unit": "bulan",
                    "price_per_m2": round(price / size_m2, 2),
                    "price_title_time": f"{price}/bulan",
                    "price_remark": "catatan harga sintetis",
                    "price_tag": "eksklusif" if price >= 1_200_000 else "murah",
                    "offers_yearly": True,
                    "offers_quarterly": False,
                    "offers_weekly": False,
                    "offers_daily": False,
                    "offers_semiannual": False,
                    "rating": 4.8,
                    "review_count": 12,
                    "view_count": 500,
                    "love_count": 20,
                    "is_booking": True,
                    "is_mamirooms": False,
                    "goldplus_status": "Non-GP",
                    "level_name": "Regular",
                    "available_room": 3,
                    "booking_type": "bulanan",
                    "room_tier": "tidak_disebut",
                    "property_group": f"PG-{g:03d}",
                    "property_category": "kos",
                    "kost_type": "Standar",
                    "room_type_clean": "standar",
                    # Grouping & flags
                    "latitude": lat,
                    "longitude": lon,
                    "flag_price_any": False,
                    "flag_size_invalid": False,
                    "flag_coord_invalid": False,
                    # Allowed features
                    "subdistrict": sub,
                    "gender": gender,
                    "size_m2": size_m2,
                    "electricity_included": elec,
                    "facility_total": fac_total,
                    "nearest_campus": campus,
                    "dist_nearest_campus_km": dist_campus,
                    "fac_room_ac": ac,
                    "fac_room_kasur": kasur,
                    "fac_room_lemari_storage": lemari,
                    "fac_bath_k_mandi_dalam": kmd,
                    "fac_share_wifi": wifi,
                    "fac_park_parkir_motor": motor,
                    "fac_near_kampus_sekolah": near_campus,
                }
            )

    if include_invalid_rows:
        base = dict(records[0])
        # 1. Invalid price <= 0
        r_zero = dict(base, listing_id="BAD-1", price_monthly=0)
        # 2. Invalid price NaN
        r_nan = dict(base, listing_id="BAD-2", price_monthly="")
        # 3. flag_price_any=True
        r_fprice = dict(base, listing_id="BAD-3", flag_price_any=True)
        # 4. flag_size_invalid=True
        r_fsize = dict(base, listing_id="BAD-4", flag_size_invalid=True)
        # 5. flag_coord_invalid=True
        r_fcoord = dict(base, listing_id="BAD-5", flag_coord_invalid=True)
        # 6. Overlapping flags (flag_price_any + flag_size_invalid)
        r_both = dict(base, listing_id="BAD-6", flag_price_any=True, flag_size_invalid=True)
        records.extend([r_zero, r_nan, r_fprice, r_fsize, r_fcoord, r_both])

    if include_kontrakan_rows:
        base = dict(records[0])
        # Distinct coords and sentinel prices that must NEVER appear in train or test
        k_rows = [
            dict(
                base,
                listing_id="KONTRAKAN-1",
                property_category="kontrakan",
                subdistrict="Rungkut",
                latitude=-7.3901,
                longitude=112.8901,
                price_monthly=4_777_777,
                flag_price_any=False,
                flag_size_invalid=False,
                flag_coord_invalid=False,
            ),
            dict(
                base,
                listing_id="KONTRAKAN-2",
                property_category=" Kontrakan ",
                subdistrict="Sukolilo",
                latitude=-7.3902,
                longitude=112.8902,
                price_monthly=4_888_888,
                flag_price_any=False,
                flag_size_invalid=False,
                flag_coord_invalid=False,
            ),
            dict(
                base,
                listing_id="KONTRAKAN-3",
                property_category="KONTRAKAN",
                subdistrict="Gubeng",
                latitude=-7.3903,
                longitude=112.8903,
                price_monthly=4_999_999,
                flag_price_any=True,
                flag_size_invalid=False,
                flag_coord_invalid=False,
            ),
        ]
        records.extend(k_rows)

    df = pd.DataFrame(records)
    df.to_csv(path, index=False, encoding="utf-8", lineterminator="\n")
    return path


def test_forbidden_columns_are_strictly_rejected(tmp_path: Path) -> None:
    """Every forbidden column, forbidden prefix, or non-allowlisted column must fail validation (R4.2, R4.3)."""
    base_allowed = [*CORE_FEATURES, *SYNTHETIC_FAC_COLS]
    assert_no_forbidden_features(base_allowed)

    for forbidden in sorted(FORBIDDEN_COLUMNS):
        with pytest.raises(PricePipelineError, match="Kolom terlarang"):
            assert_no_forbidden_features([*base_allowed, forbidden])

    for extra_prefixed in ("offers_custom", "price_discount_promo", "flag_custom_outlier"):
        with pytest.raises(PricePipelineError, match="Kolom terlarang"):
            assert_no_forbidden_features([*base_allowed, extra_prefixed])

    for outside_allowlist in (
        "building_age",
        "dist_city_center_km",
        "property_category",
    ):
        with pytest.raises(PricePipelineError, match="di luar daftar izin"):
            assert_no_forbidden_features([*base_allowed, outside_allowlist])

    csv_path = _generate_synthetic_csv(tmp_path / "syn.csv", n_groups=10, rows_per_group=2)
    header = pd.read_csv(csv_path, nrows=0).columns.tolist()
    cat_cols, num_cols, bin_cols = resolve_feature_columns(header)
    selected = cat_cols + num_cols + bin_cols
    assert "latitude" in num_cols and "longitude" in num_cols
    assert set(selected) & FORBIDDEN_COLUMNS == set()
    assert selected == [*CORE_FEATURES, *sorted(SYNTHETIC_FAC_COLS)]


def test_missing_data_path_fails_clearly_without_writing_artifacts(tmp_path: Path) -> None:
    """Missing --data and PRICE_DATA_PATH, or nonexistent path, must exit non-zero cleanly (R1.1, R1.2)."""
    with pytest.raises(PricePipelineError, match="PRICE_DATA_PATH"):
        resolve_data_path(None, environ={})

    missing_file = tmp_path / "tidak_ada.csv"
    with pytest.raises(PricePipelineError, match="tidak ditemukan"):
        resolve_data_path(missing_file, environ={})

    with pytest.raises(PricePipelineError, match="bukan berkas"):
        resolve_data_path(tmp_path, environ={})

    artifacts_dir = tmp_path / "artifacts"
    artifacts_dir.mkdir()
    sentinel = artifacts_dir / "sentinel.txt"
    sentinel.write_text("jangan disentuh", encoding="utf-8")

    env = clean_env()
    env.pop("PRICE_DATA_PATH", None)

    for extra_args in ([], ["--data", str(missing_file)]):
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "pipelines.price_prediction",
                "--artifacts-dir",
                str(artifacts_dir),
                *extra_args,
            ],
            cwd=ML_ROOT,
            env=env,
            capture_output=True,
            text=True,
            timeout=60,
        )
        assert result.returncode != 0
        assert "Gagal:" in result.stderr
        assert sorted(p.name for p in artifacts_dir.iterdir()) == ["sentinel.txt"]


def test_staged_filtering_drops_invalid_price_and_quality_flags_accurately(tmp_path: Path) -> None:
    """Invalid prices and all three quality flags must be dropped and accurately counted (R2.2, R2.3, R2.5)."""
    csv_path = _generate_synthetic_csv(
        tmp_path / "filtered.csv",
        n_groups=30,
        rows_per_group=2,
        include_invalid_rows=True,
    )
    prepared = load_and_split_dataset(csv_path, seed=42)
    counts = prepared.row_counts

    assert counts["raw_rows"] == 66
    assert counts["dropped_kontrakan"] == 0
    assert counts["after_scope_filter_rows"] == 66
    assert counts["dropped_invalid_price"] == 2
    assert counts["after_valid_price_rows"] == 64
    assert counts["flagged_flag_price_any"] == 2
    assert counts["flagged_flag_size_invalid"] == 2
    assert counts["flagged_flag_coord_invalid"] == 1
    assert counts["dropped_quality_flags_union"] == 4
    assert counts["valid_rows"] == 60
    assert counts["train_rows"] + counts["test_rows"] == 60
    assert counts["kontrakan_in_train"] == 0
    assert counts["kontrakan_in_test"] == 0


def test_kontrakan_rows_are_excluded_from_train_and_test(tmp_path: Path) -> None:
    """Gate: zero property_category=kontrakan rows may enter train or test, and missing/all-kontrakan CSVs fail cleanly (R9.2, R9.5)."""
    csv_path = _generate_synthetic_csv(
        tmp_path / "with_kontrakan.csv",
        n_groups=30,
        rows_per_group=2,
        include_invalid_rows=True,
        include_kontrakan_rows=True,
    )
    prepared = load_and_split_dataset(csv_path, seed=42)
    counts = prepared.row_counts

    assert counts["raw_rows"] == 69
    assert counts["dropped_kontrakan"] == 3
    assert counts["after_scope_filter_rows"] == 66
    assert counts["dropped_invalid_price"] == 2
    assert counts["dropped_quality_flags_union"] == 4
    assert counts["valid_rows"] == 60
    assert counts["train_rows"] + counts["test_rows"] == 60
    assert counts["kontrakan_in_train"] == 0
    assert counts["kontrakan_in_test"] == 0
    assert "property_category" not in prepared.feature_cols

    kontrakan_groups = {
        "rungkut|-7.3901|112.8901",
        "sukolilo|-7.3902|112.8902",
        "gubeng|-7.3903|112.8903",
    }
    assert set(prepared.groups_train.tolist()).isdisjoint(kontrakan_groups)
    assert set(prepared.groups_test.tolist()).isdisjoint(kontrakan_groups)

    kontrakan_prices = {4_777_777.0, 4_888_888.0, 4_999_999.0}
    assert set(prepared.y_train.tolist()).isdisjoint(kontrakan_prices)
    assert set(prepared.y_test.tolist()).isdisjoint(kontrakan_prices)

    # Full pipeline run records zero kontrakan in train/test and replaces active model without baseline gate
    art_dir = tmp_path / "art_k"
    report = run_pipeline(
        data_path=csv_path,
        artifacts_dir=art_dir,
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=2,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )
    assert report["iteration"] == 4
    assert report["selection"]["replaces_active"] is True
    assert report["selection"]["replacement_basis"] == "scope_change_no_cv_gate"
    assert report["dataset"]["row_counts"]["dropped_kontrakan"] == 3
    assert report["dataset"]["leakage_check"]["kontrakan_excluded"] is True
    assert report["dataset"]["leakage_check"]["kontrakan_in_train"] == 0
    assert report["dataset"]["leakage_check"]["kontrakan_in_test"] == 0

    # Failure case 1: CSV missing property_category column must fail clearly
    df_no_cat = pd.read_csv(csv_path).drop(columns=["property_category"])
    no_cat_csv = tmp_path / "no_cat.csv"
    df_no_cat.to_csv(no_cat_csv, index=False, encoding="utf-8")
    with pytest.raises(PricePipelineError, match="property_category"):
        load_and_split_dataset(no_cat_csv, seed=42)

    # Failure case 2: CSV with ONLY kontrakan rows must fail clearly
    df_only_k = pd.read_csv(csv_path)
    df_only_k["property_category"] = "kontrakan"
    only_k_csv = tmp_path / "only_k.csv"
    df_only_k.to_csv(only_k_csv, index=False, encoding="utf-8")
    with pytest.raises(PricePipelineError, match="kontrakan"):
        load_and_split_dataset(only_k_csv, seed=42)


def test_group_id_prevents_same_property_from_splitting_across_train_and_test(tmp_path: Path) -> None:
    """Rooms sharing 4-decimal coordinates + subdistrict must never split across train and test (R3.1, R3.2)."""
    csv_path = _generate_synthetic_csv(tmp_path / "groups.csv", n_groups=40, rows_per_group=3)
    prepared = load_and_split_dataset(csv_path, seed=42)

    assert prepared.group_counts["total_groups"] == 40
    assert prepared.group_counts["overlapping_groups"] == 0
    assert set(prepared.groups_train.tolist()) & set(prepared.groups_test.tolist()) == set()
    assert prepared.group_counts["train_groups"] + prepared.group_counts["test_groups"] == 40

    # Verify each property (3 rooms) stayed intact on one side of the split
    for grp, cnt in pd.Series(prepared.groups_train).value_counts().items():
        assert cnt == 3, f"Train group {grp} terpecah: {cnt}"
    for grp, cnt in pd.Series(prepared.groups_test).value_counts().items():
        assert cnt == 3, f"Test group {grp} terpecah: {cnt}"


def test_mutating_test_targets_never_changes_selection_or_cv_scores(tmp_path: Path) -> None:
    """Changing y_test must not alter CV scores, best_params, or selected_config (R3.4, R5.4)."""
    csv_a = _generate_synthetic_csv(tmp_path / "data_a.csv", n_groups=35, rows_per_group=3, seed=77)
    prepared_a = load_and_split_dataset(csv_a, seed=42)
    test_group_set = set(prepared_a.groups_test.tolist())

    # Build data_b where ONLY test-group prices are massively perturbed
    df_b = pd.read_csv(csv_a)
    groups_all = build_group_ids(df_b)
    in_test = np.asarray([g in test_group_set for g in groups_all], dtype=bool)
    assert int(np.sum(in_test)) == prepared_a.row_counts["test_rows"]
    df_b.loc[in_test, "price_monthly"] = df_b.loc[in_test, "price_monthly"] * 4
    csv_b = tmp_path / "data_b.csv"
    df_b.to_csv(csv_b, index=False, encoding="utf-8", lineterminator="\n")

    rep_a = run_pipeline(
        data_path=csv_a,
        artifacts_dir=tmp_path / "art_a",
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=3,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )
    rep_b = run_pipeline(
        data_path=csv_b,
        artifacts_dir=tmp_path / "art_b",
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=3,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )

    assert rep_a["selection"]["selected_config"] == rep_b["selection"]["selected_config"]
    assert rep_a["selection"]["selected_best_params"] == rep_b["selection"]["selected_best_params"]
    assert rep_a["selection"]["selected_cv_r2_mean"] == rep_b["selection"]["selected_cv_r2_mean"]
    assert rep_a["selection"]["selected_cv_r2_std"] == rep_b["selection"]["selected_cv_r2_std"]

    for config_name in rep_a["models"]:
        assert rep_a["models"][config_name]["cv"] == rep_b["models"][config_name]["cv"]
        assert rep_a["models"][config_name]["best_params"] == rep_b["models"][config_name]["best_params"]

    # Confirm test metrics actually changed (proving test targets really were perturbed)
    assert rep_a["selection"]["selected_test_mae"] != rep_b["selection"]["selected_test_mae"]


def test_two_runs_with_same_seed_are_byte_identical_and_deterministic(tmp_path: Path) -> None:
    """Two runs with the same CSV and seed=42 must produce identical JSON artifacts and predictions (R7.1)."""
    csv_path = _generate_synthetic_csv(tmp_path / "det.csv", n_groups=35, rows_per_group=3, seed=99)
    art_1 = tmp_path / "art_1"
    art_2 = tmp_path / "art_2"

    run_pipeline(
        data_path=csv_path,
        artifacts_dir=art_1,
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=3,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )
    run_pipeline(
        data_path=csv_path,
        artifacts_dir=art_2,
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=3,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )

    assert (art_1 / EVAL_FILENAME).read_bytes() == (art_2 / EVAL_FILENAME).read_bytes()
    assert (art_1 / META_FILENAME).read_bytes() == (art_2 / META_FILENAME).read_bytes()

    prepared = load_and_split_dataset(csv_path, seed=42)
    m1 = joblib.load(art_1 / MODEL_FILENAME)
    m2 = joblib.load(art_2 / MODEL_FILENAME)
    np.testing.assert_allclose(m1.predict(prepared.X_test), m2.predict(prepared.X_test), rtol=0, atol=0)


def test_cli_with_env_var_and_artifact_cleanliness_and_inference(tmp_path: Path) -> None:
    """CLI supports PRICE_DATA_PATH, writes all 3 clean artifacts, and saved model predicts unseen rooms (R1.1, R1.5, R6, R7)."""
    csv_path = _generate_synthetic_csv(tmp_path / "env_syn.csv", n_groups=35, rows_per_group=3, seed=55)
    artifacts_dir = tmp_path / "cli_artifacts"

    env = clean_env(PRICE_DATA_PATH=str(csv_path))
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipelines.price_prediction",
            "--artifacts-dir",
            str(artifacts_dir),
            "--seed",
            "42",
        ],
        cwd=ML_ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=240,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert "Selesai: model terpilih=" in result.stdout

    model_path = artifacts_dir / MODEL_FILENAME
    meta_path = artifacts_dir / META_FILENAME
    eval_path = artifacts_dir / EVAL_FILENAME
    assert model_path.is_file()
    assert meta_path.is_file()
    assert eval_path.is_file()

    meta_text = meta_path.read_text(encoding="utf-8")
    eval_text = eval_path.read_text(encoding="utf-8")

    # Zero raw listing leakage or local absolute machine paths in JSON artifacts (R1.5)
    for forbidden_snippet in (
        "contoh-iklan.invalid",
        "Kost Sintetis Rahasia",
        "SYN-00001",
        str(tmp_path),
    ):
        assert forbidden_snippet not in meta_text
        assert forbidden_snippet not in eval_text

    meta = json.loads(meta_text)
    report = json.loads(eval_text)

    expected_configs = [spec.config_name for spec in get_model_specs()]
    assert sorted(report["models"].keys()) == sorted(expected_configs)
    assert len(expected_configs) == 8
    assert report["dataset"]["leakage_check"]["overlapping_groups"] == 0
    assert report["dataset"]["leakage_check"]["forbidden_columns_verified"] is True
    assert report["dataset"]["leakage_check"]["test_used_for_selection"] is False
    assert report["dataset"]["leakage_check"]["location_features_fit_inside_folds"] is True
    assert report["dataset"]["leakage_check"]["individual_coordinates_stored_in_artifact"] is False
    assert report["dataset"]["leakage_check"]["kontrakan_excluded"] is True
    assert report["dataset"]["leakage_check"]["kontrakan_in_train"] == 0
    assert report["dataset"]["leakage_check"]["kontrakan_in_test"] == 0
    assert len(report["error_by_price_band"]) == 4
    assert report["permutation_importance"]["computed_on"] == "locked_test_set_post_selection"
    assert len(report["permutation_importance"]["top_features"]) > 0
    assert report["permutation_importance_post_location"] is not None
    assert "dist_to_subdistrict_center_km" in report["permutation_importance_post_location"]["location_features_summary"]
    assert "listing_density_1km" in report["permutation_importance_post_location"]["location_features_summary"]
    assert len(report["limitations"]) >= 5
    assert "pandas" in meta["package_versions"]
    assert "scikit-learn" in meta["package_versions"]
    assert meta["dataset"]["source_filename"] == "env_syn.csv"
    assert meta["feature_columns"]["derived_location"] == list(DERIVED_LOCATION_FEATURES)
    assert "nearest_campus" in meta["feature_columns"]["categorical"]
    assert "dist_nearest_campus_km" in meta["feature_columns"]["numeric"]
    assert "cv_mape_pct_mean" in meta["selected_model"]
    assert "top_by_group" in report["permutation_importance"]
    assert len(meta["dataset"]["sha256"]) == 64

    # Saved model loads and predicts unseen rooms (synthetic coords + missing-coord fallback)
    model = joblib.load(model_path)
    sample_rooms = pd.DataFrame(
        [
            {
                "subdistrict": "Gunung Anyar",  # unseen in synthetic data
                "gender": "2",
                "electricity_included": np.nan,
                "nearest_campus": "UPN_Veteran",
                "size_m2": 12.0,
                "facility_total": 6.0,
                "latitude": -7.3100,  # synthetic test coordinate
                "longitude": 112.7800,
                "dist_nearest_campus_km": 1.2,
                "fac_bath_k_mandi_dalam": 1.0,
                "fac_near_kampus_sekolah": 1.0,
                "fac_park_parkir_motor": 1.0,
                "fac_room_ac": 1.0,
                "fac_room_kasur": 1.0,
                "fac_room_lemari_storage": 1.0,
                "fac_share_wifi": 1.0,
            },
            {
                "subdistrict": "Rungkut",
                "gender": "1",
                "electricity_included": "termasuk",
                "nearest_campus": "ITS",
                "size_m2": 10.0,
                "facility_total": 4.0,
                "latitude": np.nan,
                "longitude": np.nan,
                "dist_nearest_campus_km": np.nan,
                "fac_bath_k_mandi_dalam": 0.0,
                "fac_near_kampus_sekolah": 1.0,
                "fac_park_parkir_motor": 1.0,
                "fac_room_ac": 0.0,
                "fac_room_kasur": 1.0,
                "fac_room_lemari_storage": 1.0,
                "fac_share_wifi": 1.0,
            },
        ],
        columns=meta["feature_columns"]["all"],
    )
    preds = model.predict(sample_rooms)
    assert preds.shape == (2,)
    assert np.all(np.isfinite(preds)) and np.all(preds > 0)


def test_location_transformer_fits_centroids_and_density_strictly_from_fit_data() -> None:
    """Centroids and 1 km listing density must depend strictly on fit data, never validation/test rows (R8.3, R8.7)."""
    fit_df = pd.DataFrame(
        [
            {"subdistrict": "Rungkut", "latitude": -7.3200, "longitude": 112.7800},
            {"subdistrict": "Rungkut", "latitude": -7.3220, "longitude": 112.7820},
            {"subdistrict": "Rungkut", "latitude": -7.3300, "longitude": 112.7900},
            {"subdistrict": "Sukolilo", "latitude": -7.2800, "longitude": 112.7900},
            {"subdistrict": "Sukolilo", "latitude": -7.2820, "longitude": 112.7920},
        ]
    )
    val_base = pd.DataFrame(
        [
            # Close to the first two Rungkut fit rows (~0.1-0.25 km), far from Sukolilo
            {"subdistrict": "Rungkut", "latitude": -7.3210, "longitude": 112.7810},
            # Far (~8 km) from all fit rows
            {"subdistrict": "Sukolilo", "latitude": -7.2100, "longitude": 112.7000},
            # Unseen subdistrict -> falls back to global fit median centroid
            {"subdistrict": "Gunung Anyar", "latitude": -7.3210, "longitude": 112.7810},
        ]
    )

    # Append 25 extra validation points tightly clustered around both val_base rows and Rungkut
    extra_val = pd.DataFrame(
        [
            {"subdistrict": "Rungkut", "latitude": -7.3210 + i * 0.00005, "longitude": 112.7810}
            for i in range(15)
        ]
        + [
            {"subdistrict": "Sukolilo", "latitude": -7.2100 + i * 0.00005, "longitude": 112.7000}
            for i in range(10)
        ]
    )
    val_augmented = pd.concat([val_base, extra_val], ignore_index=True)

    transformer = LocationFeatureTransformer().fit(fit_df)
    out_base = transformer.transform(val_base)
    out_aug = transformer.transform(val_augmented).iloc[: len(val_base)]

    # Adding 25 clustered validation rows must change ZERO digits of centroids or density
    np.testing.assert_allclose(
        out_base["dist_to_subdistrict_center_km"].to_numpy(),
        out_aug["dist_to_subdistrict_center_km"].to_numpy(),
        rtol=0,
        atol=0,
    )
    np.testing.assert_allclose(
        out_base["listing_density_1km"].to_numpy(),
        out_aug["listing_density_1km"].to_numpy(),
        rtol=0,
        atol=0,
    )

    # Verify exact median centroid formula (Rungkut fit median = (-7.3220, 112.7820))
    expected_rungkut_dist = float(haversine_km(-7.3210, 112.7810, -7.3220, 112.7820))
    assert out_base.loc[0, "dist_to_subdistrict_center_km"] == pytest.approx(expected_rungkut_dist, abs=1e-9)

    # Verify unseen subdistrict falls back to global fit median (-7.3200, 112.7820)
    global_lat = float(np.median(fit_df["latitude"].to_numpy()))
    global_lon = float(np.median(fit_df["longitude"].to_numpy()))
    expected_fallback_dist = float(haversine_km(-7.3210, 112.7810, global_lat, global_lon))
    assert out_base.loc[2, "dist_to_subdistrict_center_km"] == pytest.approx(expected_fallback_dist, abs=1e-9)

    # Verify density reflects fit rows only: 2 fit rows within 1 km of (-7.3210, 112.7810), 0 near (-7.2100, 112.7000)
    assert out_base.loc[0, "listing_density_1km"] == pytest.approx(2.0)
    assert out_base.loc[1, "listing_density_1km"] == pytest.approx(0.0)


def test_location_transformer_excludes_same_group_id_in_density_on_fit() -> None:
    """During fit_transform, sibling rooms sharing the same group_id must be excluded from 1 km density (R8.3, R8.7)."""
    fit_df = pd.DataFrame(
        [
            # Group G1: 3 rooms at same 4-decimal coord
            {"subdistrict": "Rungkut", "latitude": -7.25001, "longitude": 112.75001},
            {"subdistrict": "Rungkut", "latitude": -7.25002, "longitude": 112.75002},
            {"subdistrict": "Rungkut", "latitude": -7.25003, "longitude": 112.75003},
            # Group G2: 2 rooms ~0.22 km away from G1 (within 1 km)
            {"subdistrict": "Rungkut", "latitude": -7.25201, "longitude": 112.75001},
            {"subdistrict": "Rungkut", "latitude": -7.25202, "longitude": 112.75002},
            # Group G3: 4 rooms ~5.56 km away from G1/G2 (outside 1 km)
            {"subdistrict": "Sukolilo", "latitude": -7.30001, "longitude": 112.75001},
            {"subdistrict": "Sukolilo", "latitude": -7.30002, "longitude": 112.75002},
            {"subdistrict": "Sukolilo", "latitude": -7.30003, "longitude": 112.75003},
            {"subdistrict": "Sukolilo", "latitude": -7.30004, "longitude": 112.75004},
        ]
    )
    out = LocationFeatureTransformer().fit_transform(fit_df)
    densities = out["listing_density_1km"].tolist()
    assert densities == [2.0, 2.0, 2.0, 3.0, 3.0, 0.0, 0.0, 0.0, 0.0]


def test_saved_model_artifact_contains_no_individual_listing_coordinates_or_group_ids(tmp_path: Path) -> None:
    """Persisted joblib model must store only aggregate spatial stats, zero individual coords or group_ids (R1.5, R8.7)."""
    csv_path = _generate_synthetic_csv(tmp_path / "agg.csv", n_groups=35, rows_per_group=3, seed=88)
    artifacts_dir = tmp_path / "art"
    run_pipeline(
        data_path=csv_path,
        artifacts_dir=artifacts_dir,
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=2,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )

    model = joblib.load(artifacts_dir / MODEL_FILENAME)
    inner = model.regressor_ if isinstance(model, TransformedTargetRegressor) else model
    assert isinstance(inner, Pipeline)
    loc = inner.named_steps["location"]
    assert isinstance(loc, LocationFeatureTransformer)

    fitted_attrs = {k for k in vars(loc) if k.endswith("_")}
    assert fitted_attrs == {
        "subdistrict_centroids_",
        "global_centroid_",
        "grid_origin_lat_",
        "grid_origin_lon_",
        "grid_counts_",
    }
    assert len(loc.subdistrict_centroids_) <= 4
    assert loc.grid_counts_.ndim == 2
    assert loc.grid_counts_.dtype == np.int32
    # Quantized grid origin must be an exact multiple of cell_size_deg (never a raw listing min coord)
    assert (loc.grid_origin_lat_ / loc.cell_size_deg) == pytest.approx(
        round(loc.grid_origin_lat_ / loc.cell_size_deg), abs=1e-6
    )
    assert (loc.grid_origin_lon_ / loc.cell_size_deg) == pytest.approx(
        round(loc.grid_origin_lon_ / loc.cell_size_deg), abs=1e-6
    )

    meta = json.loads((artifacts_dir / META_FILENAME).read_text(encoding="utf-8"))
    eval_text = (artifacts_dir / EVAL_FILENAME).read_text(encoding="utf-8")
    assert meta["location_transformer"]["stores_individual_coordinates"] is False
    assert meta["location_transformer"]["stores_group_ids"] is False
    assert "rungkut|-7." not in eval_text.lower()


def test_baseline_comparison_gate_replaces_only_when_cv_r2_strictly_improves(tmp_path: Path) -> None:
    """When --baseline-eval is passed on the same dataset, candidate replaces active ONLY when CV R2 > baseline and never overwrites archived v2 (R8.6, R9.4)."""
    csv_path = _generate_synthetic_csv(tmp_path / "gate.csv", n_groups=35, rows_per_group=3, seed=66)

    def _make_baseline(path: Path, cv_r2_mean: float) -> Path:
        payload = {
            "iteration": 2,
            "selection": {
                "selected_config": "hist_gradient_boosting_raw",
                "selected_cv_r2_mean": cv_r2_mean,
                "selected_cv_r2_std": 0.01,
                "selected_test_r2": 0.70,
                "selected_test_mae": 190000.0,
                "selected_test_mape_pct": 18.0,
                "selected_test_rmse": 310000.0,
            },
            "models": {
                "hist_gradient_boosting_raw": {
                    "cv": {
                        "r2": {"mean": cv_r2_mean, "std": 0.01},
                        "mae": {"mean": 195000.0, "std": 3000.0},
                        "mape_pct": {"mean": 19.0, "std": 0.5},
                        "rmse": {"mean": 300000.0, "std": 8000.0},
                    },
                    "test": {
                        "r2": 0.70,
                        "mae": 190000.0,
                        "mape_pct": 18.0,
                        "rmse": 310000.0,
                    },
                }
            },
        }
        path.write_text(json.dumps(payload), encoding="utf-8")
        return path

    # Branch 1: candidate CV R2 <= baseline (0.9999) -> active artifacts & archived v2 MUST remain untouched; write price-eval-candidate.json
    art_keep = tmp_path / "art_keep"
    art_keep.mkdir()
    (art_keep / MODEL_FILENAME).write_bytes(b"SENTINEL_ACTIVE_MODEL")
    (art_keep / META_FILENAME).write_text("SENTINEL_ACTIVE_META", encoding="utf-8")
    (art_keep / EVAL_FILENAME).write_text("SENTINEL_ACTIVE_EVAL", encoding="utf-8")
    (art_keep / "price-eval-v2.json").write_text("SENTINEL_ARCHIVE_V2", encoding="utf-8")
    (art_keep / "price-eval-v3.json").write_text("SENTINEL_ARCHIVE_V3", encoding="utf-8")
    baseline_high = _make_baseline(tmp_path / "base_high.json", cv_r2_mean=0.9999)

    rep_keep = run_pipeline(
        data_path=csv_path,
        artifacts_dir=art_keep,
        baseline_eval_path=baseline_high,
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=2,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )
    assert rep_keep["selection"]["replaces_active"] is False
    assert rep_keep["baseline_comparison"]["replaces_active"] is False
    assert rep_keep["baseline_comparison"]["active_model_iteration"] == 2
    assert (art_keep / MODEL_FILENAME).read_bytes() == b"SENTINEL_ACTIVE_MODEL"
    assert (art_keep / META_FILENAME).read_text(encoding="utf-8") == "SENTINEL_ACTIVE_META"
    assert (art_keep / EVAL_FILENAME).read_text(encoding="utf-8") == "SENTINEL_ACTIVE_EVAL"
    assert (art_keep / "price-eval-v2.json").read_text(encoding="utf-8") == "SENTINEL_ARCHIVE_V2"
    assert (art_keep / "price-eval-v3.json").read_text(encoding="utf-8") == "SENTINEL_ARCHIVE_V3"
    assert (art_keep / EVAL_CANDIDATE_FILENAME).is_file()

    # Branch 2: candidate CV R2 > baseline (-1.0) -> candidate replaces active model, meta, and eval
    art_replace = tmp_path / "art_replace"
    art_replace.mkdir()
    (art_replace / MODEL_FILENAME).write_bytes(b"SENTINEL_ACTIVE_MODEL")
    (art_replace / META_FILENAME).write_text("SENTINEL_ACTIVE_META", encoding="utf-8")
    (art_replace / EVAL_FILENAME).write_text("SENTINEL_ACTIVE_EVAL", encoding="utf-8")
    baseline_low = _make_baseline(tmp_path / "base_low.json", cv_r2_mean=-1.0)

    rep_replace = run_pipeline(
        data_path=csv_path,
        artifacts_dir=art_replace,
        baseline_eval_path=baseline_low,
        seed=42,
        subdistrict_min_support=3,
        permutation_repeats=2,
        rf_estimators=15,
        hgb_max_iter_cap=20,
    )
    assert rep_replace["selection"]["replaces_active"] is True
    assert rep_replace["baseline_comparison"]["replaces_active"] is True
    assert rep_replace["baseline_comparison"]["active_model_iteration"] == 4
    assert (art_replace / MODEL_FILENAME).read_bytes() != b"SENTINEL_ACTIVE_MODEL"
    assert (art_replace / META_FILENAME).read_text(encoding="utf-8") != "SENTINEL_ACTIVE_META"
    assert (art_replace / EVAL_FILENAME).read_text(encoding="utf-8") != "SENTINEL_ACTIVE_EVAL"
    assert not (art_replace / EVAL_CANDIDATE_FILENAME).exists()
