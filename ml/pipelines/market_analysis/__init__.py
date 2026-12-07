"""Offline market analysis pipeline for Spec 7 (room-data-analysis)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from pipelines.chatbot_dataset.validate import DEFAULT_CLEAN_PATH, DEFAULT_SIMULATED_PATH
from pipelines.market_analysis.analysis import (
    PRICE_POSITION_FIELDS,
    PriceModelReference,
    compute_bq1_price_segments,
    compute_bq2_ac_gap,
    compute_bq3_facilities,
    compute_bq4_chatbot_intents,
    compute_price_position,
    load_price_model_reference,
    write_deterministic_csv,
)
from pipelines.market_analysis.charts import generate_all_charts
from pipelines.market_analysis.location_lookup import FocusArea, resolve_focus_subdistricts
from pipelines.market_analysis.schema import (
    CSV_BQ1_PRICES,
    CSV_BQ2_AC_GAP,
    CSV_BQ3_FACILITIES,
    CSV_BQ4_INTENTS,
    CSV_PRICE_POSITION,
    CSV_SANITY_CHECKS,
    CSV_WRANGLING_SUMMARY,
    DEFAULT_NEIGHBOR_COUNT,
    DEFAULT_SEED,
    MIN_GROUP_N,
    MarketAnalysisError,
)
from pipelines.market_analysis.snapshot import KostSnapshot, load_kost_snapshot
from pipelines.market_analysis.wrangling import wrangle_market_dataset
from pipelines.price_prediction.data import resolve_data_path
from pipelines.price_prediction.schema import PricePipelineError

ML_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ML_ROOT.parent
DEFAULT_OUT_DIR = REPO_ROOT / "data" / "clean" / "market-analysis"
DEFAULT_FIGURES_DIR = REPO_ROOT / "docs" / "analysis" / "figures"
DEFAULT_PRICE_EVAL_PATH = ML_ROOT / "artifacts" / "price-eval.json"


@dataclass(frozen=True)
class MarketAnalysisResult:
    """Summary of a completed market-analysis run (aggregate metadata only; zero coordinates)."""

    seed: int
    raw_rows: int
    clean_rows: int
    unique_groups: int
    focus_area: FocusArea
    model_ref: PriceModelReference
    csv_paths: dict[str, Path]
    figure_paths: dict[str, Path]
    row_counts: dict[str, int]


def run_market_analysis(
    *,
    data_path: Path | str | None = None,
    kost_env_path: Path | str | None = None,
    home_subdistrict: str | None = None,
    neighbor_count: int = DEFAULT_NEIGHBOR_COUNT,
    seed: int = DEFAULT_SEED,
    min_group_n: int = MIN_GROUP_N,
    out_dir: Path = DEFAULT_OUT_DIR,
    figures_dir: Path = DEFAULT_FIGURES_DIR,
    price_eval_path: Path = DEFAULT_PRICE_EVAL_PATH,
    chatbot_simulated_path: Path = DEFAULT_SIMULATED_PATH,
    chatbot_clean_path: Path | None = DEFAULT_CLEAN_PATH,
    environ: Mapping[str, str] | None = None,
    rooms_snapshot_path: Path | str | None = None,
    kost_profile_snapshot_path: Path | str | None = None,
) -> MarketAnalysisResult:
    """Run full 4-stage wrangling, BQ1-BQ4 aggregate calculations, and 4 Indonesian PNG charts.

    With ``rooms_snapshot_path`` (Revisi 2) the Kost Umik Susi column of BQ3 is
    filled from the snapshot, and the price position CSV and chart are added.
    """
    if min_group_n < 1:
        raise MarketAnalysisError("min_group_n harus >= 1.")
    if rooms_snapshot_path is None and kost_profile_snapshot_path is not None:
        raise MarketAnalysisError("--kost-profile-snapshot hanya dipakai bersama --rooms-snapshot.")
    snapshot: KostSnapshot | None = None
    if rooms_snapshot_path is not None:
        snapshot = load_kost_snapshot(rooms_snapshot_path, kost_profile_snapshot_path)

    try:
        resolved_csv = resolve_data_path(data_path, environ=environ)
    except PricePipelineError as exc:
        raise MarketAnalysisError(str(exc)) from exc

    # Load read-only references and validate inputs BEFORE writing any output files.
    model_ref = load_price_model_reference(price_eval_path)
    wrangled = wrangle_market_dataset(resolved_csv, price_eval_path=price_eval_path)
    focus_area = resolve_focus_subdistricts(
        wrangled.clean_df,
        kost_env_path=kost_env_path,
        home_subdistrict=home_subdistrict,
        neighbor_count=neighbor_count,
        environ=environ,
    )

    bq1_rows = compute_bq1_price_segments(wrangled.clean_df, focus_area, min_group_n=min_group_n)
    bq2_rows = compute_bq2_ac_gap(wrangled.clean_df, focus_area, model_ref, min_group_n=min_group_n)
    bq3_rows = compute_bq3_facilities(wrangled.clean_df, focus_area, min_group_n=min_group_n, snapshot=snapshot)
    position_rows = (
        compute_price_position(wrangled.clean_df, focus_area, snapshot, min_group_n=min_group_n)
        if snapshot is not None
        else None
    )
    bq4_rows = compute_bq4_chatbot_intents(
        chatbot_simulated_path=chatbot_simulated_path,
        chatbot_clean_path=chatbot_clean_path,
        min_group_n=min_group_n,
    )

    # Write all 6 aggregate CSV files atomically after all computations succeed.
    csv_specs: list[tuple[str, str, list[str], list[dict[str, Any]]]] = [
        (
            "wrangling",
            CSV_WRANGLING_SUMMARY,
            ["tahap", "metrik", "nilai", "satuan", "catatan"],
            wrangled.wrangling_rows,
        ),
        (
            "sanity",
            CSV_SANITY_CHECKS,
            ["kode_cek", "pemeriksaan", "status", "nilai_terukur", "batas_atau_acuan", "catatan"],
            wrangled.sanity_rows,
        ),
        (
            "bq1",
            CSV_BQ1_PRICES,
            [
                "cakupan",
                "kecamatan",
                "peran_wilayah",
                "status_ac",
                "status_kamar_mandi",
                "n_iklan",
                "n_grup_properti",
                "median_rp",
                "p25_rp",
                "p75_rp",
                "status_sampel",
            ],
            bq1_rows,
        ),
        (
            "bq2",
            CSV_BQ2_AC_GAP,
            [
                "tingkat_perbandingan",
                "wilayah",
                "kelompok_fasilitas",
                "n_ac",
                "n_non_ac",
                "jumlah_strata_valid",
                "median_ac_rp",
                "median_non_ac_rp",
                "selisih_rp",
                "selisih_persen",
                "status_sampel",
                "catatan",
            ],
            bq2_rows,
        ),
        (
            "bq3",
            CSV_BQ3_FACILITIES,
            [
                "cakupan",
                "kode_fasilitas",
                "nama_fasilitas",
                "kategori",
                "n_iklan_ada",
                "n_iklan_total",
                "persen_iklan",
                "n_properti_ada",
                "n_properti_total",
                "persen_properti",
                "status_sampel",
                "kost_umik_susi",
            ],
            bq3_rows,
        ),
        (
            "bq4",
            CSV_BQ4_INTENTS,
            [
                "intent",
                "label_bahasa_indonesia",
                "answerable_saat_dibuat",
                "n_baris",
                "persen_baris",
                "n_grup_parafrasa",
                "n_team_authored",
                "n_interview_informed",
                "n_real_anonymized",
                "status_sampel",
                "catatan_sumber",
            ],
            bq4_rows,
        ),
    ]
    if position_rows is not None:
        csv_specs.append(("posisi", CSV_PRICE_POSITION, PRICE_POSITION_FIELDS, position_rows))

    csv_paths: dict[str, Path] = {}
    row_counts: dict[str, int] = {}
    for key, filename, fieldnames, table_rows in csv_specs:
        target = out_dir / filename
        write_deterministic_csv(target, fieldnames, table_rows)
        csv_paths[key] = target
        row_counts[key] = len(table_rows)

    figure_paths = generate_all_charts(
        bq1_rows=bq1_rows,
        bq2_rows=bq2_rows,
        bq3_rows=bq3_rows,
        bq4_rows=bq4_rows,
        focus_area=focus_area,
        figures_dir=figures_dir,
        model_iteration=model_ref.iteration,
        position_rows=position_rows,
        snapshot=snapshot,
    )

    return MarketAnalysisResult(
        seed=seed,
        raw_rows=wrangled.raw_rows,
        clean_rows=wrangled.clean_rows,
        unique_groups=wrangled.unique_groups,
        focus_area=focus_area,
        model_ref=model_ref,
        csv_paths=csv_paths,
        figure_paths=figure_paths,
        row_counts=row_counts,
    )


__all__ = [
    "DEFAULT_FIGURES_DIR",
    "DEFAULT_OUT_DIR",
    "DEFAULT_PRICE_EVAL_PATH",
    "FocusArea",
    "MarketAnalysisError",
    "MarketAnalysisResult",
    "run_market_analysis",
]
