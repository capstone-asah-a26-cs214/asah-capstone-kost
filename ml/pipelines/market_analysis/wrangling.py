"""4-stage data wrangling (Gathering, Assessing, Cleaning, Sanity Checks) for Spec 7."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from pipelines.market_analysis.schema import (
    ALL_QUALITY_FLAG_COLUMNS,
    KEY_ASSESSING_COLUMNS,
    REQUIRED_MARKET_COLUMNS,
    MarketAnalysisError,
)
from pipelines.price_prediction.data import (
    GROUPING_RULE_DESCRIPTION,
    _normalize_text,
    _parse_flag_series,
    build_group_ids,
    compute_sha256,
    is_excluded_property_category,
)
from pipelines.price_prediction.schema import (
    FILTER_FLAG_COLUMNS,
    PROPERTY_CATEGORY_COLUMN,
    TARGET_COLUMN,
)


@dataclass(frozen=True)
class WrangledMarketData:
    """Cleaned market dataframe plus aggregate wrangling and sanity-check tables."""

    source_filename: str
    sha256: str
    scraped_at_min: str | None
    scraped_at_max: str | None
    raw_rows: int
    raw_cols: int
    clean_rows: int
    unique_groups: int
    clean_df: pd.DataFrame
    wrangling_rows: list[dict[str, Any]]
    sanity_rows: list[dict[str, Any]]


def _classify_size_band(size_value: float) -> str:
    if not np.isfinite(size_value) or size_value <= 0.0:
        return "Ukuran tidak tercatat"
    if size_value < 12.0:
        return "Kecil (<12 m2)"
    if size_value < 16.0:
        return "Sedang (12-<16 m2)"
    return "Besar (>=16 m2)"


def _binary_series(df: pd.DataFrame, col: str) -> np.ndarray:
    if col not in df.columns:
        return np.zeros(len(df), dtype=bool)
    vals = pd.to_numeric(df[col], errors="coerce").fillna(0.0).to_numpy(dtype=np.float64)
    return vals >= 1.0


def _normalize_electricity_status(value: Any) -> str:
    text = _normalize_text(value).casefold()
    if text == "termasuk":
        return "termasuk"
    if text in {"tidak", "tidak_termasuk", "tidak termasuk"}:
        return "tidak"
    return "tidak_diketahui"


def _read_price_eval_reference(price_eval_path: Path | None) -> dict[str, Any] | None:
    if price_eval_path is None:
        return None
    if not price_eval_path.exists() or not price_eval_path.is_file():
        raise MarketAnalysisError(
            f"Berkas evaluasi model harga tidak ditemukan: {price_eval_path.name}. "
            "Jalankan atau periksa path --price-eval."
        )
    try:
        return json.loads(price_eval_path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        raise MarketAnalysisError(
            f"Gagal membaca JSON evaluasi model harga ({price_eval_path.name}): {exc.__class__.__name__}."
        ) from exc


def wrangle_market_dataset(
    data_path: Path,
    *,
    price_eval_path: Path | None = None,
) -> WrangledMarketData:
    """Run Gathering, Assessing, Cleaning, and Sanity Checks on the external Mamikos CSV."""
    if not data_path.exists() or not data_path.is_file():
        raise MarketAnalysisError(f"Berkas dataset tidak ditemukan atau bukan berkas: {data_path.name}")

    sha256 = compute_sha256(data_path)
    try:
        raw_df = pd.read_csv(data_path, encoding="utf-8-sig", low_memory=False)
    except Exception as exc:  # noqa: BLE001
        raise MarketAnalysisError(
            f"Gagal membaca berkas CSV ({data_path.name}): {exc.__class__.__name__}."
        ) from exc

    if raw_df.empty:
        raise MarketAnalysisError("Berkas CSV kosong (0 baris).")

    missing_required = [col for col in REQUIRED_MARKET_COLUMNS if col not in raw_df.columns]
    if missing_required:
        raise MarketAnalysisError(
            f"Kolom wajib tidak lengkap di berkas CSV: {missing_required}"
        )

    raw_rows, raw_cols = int(raw_df.shape[0]), int(raw_df.shape[1])

    scraped_at_min: str | None = None
    scraped_at_max: str | None = None
    if "scraped_at" in raw_df.columns:
        scraped_values = sorted(
            text for text in (_normalize_text(v) for v in raw_df["scraped_at"].tolist()) if text
        )
        if scraped_values:
            scraped_at_min = scraped_values[0]
            scraped_at_max = scraped_values[-1]

    wrangling_rows: list[dict[str, Any]] = []

    def add_row(stage: str, metric: str, value: Any, unit: str, note: str) -> None:
        wrangling_rows.append(
            {
                "tahap": stage,
                "metrik": metric,
                "nilai": str(value),
                "satuan": unit,
                "catatan": note,
            }
        )

    # --- 1. GATHERING ---
    add_row(
        "gathering",
        "berkas_sumber",
        data_path.name,
        "teks",
        "Dataset eksternal di luar repo (hasil scraping Mamikos oleh anggota tim Andi sekitar 12 Nov 2026; tidak disalin/di-commit ke repo).",
    )
    add_row("gathering", "sha256_berkas", sha256, "hex", "Sidik jari integritas berkas masukan.")
    add_row("gathering", "jumlah_baris_mentah", raw_rows, "baris", "Total baris sebelum penyaringan kualitas.")
    add_row("gathering", "jumlah_kolom_mentah", raw_cols, "kolom", "Total kolom pada berkas masukan.")
    if scraped_at_min and scraped_at_max:
        add_row(
            "gathering",
            "rentang_scraped_at",
            f"{scraped_at_min} s.d. {scraped_at_max}",
            "waktu_utc",
            "Potret satu waktu pengambilan (single-snapshot), bukan deret waktu musiman.",
        )

    # --- 2. ASSESSING (on raw data) ---
    for col in KEY_ASSESSING_COLUMNS:
        if col in raw_df.columns:
            null_count = int(raw_df[col].isna().sum())
            add_row(
                "assessing",
                f"nilai_kosong_{col}",
                null_count,
                "baris",
                f"Jumlah nilai kosong/NaN pada kolom {col} sebelum cleaning.",
            )

    if "listing_id" in raw_df.columns:
        unique_listing_ids = int(raw_df["listing_id"].nunique(dropna=True))
        dup_listing_ids = raw_rows - unique_listing_ids
        add_row(
            "assessing",
            "listing_id_unik",
            unique_listing_ids,
            "iklan",
            f"Duplikat persis listing_id = {dup_listing_ids} baris.",
        )

    for flag_col in ALL_QUALITY_FLAG_COLUMNS:
        if flag_col in raw_df.columns:
            flag_count = int(np.sum(_parse_flag_series(raw_df[flag_col])))
            add_row(
                "assessing",
                f"cacah_{flag_col}",
                flag_count,
                "baris",
                "Jumlah baris bertanda True pada flag kualitas bawaan dataset.",
            )

    if "title_price_unit" in raw_df.columns:
        unit_counts = raw_df["title_price_unit"].fillna("kosong").astype(str).str.strip().value_counts()
        unit_summary = "; ".join(f"{k}={int(v)}" for k, v in sorted(unit_counts.items()))
        add_row(
            "assessing",
            "sebaran_title_price_unit",
            unit_summary,
            "baris",
            "Satuan harga pada judul iklan sebelum dinormalkan ke price_monthly.",
        )

    if "title_price" in raw_df.columns and "title_price_unit" in raw_df.columns:
        bulan_mask = raw_df["title_price_unit"].astype(str).str.strip().str.lower() == "bulan"
        bulan_n = int(np.sum(bulan_mask))
        if bulan_n > 0:
            tp = pd.to_numeric(raw_df.loc[bulan_mask, "title_price"], errors="coerce")
            pm = pd.to_numeric(raw_df.loc[bulan_mask, TARGET_COLUMN], errors="coerce")
            valid_pair = tp.notna() & pm.notna() & (pm > 0)
            diff_abs = (tp[valid_pair] - pm[valid_pair]).abs()
            exact_n = int((diff_abs == 0).sum())
            diff_gt0 = int((diff_abs > 0).sum())
            diff_gt10pct = int(((diff_abs / pm[valid_pair]) > 0.10).sum())
            add_row(
                "assessing",
                "konsistensi_price_monthly_vs_title_price_bulanan",
                f"cocok={exact_n}; beda>0={diff_gt0}; beda>10%={diff_gt10pct}",
                "baris",
                f"Dari {bulan_n} iklan bersatuan judul 'bulan'; perbedaan >10% dicatat sebagai flag_price_title_mismatch atau variasi promo/diskon.",
            )

    if PROPERTY_CATEGORY_COLUMN in raw_df.columns:
        cat_counts = raw_df[PROPERTY_CATEGORY_COLUMN].fillna("kosong").astype(str).str.strip().value_counts()
        cat_summary = "; ".join(f"{k}={int(v)}" for k, v in sorted(cat_counts.items()))
        add_row(
            "assessing",
            "sebaran_property_category",
            cat_summary,
            "baris",
            "Baris property_category=kontrakan (rumah sewa utuh) dikeluarkan pada Tahap 1 cleaning agar BQ1-BQ3 khusus pasar kamar kost dan konsisten dengan price-prediction v3.",
        )

    # --- 3. CLEANING (exact same 3-stage kos-only filtering as price-prediction v3, RA9) ---
    kontrakan_mask_raw = is_excluded_property_category(raw_df[PROPERTY_CATEGORY_COLUMN])
    dropped_kontrakan = int(np.sum(kontrakan_mask_raw))
    # Count overlap between kontrakan and quality flags for transparent comparison against v1/v2
    raw_flag_any = (
        _parse_flag_series(raw_df["flag_price_any"])
        | _parse_flag_series(raw_df["flag_size_invalid"])
        | _parse_flag_series(raw_df["flag_coord_invalid"])
        | ~(
            np.isfinite(pd.to_numeric(raw_df["latitude"], errors="coerce").to_numpy(dtype=np.float64))
            & np.isfinite(pd.to_numeric(raw_df["longitude"], errors="coerce").to_numpy(dtype=np.float64))
        )
    )
    kontrakan_with_quality_flag = int(np.sum(kontrakan_mask_raw & raw_flag_any))
    kontrakan_clean_impact = dropped_kontrakan - kontrakan_with_quality_flag

    df_in_scope = raw_df.loc[~kontrakan_mask_raw].reset_index(drop=True)
    after_scope_rows = int(len(df_in_scope))
    if after_scope_rows == 0:
        raise MarketAnalysisError(
            "Seluruh baris pada berkas CSV termasuk kategori terlarang (kontrakan); tidak ada iklan kamar kost tersisa."
        )

    prices_raw = pd.to_numeric(df_in_scope[TARGET_COLUMN], errors="coerce").to_numpy(dtype=np.float64)
    valid_price_mask = np.isfinite(prices_raw) & (prices_raw > 0.0)
    dropped_invalid_price = int(np.sum(~valid_price_mask))
    df_price_valid = df_in_scope.loc[valid_price_mask].reset_index(drop=True)
    after_valid_price_rows = int(len(df_price_valid))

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
    clean_rows = int(len(clean_df))

    if clean_rows == 0:
        raise MarketAnalysisError(
            "Seluruh baris gugur pada tahap cleaning cakupan/harga/flag; tidak ada data tersisa untuk analisis."
        )

    # Normalize key columns and attach group_id + derived flags for analysis
    clean_df = clean_df.copy()
    clean_df["subdistrict"] = [_normalize_text(v) for v in clean_df["subdistrict"].tolist()]
    clean_df[TARGET_COLUMN] = pd.to_numeric(clean_df[TARGET_COLUMN], errors="coerce").astype(np.float64)
    clean_df["latitude"] = pd.to_numeric(clean_df["latitude"], errors="coerce").astype(np.float64)
    clean_df["longitude"] = pd.to_numeric(clean_df["longitude"], errors="coerce").astype(np.float64)
    clean_df["size_m2"] = pd.to_numeric(clean_df["size_m2"], errors="coerce").astype(np.float64)
    clean_df["group_id"] = build_group_ids(clean_df)
    clean_df["is_ac"] = _binary_series(clean_df, "fac_room_ac")
    clean_df["is_kmd"] = _binary_series(clean_df, "fac_bath_k_mandi_dalam")
    clean_df["is_wifi"] = _binary_series(clean_df, "fac_share_wifi") | _binary_series(clean_df, "fac_room_wifi")
    clean_df["size_band"] = [_classify_size_band(v) for v in clean_df["size_m2"].tolist()]
    clean_df["electricity_norm"] = [_normalize_electricity_status(v) for v in clean_df["electricity_included"].tolist()]

    group_vc = pd.Series(clean_df["group_id"]).value_counts()
    unique_groups = int(len(group_vc))
    multi_listing_groups = int((group_vc > 1).sum())
    extra_rows_in_multi = int((group_vc[group_vc > 1] - 1).sum())
    max_listings_per_group = int(group_vc.max())

    # Assessing: group_id duplication & descriptive price outliers on clean data
    add_row(
        "assessing",
        "duplikasi_group_id_properti",
        f"grup_unik={unique_groups}; grup_multi_iklan={multi_listing_groups}; baris_ekstra={extra_rows_in_multi}; maks_per_grup={max_listings_per_group}",
        "grup_dan_baris",
        f"Aturan sama dengan price-prediction ({GROUPING_RULE_DESCRIPTION}). Satu kost bisa memasang lebih dari satu tipe kamar; tidak dihapus melainkan dilaporkan juga versi unik per properti di BQ3.",
    )

    clean_prices = clean_df[TARGET_COLUMN].to_numpy(dtype=np.float64)
    q25, q50, q75, p99 = np.percentile(clean_prices, [25, 50, 75, 99])
    iqr = float(q75 - q25)
    upper_iqr = float(q75 + 1.5 * iqr)
    iqr_outlier_n = int(np.sum(clean_prices > upper_iqr))
    p99_outlier_n = int(np.sum(clean_prices > p99))
    add_row(
        "assessing",
        "outlier_harga_iqr_dan_p99",
        f"di_atas_Q3+1.5IQR(Rp{int(round(upper_iqr)):,})={iqr_outlier_n}; di_atas_P99(Rp{int(round(p99)):,})={p99_outlier_n}".replace(",", "."),
        "baris",
        "Dilaporkan secara deskriptif tanpa pembuangan tambahan (kost eksklusif Surabaya sah berada di atas batas IQR); statistik utama memakai median dan P25-P75 agar tahan outlier.",
    )

    # Cleaning funnel rows (3 stages matching price-prediction v3, RA9)
    add_row(
        "cleaning",
        "tahap_1_dibuang_kontrakan",
        dropped_kontrakan,
        "baris",
        (
            f"Membuang property_category=kontrakan (rumah sewa utuh); tersisa {after_scope_rows} baris kos. "
            f"Sebanyak {kontrakan_with_quality_flag} baris kontrakan juga bertanda flag kualitas sehingga "
            f"dampak bersih terhadap penyaringan sebelumnya adalah -{kontrakan_clean_impact} baris."
        ),
    )
    add_row(
        "cleaning",
        "tahap_2_dibuang_harga_tidak_valid",
        dropped_invalid_price,
        "baris",
        f"Membuang price_monthly kosong/non-numerik/<=0 pada data kos; tersisa {after_valid_price_rows} baris.",
    )
    add_row(
        "cleaning",
        "tahap_3_dibuang_flag_kualitas_dan_koordinat",
        dropped_quality_union,
        "baris",
        (
            f"Gabungan flag_price_any ({int(np.sum(flag_masks['flag_price_any']))}), "
            f"flag_size_invalid ({int(np.sum(flag_masks['flag_size_invalid']))}), "
            f"flag_coord_invalid ({int(np.sum(flag_masks['flag_coord_invalid']))}), "
            f"dan koordinat kosong ({int(np.sum(missing_coord_mask))}) pada data kos."
        ),
    )
    add_row(
        "cleaning",
        "jumlah_baris_bersih_akhir",
        clean_rows,
        "baris",
        (
            f"Retensi {clean_rows / raw_rows * 100:.2f}% dari {raw_rows} baris mentah "
            f"({clean_rows / after_scope_rows * 100:.2f}% dari {after_scope_rows} baris kos; "
            f"{unique_groups} grup properti unik; {int(clean_df['subdistrict'].nunique())} kecamatan)."
        ),
    )

    # --- 4. SANITY CHECKS (Memeriksa ketepatan) ---
    sanity_rows: list[dict[str, Any]] = []

    def add_check(code: str, name: str, status: str, measured: str, threshold: str, note: str) -> None:
        sanity_rows.append(
            {
                "kode_cek": code,
                "pemeriksaan": name,
                "status": status,
                "nilai_terukur": measured,
                "batas_atau_acuan": threshold,
                "catatan": note,
            }
        )

    # Consistency between summary boolean columns and fac_* binary flags (if columns exist)
    consistency_specs = (
        ("SC01", "Konsistensi has_ac vs fac_room_ac", "has_ac", clean_df["is_ac"].to_numpy(dtype=bool)),
        (
            "SC02",
            "Konsistensi has_private_bathroom vs fac_bath_k_mandi_dalam",
            "has_private_bathroom",
            clean_df["is_kmd"].to_numpy(dtype=bool),
        ),
        (
            "SC03",
            "Konsistensi has_wifi vs (fac_share_wifi | fac_room_wifi)",
            "has_wifi",
            clean_df["is_wifi"].to_numpy(dtype=bool),
        ),
        (
            "SC04",
            "Konsistensi has_car_parking vs fac_park_parkir_mobil",
            "has_car_parking",
            _binary_series(clean_df, "fac_park_parkir_mobil"),
        ),
        (
            "SC05",
            "Konsistensi has_hot_water vs (fac_bath_air_panas | fac_room_water_heater)",
            "has_hot_water",
            _binary_series(clean_df, "fac_bath_air_panas") | _binary_series(clean_df, "fac_room_water_heater"),
        ),
    )
    for code, label, summary_col, fac_mask in consistency_specs:
        if summary_col in clean_df.columns:
            summary_mask = _parse_flag_series(clean_df[summary_col])
            mismatches = int(np.sum(summary_mask != fac_mask))
            add_check(
                code,
                label,
                "LULUS" if mismatches == 0 else "CATATAN",
                f"{mismatches} selisih dari {clean_rows} baris",
                "0 selisih",
                "Memastikan indikator fasilitas biner yang dipakai analisis selaras dengan kolom ringkasan dataset.",
            )

    # Mutual exclusivity note: k_mandi_dalam vs k_mandi_luar
    if "fac_bath_k_mandi_luar" in clean_df.columns:
        kmd = clean_df["is_kmd"].to_numpy(dtype=bool)
        kml = _binary_series(clean_df, "fac_bath_k_mandi_luar")
        both_zero = int(np.sum(~kmd & ~kml))
        both_one = int(np.sum(kmd & kml))
        add_check(
            "SC06",
            "Eksklusivitas fac_bath_k_mandi_dalam vs fac_bath_k_mandi_luar",
            "LULUS" if (both_zero == 0 and both_one == 0) else "CATATAN",
            f"keduanya_0={both_zero}; keduanya_1={both_one}",
            "Idealnya 0; ditangani dengan definisi KM Dalam = fac_bath_k_mandi_dalam==1",
            "Karena has_private_bathroom cocok 100% dengan fac_bath_k_mandi_dalam, BQ1-BQ2 memisah 'KM Dalam' vs 'KM Luar / lainnya' (RA4).",
        )

    # Plausible subdistrict medians
    sub_medians = clean_df.groupby("subdistrict")[TARGET_COLUMN].median()
    min_med = float(sub_medians.min())
    max_med = float(sub_medians.max())
    plausible = 300_000.0 <= min_med and max_med <= 5_000_000.0
    add_check(
        "SC07",
        "Kewajaran rentang median harga per kecamatan",
        "LULUS" if plausible else "CATATAN",
        f"Rp{int(round(min_med)):,} s.d. Rp{int(round(max_med)):,}".replace(",", "."),
        "Rp300.000 s.d. Rp5.000.000 per bulan",
        f"Diperiksa di seluruh {len(sub_medians)} kecamatan pada data bersih.",
    )

    # Directional sanity: AC > Non-AC and KMD > KM Luar
    ac_prices = clean_df.loc[clean_df["is_ac"], TARGET_COLUMN]
    non_ac_prices = clean_df.loc[~clean_df["is_ac"], TARGET_COLUMN]
    if len(ac_prices) > 0 and len(non_ac_prices) > 0:
        med_ac = float(ac_prices.median())
        med_non = float(non_ac_prices.median())
        add_check(
            "SC08",
            "Arah harga median kamar AC lebih tinggi daripada Non-AC",
            "LULUS" if med_ac > med_non else "CATATAN",
            f"AC=Rp{int(round(med_ac)):,} vs Non-AC=Rp{int(round(med_non)):,}".replace(",", "."),
            "median AC > median Non-AC",
            "Pemeriksaan arah ekonomi dasar pada keseluruhan data bersih Surabaya.",
        )

    kmd_prices = clean_df.loc[clean_df["is_kmd"], TARGET_COLUMN]
    non_kmd_prices = clean_df.loc[~clean_df["is_kmd"], TARGET_COLUMN]
    if len(kmd_prices) > 0 and len(non_kmd_prices) > 0:
        med_kmd = float(kmd_prices.median())
        med_non_kmd = float(non_kmd_prices.median())
        add_check(
            "SC09",
            "Arah harga median KM Dalam lebih tinggi daripada KM Luar / lainnya",
            "LULUS" if med_kmd > med_non_kmd else "CATATAN",
            f"KMD=Rp{int(round(med_kmd)):,} vs Non-KMD=Rp{int(round(med_non_kmd)):,}".replace(",", "."),
            "median KM Dalam > median KM Luar / lainnya",
            "Pemeriksaan arah ekonomi dasar pada keseluruhan data bersih Surabaya.",
        )

    # Cross-check against price-eval.json (if supplied and matching SHA-256)
    eval_data = _read_price_eval_reference(price_eval_path)
    if eval_data is not None:
        eval_ds = eval_data.get("dataset", {})
        eval_rows = eval_ds.get("row_counts", {}).get("valid_rows")
        eval_groups = eval_ds.get("group_counts", {}).get("total_groups")
        eval_sha = eval_ds.get("sha256")
        eval_iter = eval_data.get("iteration", 3)
        if eval_sha == sha256:
            matched = (eval_rows == clean_rows) and (eval_groups == unique_groups)
            add_check(
                "SC10",
                f"Kecocokan baris bersih & group_id dengan ml/artifacts/price-eval.json (v{eval_iter})",
                "LULUS" if matched else "CATATAN",
                f"baris={clean_rows} (eval={eval_rows}); grup={unique_groups} (eval={eval_groups})",
                "Identik dengan spec price-prediction",
                f"Memastikan aturan penyaringan kos-saja dan pengelompokan properti sama persis dengan model prediksi harga v{eval_iter}.",
            )
        else:
            add_check(
                "SC10",
                f"Kecocokan berkas masukan terhadap ml/artifacts/price-eval.json (v{eval_iter})",
                "CATATAN",
                f"baris={clean_rows}; grup={unique_groups} (SHA-256 berbeda dari eval resmi)",
                "Cocok saat memakai berkas resmi yang sama",
                "Normal pada pengujian dengan data sintetis.",
            )

    # SC11: Verify zero kontrakan rows remain in clean_df
    remaining_kontrakan = int(np.sum(is_excluded_property_category(clean_df[PROPERTY_CATEGORY_COLUMN])))
    add_check(
        "SC11",
        "Nol baris property_category=kontrakan pada data bersih BQ1-BQ3",
        "LULUS" if remaining_kontrakan == 0 else "CATATAN",
        f"{remaining_kontrakan} baris kontrakan dari {clean_rows} baris",
        "0 baris kontrakan",
        "Memastikan seluruh angka BQ1-BQ3 hanya mencakup iklan kamar kost (RA9).",
    )

    return WrangledMarketData(
        source_filename=data_path.name,
        sha256=sha256,
        scraped_at_min=scraped_at_min,
        scraped_at_max=scraped_at_max,
        raw_rows=raw_rows,
        raw_cols=raw_cols,
        clean_rows=clean_rows,
        unique_groups=unique_groups,
        clean_df=clean_df,
        wrangling_rows=wrangling_rows,
        sanity_rows=sanity_rows,
    )
