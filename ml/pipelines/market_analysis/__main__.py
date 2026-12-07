"""CLI entry point for Spec 7 room-data-analysis: python -m pipelines.market_analysis."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from pipelines.chatbot_dataset.validate import DEFAULT_CLEAN_PATH, DEFAULT_SIMULATED_PATH
from pipelines.market_analysis import (
    DEFAULT_FIGURES_DIR,
    DEFAULT_OUT_DIR,
    DEFAULT_PRICE_EVAL_PATH,
    MarketAnalysisError,
    run_market_analysis,
)
from pipelines.market_analysis.schema import (
    DEFAULT_NEIGHBOR_COUNT,
    DEFAULT_SEED,
    ENV_KOST_ENV_FILE,
    MIN_GROUP_N,
)
from pipelines.price_prediction.schema import ENV_DATA_PATH


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.market_analysis",
        description=(
            "Pipeline luring Spec 7 room-data-analysis: wrangling 4 tahap, "
            "agregat BQ1-BQ4 (aturan n>=10, tanpa baris iklan/koordinat), dan 4 grafik PNG; "
            "dengan potret Kost Umik Susi ditambah posisi harga (CSV ke-7, grafik ke-5)."
        ),
    )
    parser.add_argument(
        "--data",
        type=Path,
        default=None,
        help=(
            f"Path berkas CSV iklan kost eksternal di luar repo. "
            f"Jika kosong, dibaca dari env {ENV_DATA_PATH} (tidak ada bawaan ke dalam repo)."
        ),
    )
    parser.add_argument(
        "--kost-env",
        type=Path,
        default=None,
        help=(
            f"Path berkas env lokal yang memuat KOST_MAP_LAT/KOST_MAP_LNG untuk menentukan "
            f"kecamatan terdekat (dibaca di memori saja; opsional dari env {ENV_KOST_ENV_FILE})."
        ),
    )
    parser.add_argument(
        "--home-subdistrict",
        type=str,
        default=None,
        help="Nama kecamatan fokus eksplisit (alternatif pengganti --kost-env untuk uji/reproduksi).",
    )
    parser.add_argument(
        "--neighbors",
        type=int,
        default=DEFAULT_NEIGHBOR_COUNT,
        help=f"Jumlah kecamatan tetangga terdekat (bawaan: {DEFAULT_NEIGHBOR_COUNT}).",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=DEFAULT_SEED,
        help=f"Seed deterministik pipeline (bawaan: {DEFAULT_SEED}).",
    )
    parser.add_argument(
        "--min-group-n",
        type=int,
        default=MIN_GROUP_N,
        help=f"Jumlah sampel minimum per kelompok ringkasan (bawaan: {MIN_GROUP_N}).",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help="Direktori tujuan 6 berkas CSV agregat.",
    )
    parser.add_argument(
        "--figures-dir",
        type=Path,
        default=DEFAULT_FIGURES_DIR,
        help="Direktori tujuan 4 grafik PNG.",
    )
    parser.add_argument(
        "--price-eval",
        type=Path,
        default=DEFAULT_PRICE_EVAL_PATH,
        help="Path baca-saja ml/artifacts/price-eval.json (tidak dilatih ulang).",
    )
    parser.add_argument(
        "--chatbot-simulated",
        type=Path,
        default=DEFAULT_SIMULATED_PATH,
        help="Path CSV pertanyaan chatbot buatan tim/wawancara Spec 8.",
    )
    parser.add_argument(
        "--chatbot-clean",
        type=Path,
        default=DEFAULT_CLEAN_PATH,
        help="Path CSV pertanyaan chatbot nyata teranonimisasi (opsional).",
    )
    parser.add_argument(
        "--rooms-snapshot",
        type=Path,
        default=None,
        help=(
            "Path potret kamar Kost Umik Susi rooms-snapshot-YYYY-MM-DD.csv (Revisi 2, opsional). "
            "Bila diisi, kolom Kost Umik Susi di BQ3, posisi-harga-kost.csv, dan grafik posisi harga ditulis."
        ),
    )
    parser.add_argument(
        "--kost-profile-snapshot",
        type=Path,
        default=None,
        help="Path potret profil kost kost-profile-snapshot-YYYY-MM-DD.csv (opsional, bersama --rooms-snapshot).",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        result = run_market_analysis(
            data_path=args.data,
            kost_env_path=args.kost_env,
            home_subdistrict=args.home_subdistrict,
            neighbor_count=args.neighbors,
            seed=args.seed,
            min_group_n=args.min_group_n,
            out_dir=args.out_dir,
            figures_dir=args.figures_dir,
            price_eval_path=args.price_eval,
            chatbot_simulated_path=args.chatbot_simulated,
            chatbot_clean_path=args.chatbot_clean,
            rooms_snapshot_path=args.rooms_snapshot,
            kost_profile_snapshot_path=args.kost_profile_snapshot,
        )
    except MarketAnalysisError as exc:
        print(f"Gagal menjalankan pipelines.market_analysis: {exc}", file=sys.stderr)
        return 1

    neighbors_text = ", ".join(result.focus_area.neighbor_subdistricts)
    print(
        f"pipelines.market_analysis selesai (seed={result.seed}): "
        f"{result.raw_rows} -> {result.clean_rows} baris bersih ({result.unique_groups} grup properti unik)."
    )
    print(
        f"Wilayah fokus (nama kecamatan saja): {result.focus_area.home_subdistrict} "
        f"+ {len(result.focus_area.neighbor_subdistricts)} tetangga ({neighbors_text})."
    )
    print(f"CSV agregat ({len(result.csv_paths)} berkas): {args.out_dir}")
    print(f"Grafik PNG ({len(result.figure_paths)} berkas): {args.figures_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
