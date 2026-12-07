"""Aggregate business-question calculations (BQ1-BQ4), n>=10 enforcement, and CSV writing."""

from __future__ import annotations

import csv
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from pipelines.chatbot_dataset.schema import INTENTS
from pipelines.chatbot_dataset.validate import (
    DEFAULT_CLEAN_PATH,
    DEFAULT_SIMULATED_PATH,
    load_sources,
)
from pipelines.market_analysis.location_lookup import FocusArea
from pipelines.market_analysis.schema import (
    AC_STATUS_ORDER,
    BATH_STATUS_ORDER,
    CURATED_FACILITIES,
    ELECTRICITY_STATUS_ORDER,
    INSUFFICIENT_DATA_LABEL,
    ELECTRICITY_PROFILE_KEY,
    INTENT_LABELS_ID,
    KOST_FACILITY_SOURCES,
    KOST_PLACEHOLDER_VALUE,
    MIN_GROUP_N,
    NO_PANEL_OPTION_VALUE,
    SIZE_BAND_ORDER,
    SNAPSHOT_STATUS_ORDER,
    SUFFICIENT_DATA_LABEL,
    FacilitySpec,
    MarketAnalysisError,
)
from pipelines.market_analysis.snapshot import KostSnapshot, SnapshotRoom
from pipelines.price_prediction.schema import TARGET_COLUMN


@dataclass(frozen=True)
class PriceModelReference:
    """Read-only summary extracted from ml/artifacts/price-eval.json (never retrained)."""

    iteration: int
    selected_config: str
    cv_r2_mean: float
    test_r2: float
    test_mae: float
    ac_rank_input: int
    ac_importance_mean: float
    ac_importance_std: float
    total_input_features: int
    second_feature_name: str
    second_importance_mean: float


def load_price_model_reference(price_eval_path: Path) -> PriceModelReference:
    """Read permutation importance and test metrics from ml/artifacts/price-eval.json."""
    if not price_eval_path.exists() or not price_eval_path.is_file():
        raise MarketAnalysisError(
            f"Berkas rujukan evaluasi model harga tidak ditemukan: {price_eval_path.name}."
        )
    try:
        payload = json.loads(price_eval_path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        raise MarketAnalysisError(
            f"Gagal membaca JSON rujukan model harga ({price_eval_path.name}): {exc.__class__.__name__}."
        ) from exc

    selection = payload.get("selection")
    perm = payload.get("permutation_importance")
    if not isinstance(selection, dict) or not isinstance(perm, dict):
        raise MarketAnalysisError(
            f"Struktur berkas rujukan {price_eval_path.name} tidak memuat 'selection' atau 'permutation_importance'."
        )
    top_features = perm.get("top_features")
    if not isinstance(top_features, list) or not top_features:
        raise MarketAnalysisError(
            f"Struktur 'permutation_importance.top_features' kosong di {price_eval_path.name}."
        )

    ac_rank = -1
    ac_mean = 0.0
    ac_std = 0.0
    for idx, entry in enumerate(top_features, start=1):
        if isinstance(entry, dict) and entry.get("feature") == "fac_room_ac":
            ac_rank = idx
            ac_mean = float(entry["importance_mean"])
            ac_std = float(entry.get("importance_std", 0.0))
            break
    if ac_rank < 0:
        raise MarketAnalysisError(
            f"Fitur 'fac_room_ac' tidak ditemukan pada top_features di {price_eval_path.name}."
        )

    second_name = ""
    second_mean = 0.0
    for entry in top_features:
        if isinstance(entry, dict) and entry.get("feature") != "fac_room_ac":
            second_name = str(entry["feature"])
            second_mean = float(entry["importance_mean"])
            break

    return PriceModelReference(
        iteration=int(payload.get("iteration", 3)),
        selected_config=str(selection.get("selected_config", "")),
        cv_r2_mean=float(selection["selected_cv_r2_mean"]),
        test_r2=float(selection["selected_test_r2"]),
        test_mae=float(selection["selected_test_mae"]),
        ac_rank_input=ac_rank,
        ac_importance_mean=ac_mean,
        ac_importance_std=ac_std,
        total_input_features=int(perm.get("total_features_evaluated", len(top_features))),
        second_feature_name=second_name,
        second_importance_mean=second_mean,
    )


def _format_int_rp(value: float) -> str:
    return str(int(round(float(value))))


def _summarize_price_group(
    subset: pd.DataFrame,
    *,
    min_group_n: int = MIN_GROUP_N,
) -> tuple[int, int, str, str, str, str]:
    """Return (n_iklan, n_grup, median_rp, p25_rp, p75_rp, status_sampel) enforcing n >= min_group_n."""
    n_rows = int(len(subset))
    n_groups = int(subset["group_id"].nunique()) if n_rows > 0 else 0
    if n_rows < min_group_n:
        return n_rows, n_groups, "", "", "", INSUFFICIENT_DATA_LABEL

    prices = subset[TARGET_COLUMN].to_numpy(dtype=np.float64)
    p25, median, p75 = np.percentile(prices, [25, 50, 75])
    return (
        n_rows,
        n_groups,
        _format_int_rp(median),
        _format_int_rp(p25),
        _format_int_rp(p75),
        SUFFICIENT_DATA_LABEL,
    )


def compute_bq1_price_segments(
    clean_df: pd.DataFrame,
    focus_area: FocusArea,
    *,
    min_group_n: int = MIN_GROUP_N,
) -> list[dict[str, Any]]:
    """Compute BQ1 monthly price ranges (median, P25-P75, n) by subdistrict x AC x KMD."""
    rows: list[dict[str, Any]] = []

    def append_scope_rows(
        scope_df: pd.DataFrame,
        *,
        cakupan: str,
        kecamatan: str,
        peran: str,
    ) -> None:
        # 4 segments: AC/Non-AC x KM Dalam/KM Luar
        for ac_label in AC_STATUS_ORDER:
            ac_flag = ac_label == "AC"
            for bath_label in BATH_STATUS_ORDER:
                bath_flag = bath_label == "KM Dalam"
                seg = scope_df.loc[(scope_df["is_ac"] == ac_flag) & (scope_df["is_kmd"] == bath_flag)]
                n_rows, n_groups, med, p25, p75, status = _summarize_price_group(
                    seg, min_group_n=min_group_n
                )
                rows.append(
                    {
                        "cakupan": cakupan,
                        "kecamatan": kecamatan,
                        "peran_wilayah": peran,
                        "status_ac": ac_label,
                        "status_kamar_mandi": bath_label,
                        "n_iklan": n_rows,
                        "n_grup_properti": n_groups,
                        "median_rp": med,
                        "p25_rp": p25,
                        "p75_rp": p75,
                        "status_sampel": status,
                    }
                )
        # Overall row for this area
        n_rows, n_groups, med, p25, p75, status = _summarize_price_group(
            scope_df, min_group_n=min_group_n
        )
        rows.append(
            {
                "cakupan": cakupan,
                "kecamatan": kecamatan,
                "peran_wilayah": peran,
                "status_ac": "Semua",
                "status_kamar_mandi": "Semua",
                "n_iklan": n_rows,
                "n_grup_properti": n_groups,
                "median_rp": med,
                "p25_rp": p25,
                "p75_rp": p75,
                "status_sampel": status,
            }
        )

    # 1. Home subdistrict
    home = focus_area.home_subdistrict
    append_scope_rows(
        clean_df.loc[clean_df["subdistrict"] == home],
        cakupan="kecamatan_fokus",
        kecamatan=home,
        peran="kecamatan_kost",
    )

    # 2. Nearest neighbor subdistricts
    for idx, nbr in enumerate(focus_area.neighbor_subdistricts, start=1):
        append_scope_rows(
            clean_df.loc[clean_df["subdistrict"] == nbr],
            cakupan="kecamatan_fokus",
            kecamatan=nbr,
            peran=f"tetangga_{idx}",
        )

    # 3. Combined focus area (home + neighbors)
    focus_set = set(focus_area.all_subdistricts)
    focus_df = clean_df.loc[clean_df["subdistrict"].isin(focus_set)]
    area_label = f"Area sekitar ({home} + {len(focus_area.neighbor_subdistricts)} tetangga)"
    append_scope_rows(
        focus_df,
        cakupan="ringkasan_wilayah",
        kecamatan=area_label,
        peran="gabungan_sekitar",
    )

    # 4. City-wide Surabaya reference
    append_scope_rows(
        clean_df,
        cakupan="ringkasan_wilayah",
        kecamatan="Surabaya keseluruhan",
        peran="seluruh_surabaya",
    )
    return rows


def _compute_weighted_strata_gap(
    scope_df: pd.DataFrame,
    *,
    min_group_n: int = MIN_GROUP_N,
) -> tuple[int, int, int, str, str, str, str, str]:
    """Compare AC vs Non-AC strictly inside matched (subdistrict, KMD, Wi-Fi, size_band) strata (RA10).

    Weight per valid stratum s (n_ac_s >= min_group_n and n_non_ac_s >= min_group_n):
        w_s = n_ac_s + n_non_ac_s
    Weighted medians & gap:
        w_ac = sum(w_s * median_ac_s) / sum(w_s)
        w_non = sum(w_s * median_non_ac_s) / sum(w_s)
        w_diff_rp = sum(w_s * (median_ac_s - median_non_ac_s)) / sum(w_s) == w_ac - w_non
        w_diff_pct = (w_diff_rp / w_non) * 100
    """
    strata_weights: list[float] = []
    ac_meds: list[float] = []
    non_meds: list[float] = []
    diffs_rp: list[float] = []
    total_ac = 0
    total_non = 0
    valid_strata = 0

    for sub in sorted(scope_df["subdistrict"].unique().tolist()):
        sub_df = scope_df.loc[scope_df["subdistrict"] == sub]
        for kmd_flag in (True, False):
            for wifi_flag in (True, False):
                for band in SIZE_BAND_ORDER:
                    cell = sub_df.loc[
                        (sub_df["is_kmd"] == kmd_flag)
                        & (sub_df["is_wifi"] == wifi_flag)
                        & (sub_df["size_band"] == band)
                    ]
                    if cell.empty:
                        continue
                    ac_vals = cell.loc[cell["is_ac"], TARGET_COLUMN].to_numpy(dtype=np.float64)
                    non_vals = cell.loc[~cell["is_ac"], TARGET_COLUMN].to_numpy(dtype=np.float64)
                    n_ac = int(len(ac_vals))
                    n_non = int(len(non_vals))
                    if n_ac < min_group_n or n_non < min_group_n:
                        continue
                    med_ac = float(np.median(ac_vals))
                    med_non = float(np.median(non_vals))
                    diff_rp = med_ac - med_non
                    weight = float(n_ac + n_non)
                    strata_weights.append(weight)
                    ac_meds.append(med_ac)
                    non_meds.append(med_non)
                    diffs_rp.append(diff_rp)
                    total_ac += n_ac
                    total_non += n_non
                    valid_strata += 1

    if valid_strata == 0:
        return 0, 0, 0, "", "", "", "", INSUFFICIENT_DATA_LABEL

    w = np.asarray(strata_weights, dtype=np.float64)
    w_sum = float(np.sum(w))
    w_ac = float(np.sum(w * np.asarray(ac_meds)) / w_sum)
    w_non = float(np.sum(w * np.asarray(non_meds)) / w_sum)
    w_diff_rp = float(np.sum(w * np.asarray(diffs_rp)) / w_sum)
    w_diff_pct = (w_diff_rp / w_non) * 100.0 if w_non > 0 else 0.0
    return (
        total_ac,
        total_non,
        valid_strata,
        _format_int_rp(w_ac),
        _format_int_rp(w_non),
        _format_int_rp(w_diff_rp),
        f"{w_diff_pct:.1f}",
        SUFFICIENT_DATA_LABEL,
    )


def compute_bq2_ac_gap(
    clean_df: pd.DataFrame,
    focus_area: FocusArea,
    model_ref: PriceModelReference,
    *,
    min_group_n: int = MIN_GROUP_N,
) -> list[dict[str, Any]]:
    """Compute BQ2 AC vs Non-AC price gap within same subdistrict, electricity status, and matched strata."""
    rows: list[dict[str, Any]] = []

    def append_single_cell_gap(
        cell_df: pd.DataFrame,
        *,
        tingkat: str,
        wilayah: str,
        kelompok: str,
        note: str,
    ) -> None:
        ac_vals = cell_df.loc[cell_df["is_ac"], TARGET_COLUMN].to_numpy(dtype=np.float64)
        non_vals = cell_df.loc[~cell_df["is_ac"], TARGET_COLUMN].to_numpy(dtype=np.float64)
        n_ac = int(len(ac_vals))
        n_non = int(len(non_vals))
        if n_ac < min_group_n or n_non < min_group_n:
            rows.append(
                {
                    "tingkat_perbandingan": tingkat,
                    "wilayah": wilayah,
                    "kelompok_fasilitas": kelompok,
                    "n_ac": n_ac,
                    "n_non_ac": n_non,
                    "jumlah_strata_valid": 0,
                    "median_ac_rp": "",
                    "median_non_ac_rp": "",
                    "selisih_rp": "",
                    "selisih_persen": "",
                    "status_sampel": INSUFFICIENT_DATA_LABEL,
                    "catatan": note,
                }
            )
        else:
            med_ac = float(np.median(ac_vals))
            med_non = float(np.median(non_vals))
            diff_rp = med_ac - med_non
            diff_pct = (diff_rp / med_non) * 100.0 if med_non > 0 else 0.0
            rows.append(
                {
                    "tingkat_perbandingan": tingkat,
                    "wilayah": wilayah,
                    "kelompok_fasilitas": kelompok,
                    "n_ac": n_ac,
                    "n_non_ac": n_non,
                    "jumlah_strata_valid": 1,
                    "median_ac_rp": _format_int_rp(med_ac),
                    "median_non_ac_rp": _format_int_rp(med_non),
                    "selisih_rp": _format_int_rp(diff_rp),
                    "selisih_persen": f"{diff_pct:.1f}",
                    "status_sampel": SUFFICIENT_DATA_LABEL,
                    "catatan": note,
                }
            )

    def append_kmd_pair(scope_df: pd.DataFrame, wilayah: str, note: str) -> None:
        for bath_label in BATH_STATUS_ORDER:
            bath_flag = bath_label == "KM Dalam"
            sub_bath = scope_df.loc[scope_df["is_kmd"] == bath_flag]
            append_single_cell_gap(
                sub_bath,
                tingkat="kecamatan_kmd",
                wilayah=wilayah,
                kelompok=bath_label,
                note=note,
            )

    caution_note = "Hubungan asosiatif pada harga iklan kamar kost (bukan sebab-akibat dan bukan harga transaksi)."
    for sub in focus_area.all_subdistricts:
        append_kmd_pair(clean_df.loc[clean_df["subdistrict"] == sub], sub, caution_note)

    home = focus_area.home_subdistrict
    home_df = clean_df.loc[clean_df["subdistrict"] == home]
    focus_df = clean_df.loc[clean_df["subdistrict"].isin(set(focus_area.all_subdistricts))]
    area_label = f"Area sekitar ({home} + {len(focus_area.neighbor_subdistricts)} tetangga)"
    append_kmd_pair(focus_df, area_label, caution_note)
    append_kmd_pair(clean_df, "Surabaya keseluruhan", caution_note)

    # BQ2 additional breakdown by electricity_included for home & focus area (RA11)
    elec_note = (
        "Pemecahan menurut electricity_included (syarat kedua sisi n_ac>=10 dan n_non_ac>=10). "
        + caution_note
    )
    for scope_df, wilayah in ((home_df, home), (focus_df, area_label)):
        for elec_code, elec_label in ELECTRICITY_STATUS_ORDER:
            elec_df = scope_df.loc[scope_df["electricity_norm"] == elec_code]
            append_single_cell_gap(
                elec_df,
                tingkat="wilayah_listrik",
                wilayah=wilayah,
                kelompok=elec_label,
                note=elec_note,
            )
    for scope_df, wilayah in ((home_df, home), (focus_df, area_label)):
        for elec_code, elec_label in ELECTRICITY_STATUS_ORDER:
            elec_df = scope_df.loc[scope_df["electricity_norm"] == elec_code]
            for bath_label in BATH_STATUS_ORDER:
                bath_flag = bath_label == "KM Dalam"
                append_single_cell_gap(
                    elec_df.loc[elec_df["is_kmd"] == bath_flag],
                    tingkat="wilayah_listrik_kmd",
                    wilayah=wilayah,
                    kelompok=f"{elec_label} | {bath_label}",
                    note=elec_note,
                )

    # Tighter matched strata: (subdistrict, KMD, Wi-Fi, size_band) weighted by stratum sample size (RA10)
    strata_scopes = (
        (home_df, home),
        (focus_df, area_label),
        (clean_df, "Surabaya keseluruhan"),
    )
    for scope_df, wilayah in strata_scopes:
        n_ac, n_non, n_strata, w_ac, w_non, w_diff_rp, w_diff_pct, status = _compute_weighted_strata_gap(
            scope_df, min_group_n=min_group_n
        )
        rows.append(
            {
                "tingkat_perbandingan": "strata_fasilitas_serupa",
                "wilayah": wilayah,
                "kelompok_fasilitas": "Strata (kecamatan x KMD x Wi-Fi x kelompok luas)",
                "n_ac": n_ac,
                "n_non_ac": n_non,
                "jumlah_strata_valid": n_strata,
                "median_ac_rp": w_ac,
                "median_non_ac_rp": w_non,
                "selisih_rp": w_diff_rp,
                "selisih_persen": w_diff_pct,
                "status_sampel": status,
                "catatan": (
                    "Bobot w_s=n_ac+n_non_ac hanya pada strata n_ac>=10 & n_non_ac>=10; "
                    "selisih_rp=median_ac_tertimbang-median_non_ac_tertimbang; "
                    "selisih_persen=(selisih_rp/median_non_ac_tertimbang)x100% (RA10). "
                    + caution_note
                ),
            }
        )

    # Read-only reference row from ml/artifacts/price-eval.json (no retraining)
    iter_tag = f"v{model_ref.iteration}"
    rows.append(
        {
            "tingkat_perbandingan": f"rujukan_model_{iter_tag}",
            "wilayah": f"Surabaya (data uji model {iter_tag})",
            "kelompok_fasilitas": f"permutation_importance fac_room_ac (peringkat #{model_ref.ac_rank_input} dari {model_ref.total_input_features} fitur)",
            "n_ac": "",
            "n_non_ac": "",
            "jumlah_strata_valid": "",
            "median_ac_rp": "",
            "median_non_ac_rp": "",
            "selisih_rp": "",
            "selisih_persen": "",
            "status_sampel": f"rujukan_eval_{iter_tag}",
            "catatan": (
                f"Model {model_ref.selected_config} {iter_tag} kos-saja (CV R2={model_ref.cv_r2_mean:.4f}, "
                f"Test R2={model_ref.test_r2:.4f}, Test MAE=Rp{int(round(model_ref.test_mae)):,}): "
                f"fac_room_ac delta_R2={model_ref.ac_importance_mean:.4f} (+/-{model_ref.ac_importance_std:.4f}), "
                f"jauh di atas peringkat #2 ({model_ref.second_feature_name} delta_R2={model_ref.second_importance_mean:.4f}). "
                "Dirujuk tanpa melatih ulang."
            ).replace(",", "."),
        }
    )
    return rows


def _facility_mask(df: pd.DataFrame, spec: FacilitySpec) -> np.ndarray:
    if spec.mode == "electricity_included":
        if "electricity_included" not in df.columns:
            return np.zeros(len(df), dtype=bool)
        return df["electricity_included"].astype(str).str.strip().str.lower().to_numpy() == "termasuk"

    mask = np.zeros(len(df), dtype=bool)
    for col in spec.columns:
        if col in df.columns:
            vals = pd.to_numeric(df[col], errors="coerce").fillna(0.0).to_numpy(dtype=np.float64)
            mask |= vals >= 1.0
    return mask


def _percent_id(numerator: int, denominator: int) -> str:
    return f"{(numerator / denominator) * 100.0:.1f}".replace(".", ",")


def kost_facility_value(facility_code: str, snapshot: KostSnapshot | None) -> str:
    """Kost Umik Susi value of one BQ3 facility from the snapshot (RA14).

    Without a snapshot the old placeholder stays. A facility that is not ticked
    is written as "not ticked", never as "absent".
    """
    if snapshot is None:
        return KOST_PLACEHOLDER_VALUE
    source = KOST_FACILITY_SOURCES[facility_code]
    rooms = snapshot.rooms
    n_rooms = len(rooms)
    parts: list[str] = []

    if source.room_ac or source.room_label is not None:
        if source.room_ac:
            n_has = sum(1 for room in rooms if room.is_ac)
        else:
            n_has = sum(1 for room in rooms if source.room_label in room.facilities)
        parts.append(f"{n_has} dari {n_rooms} kamar ({_percent_id(n_has, n_rooms)}%)")

    if source.profile_key is not None:
        value = snapshot.profile.get(source.profile_key)
        if value is None:
            parts.append(KOST_PLACEHOLDER_VALUE)
        elif value == "ya":
            parts.append("fasilitas bersama (profil kost)")
        else:
            parts.append("tidak dicentang di profil kost")

    if source.electricity:
        value = snapshot.profile.get(ELECTRICITY_PROFILE_KEY)
        if value == "termasuk":
            parts.append("termasuk harga kamar (profil kost)")
        elif value == "tidak":
            parts.append("tidak termasuk harga kamar (profil kost)")
        elif value == "tidak_diketahui":
            parts.append("belum diisi di profil kost")
        else:
            parts.append(KOST_PLACEHOLDER_VALUE)

    return "; ".join(parts) if parts else NO_PANEL_OPTION_VALUE


def compute_bq3_facilities(
    clean_df: pd.DataFrame,
    focus_area: FocusArea,
    *,
    min_group_n: int = MIN_GROUP_N,
    snapshot: KostSnapshot | None = None,
) -> list[dict[str, Any]]:
    """Compute BQ3 facility prevalence (listing-level and unique property group_id level)."""
    home = focus_area.home_subdistrict
    focus_df = clean_df.loc[clean_df["subdistrict"].isin(set(focus_area.all_subdistricts))]
    area_label = f"Area sekitar ({home} + {len(focus_area.neighbor_subdistricts)} tetangga)"

    # Determine deterministic sort order by prevalence in focus area (desc), then code (asc)
    order_scores: dict[str, float] = {}
    if len(focus_df) > 0:
        for spec in CURATED_FACILITIES:
            order_scores[spec.code] = float(np.mean(_facility_mask(focus_df, spec)))
    ordered_specs = sorted(
        CURATED_FACILITIES,
        key=lambda spec: (-order_scores.get(spec.code, 0.0), spec.code),
    )

    scopes = (
        (home, clean_df.loc[clean_df["subdistrict"] == home]),
        (area_label, focus_df),
        ("Surabaya keseluruhan", clean_df),
    )

    rows: list[dict[str, Any]] = []
    for scope_name, scope_df in scopes:
        n_total = int(len(scope_df))
        n_prop_total = int(scope_df["group_id"].nunique()) if n_total > 0 else 0
        for spec in ordered_specs:
            mask = _facility_mask(scope_df, spec)
            n_ada = int(np.sum(mask))
            # Unique property (group_id) prevalence: property has facility if any room in group has it
            if n_total > 0:
                prop_series = pd.Series(mask, index=scope_df.index).groupby(scope_df["group_id"]).any()
                n_prop_ada = int(prop_series.sum())
            else:
                n_prop_ada = 0

            if n_total < min_group_n:
                pct_listing = ""
                pct_prop = ""
                status = INSUFFICIENT_DATA_LABEL
            else:
                pct_listing = f"{(n_ada / n_total) * 100.0:.1f}"
                pct_prop = f"{(n_prop_ada / n_prop_total) * 100.0:.1f}" if n_prop_total >= min_group_n else ""
                status = SUFFICIENT_DATA_LABEL

            rows.append(
                {
                    "cakupan": scope_name,
                    "kode_fasilitas": spec.code,
                    "nama_fasilitas": spec.label_id,
                    "kategori": spec.category,
                    "n_iklan_ada": n_ada,
                    "n_iklan_total": n_total,
                    "persen_iklan": pct_listing,
                    "n_properti_ada": n_prop_ada,
                    "n_properti_total": n_prop_total,
                    "persen_properti": pct_prop,
                    "status_sampel": status,
                    "kost_umik_susi": kost_facility_value(spec.code, snapshot),
                }
            )
    return rows


PRICE_POSITION_FIELDS: list[str] = [
    "segmen",
    "status_ac",
    "status_kamar_mandi",
    "tanggal_snapshot",
    "n_kamar_kost",
    "n_tersedia",
    "n_terisi",
    "n_belum_terkonfirmasi",
    "n_status_simulasi",
    "n_kamar_berharga",
    "harga_kost_min_rp",
    "harga_kost_median_rp",
    "harga_kost_maks_rp",
    "n_di_bawah_p25",
    "n_di_p25_p75",
    "n_di_atas_p75",
    "n_kamar_berukuran",
    "luas_kost_min_m2",
    "luas_kost_maks_m2",
    "harga_per_m2_kost_min_rp",
    "harga_per_m2_kost_maks_rp",
    "wilayah_pasar",
    "n_iklan_pasar",
    "median_pasar_rp",
    "p25_pasar_rp",
    "p75_pasar_rp",
    "n_iklan_pasar_berukuran",
    "median_luas_pasar_m2",
    "p25_luas_pasar_m2",
    "p75_luas_pasar_m2",
    "median_harga_per_m2_pasar_rp",
    "p25_harga_per_m2_pasar_rp",
    "p75_harga_per_m2_pasar_rp",
    "status_sampel",
]


def _number_text(value: float, digits: int) -> str:
    text = f"{value:.{digits}f}"
    return text.rstrip("0").rstrip(".") if "." in text else text


def _percentiles(values: np.ndarray) -> tuple[float, float, float]:
    p25, median, p75 = np.percentile(values, [25, 50, 75])
    return float(p25), float(median), float(p75)


def compute_price_position(
    clean_df: pd.DataFrame,
    focus_area: FocusArea,
    snapshot: KostSnapshot,
    *,
    min_group_n: int = MIN_GROUP_N,
) -> list[dict[str, Any]]:
    """Position of Kost Umik Susi room prices against the home subdistrict market (RA15).

    A snapshot on one date, not a judgement of the prices. The market side
    follows the n >= min_group_n rule; the Kost Umik Susi side is the
    manager's own public catalogue data and is shown as it is.
    """
    home = focus_area.home_subdistrict
    market = clean_df.loc[clean_df["subdistrict"] == home]

    segments: list[tuple[str, str, str, Any, Any]] = []
    for ac_label in AC_STATUS_ORDER:
        for bath_label in BATH_STATUS_ORDER:
            segments.append(
                (f"{ac_label} + {bath_label}", ac_label, bath_label, ac_label == "AC", bath_label == "KM Dalam")
            )
    segments.append(("Semua", "Semua", "Semua", None, None))

    rows: list[dict[str, Any]] = []
    for name, ac_label, bath_label, ac_flag, kmd_flag in segments:
        if ac_flag is None:
            seg_market = market
            seg_rooms: list[SnapshotRoom] = list(snapshot.rooms)
        else:
            seg_market = market.loc[(market["is_ac"] == ac_flag) & (market["is_kmd"] == kmd_flag)]
            seg_rooms = [room for room in snapshot.rooms if room.is_ac == ac_flag and room.is_kmd == kmd_flag]

        row: dict[str, Any] = {field: "" for field in PRICE_POSITION_FIELDS}
        row.update(
            {
                "segmen": name,
                "status_ac": ac_label,
                "status_kamar_mandi": bath_label,
                "tanggal_snapshot": snapshot.snapshot_date,
                "wilayah_pasar": home,
            }
        )

        # Kost Umik Susi side.
        real_status = [room for room in seg_rooms if not room.status_simulated]
        row["n_kamar_kost"] = len(seg_rooms)
        row["n_tersedia"] = sum(1 for room in real_status if room.status == SNAPSHOT_STATUS_ORDER[0])
        row["n_terisi"] = sum(1 for room in real_status if room.status == SNAPSHOT_STATUS_ORDER[1])
        row["n_belum_terkonfirmasi"] = sum(1 for room in real_status if room.status == SNAPSHOT_STATUS_ORDER[2])
        row["n_status_simulasi"] = len(seg_rooms) - len(real_status)
        prices = [room.monthly_price for room in seg_rooms if room.monthly_price is not None]
        row["n_kamar_berharga"] = len(prices)
        if prices:
            row["harga_kost_min_rp"] = str(min(prices))
            row["harga_kost_median_rp"] = _format_int_rp(float(np.median(np.asarray(prices, dtype=np.float64))))
            row["harga_kost_maks_rp"] = str(max(prices))
        sized = [room for room in seg_rooms if room.area_m2 is not None]
        row["n_kamar_berukuran"] = len(sized)
        if sized:
            areas = [float(room.area_m2) for room in sized]  # type: ignore[arg-type]
            row["luas_kost_min_m2"] = _number_text(min(areas), 2)
            row["luas_kost_maks_m2"] = _number_text(max(areas), 2)
            per_m2 = [room.monthly_price / room.area_m2 for room in sized if room.monthly_price is not None]  # type: ignore[operator]
            if per_m2:
                row["harga_per_m2_kost_min_rp"] = _format_int_rp(min(per_m2))
                row["harga_per_m2_kost_maks_rp"] = _format_int_rp(max(per_m2))

        # Market side (home subdistrict), n >= min_group_n.
        n_market = int(len(seg_market))
        row["n_iklan_pasar"] = n_market
        status = SUFFICIENT_DATA_LABEL
        if n_market >= min_group_n:
            p25, median, p75 = _percentiles(seg_market[TARGET_COLUMN].to_numpy(dtype=np.float64))
            row["median_pasar_rp"] = _format_int_rp(median)
            row["p25_pasar_rp"] = _format_int_rp(p25)
            row["p75_pasar_rp"] = _format_int_rp(p75)
            low = int(row["p25_pasar_rp"])
            high = int(row["p75_pasar_rp"])
            row["n_di_bawah_p25"] = sum(1 for price in prices if price < low)
            row["n_di_p25_p75"] = sum(1 for price in prices if low <= price <= high)
            row["n_di_atas_p75"] = sum(1 for price in prices if price > high)
        else:
            status = INSUFFICIENT_DATA_LABEL

        sizes = pd.to_numeric(seg_market["size_m2"], errors="coerce").to_numpy(dtype=np.float64)
        valid = np.isfinite(sizes) & (sizes > 0)
        n_sized = int(np.sum(valid))
        row["n_iklan_pasar_berukuran"] = n_sized
        if n_sized >= min_group_n:
            sized_prices = seg_market[TARGET_COLUMN].to_numpy(dtype=np.float64)[valid]
            a25, amed, a75 = _percentiles(sizes[valid])
            row["median_luas_pasar_m2"] = _number_text(amed, 1)
            row["p25_luas_pasar_m2"] = _number_text(a25, 1)
            row["p75_luas_pasar_m2"] = _number_text(a75, 1)
            m25, mmed, m75 = _percentiles(sized_prices / sizes[valid])
            row["median_harga_per_m2_pasar_rp"] = _format_int_rp(mmed)
            row["p25_harga_per_m2_pasar_rp"] = _format_int_rp(m25)
            row["p75_harga_per_m2_pasar_rp"] = _format_int_rp(m75)
        elif status == SUFFICIENT_DATA_LABEL:
            status = f"harga {SUFFICIENT_DATA_LABEL}; luas {INSUFFICIENT_DATA_LABEL}"

        row["status_sampel"] = status
        rows.append(row)
    return rows


def compute_bq4_chatbot_intents(
    *,
    chatbot_simulated_path: Path = DEFAULT_SIMULATED_PATH,
    chatbot_clean_path: Path | None = DEFAULT_CLEAN_PATH,
    min_group_n: int = MIN_GROUP_N,
) -> list[dict[str, Any]]:
    """Compute BQ4 intent distribution from Spec 8 chatbot question dataset (honest source breakdown)."""
    rows_loaded, pre_issues = load_sources(sim_path=chatbot_simulated_path, clean_path=chatbot_clean_path)
    if pre_issues:
        first = pre_issues[0]
        raise MarketAnalysisError(
            f"Gagal memuat dataset pertanyaan chatbot Spec 8: {first.format_line()}"
        )
    if not rows_loaded:
        raise MarketAnalysisError(
            "Dataset pertanyaan chatbot Spec 8 kosong; periksa data/simulated/chatbot-questions/questions.csv."
        )

    total_rows = len(rows_loaded)
    total_real = sum(1 for r in rows_loaded if r.source_type == "real_anonymized")
    total_interview = sum(1 for r in rows_loaded if r.source_type == "interview_informed")
    total_team = sum(1 for r in rows_loaded if r.source_type == "team_authored")

    source_disclosure = (
        f"Gabungan Spec 8: {total_team} team_authored + {total_interview} interview_informed + "
        f"{total_real} real_anonymized (sebagian besar buatan tim; perkiraan, bukan perilaku pengunjung nyata)."
    )

    stats: list[dict[str, Any]] = []
    for intent in INTENTS:
        subset = [r for r in rows_loaded if r.intent == intent]
        n_baris = len(subset)
        n_groups = len({r.paraphrase_group for r in subset})
        n_team = sum(1 for r in subset if r.source_type == "team_authored")
        n_interview = sum(1 for r in subset if r.source_type == "interview_informed")
        n_real = sum(1 for r in subset if r.source_type == "real_anonymized")
        answerable = subset[0].answerable if subset else ""

        if n_baris < min_group_n:
            pct = ""
            status = INSUFFICIENT_DATA_LABEL
        else:
            pct = f"{(n_baris / total_rows) * 100.0:.1f}"
            status = SUFFICIENT_DATA_LABEL

        stats.append(
            {
                "intent": intent,
                "label_bahasa_indonesia": INTENT_LABELS_ID.get(intent, intent),
                "answerable_saat_dibuat": answerable,
                "n_baris": n_baris,
                "persen_baris": pct,
                "n_grup_parafrasa": n_groups,
                "n_team_authored": n_team,
                "n_interview_informed": n_interview,
                "n_real_anonymized": n_real,
                "status_sampel": status,
                "catatan_sumber": source_disclosure,
            }
        )

    # Sort deterministically by n_baris descending, then intent ascending
    stats.sort(key=lambda item: (-int(item["n_baris"]), str(item["intent"])))
    return stats


def write_deterministic_csv(path: Path, fieldnames: list[str], rows: list[dict[str, Any]]) -> None:
    """Write UTF-8 (no BOM) CSV with LF line endings and deterministic column ordering."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=fieldnames,
            lineterminator="\n",
            extrasaction="raise",
        )
        writer.writeheader()
        for row in rows:
            writer.writerow(row)
