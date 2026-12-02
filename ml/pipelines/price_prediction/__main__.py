"""CLI entry point: `python -m pipelines.price_prediction --data <path>`."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from pipelines.price_prediction.data import resolve_data_path
from pipelines.price_prediction.schema import ENV_DATA_PATH, PricePipelineError
from pipelines.price_prediction.training import (
    DEFAULT_ARTIFACTS_DIR,
    DEFAULT_SEED,
    EVAL_CANDIDATE_FILENAME,
    EVAL_FILENAME,
    META_FILENAME,
    MODEL_FILENAME,
    run_pipeline,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.price_prediction",
        description=(
            "Latih, bandingkan, evaluasi, dan simpan model perkiraan harga pasar kamar kost "
            "(membaca dataset eksternal dari --data atau env PRICE_DATA_PATH)."
        ),
    )
    parser.add_argument(
        "--data",
        type=Path,
        default=None,
        help=(
            "Path berkas CSV dataset harga eksternal. Jika tidak diberikan, membaca "
            f"variabel lingkungan {ENV_DATA_PATH} (tanpa nilai bawaan ke dalam repo)."
        ),
    )
    parser.add_argument(
        "--artifacts-dir",
        type=Path,
        default=DEFAULT_ARTIFACTS_DIR,
        help="Direktori keluaran untuk price-model.joblib, price-model-meta.json, dan price-eval.json.",
    )
    parser.add_argument(
        "--baseline-eval",
        type=Path,
        default=None,
        help=(
            "Opsional: path berkas evaluasi iterasi sebelumnya (mis. artifacts/price-eval-v1.json). "
            "Jika diberikan, model baru menggantikan artefak aktif hanya bila CV R2 lebih tinggi."
        ),
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=DEFAULT_SEED,
        help=f"Seed tetap untuk reprodusibilitas (bawaan: {DEFAULT_SEED}).",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        data_path = resolve_data_path(args.data)
        report = run_pipeline(
            data_path=data_path,
            artifacts_dir=args.artifacts_dir,
            baseline_eval_path=args.baseline_eval,
            seed=args.seed,
        )
    except PricePipelineError as exc:
        print(f"Gagal: {exc}", file=sys.stderr)
        return 1

    sel = report["selection"]
    rows = report["dataset"]["row_counts"]
    status_r2 = "TERCAPAI" if sel["target_r2_met"] else "BELUM TERCAPAI"

    print(
        f"Selesai: model terpilih={sel['selected_config']} "
        f"(CV R2={sel['selected_cv_r2_mean']:.4f} +/- {sel['selected_cv_r2_std']:.4f}, "
        f"Test R2={sel['selected_test_r2']:.4f} [target > 0.80: {status_r2}], "
        f"Test MAE=Rp{sel['selected_test_mae']:,.0f}, "
        f"Test MAPE={sel['selected_test_mape_pct']:.2f}%, "
        f"Test RMSE=Rp{sel['selected_test_rmse']:,.0f})."
    )
    print(
        f"Baris: mentah={rows['raw_rows']}, dibuang_kontrakan={rows['dropped_kontrakan']}, "
        f"valid={rows['valid_rows']}, latih={rows['train_rows']}, uji={rows['test_rows']}."
    )
    cmp_info = report.get("baseline_comparison")
    if cmp_info is not None:
        decision_label = "KANDIDAT MENGGANTIKAN AKTIF" if cmp_info["replaces_active"] else "MODEL AKTIF DIPERTAHANKAN"
        print(
            f"Perbandingan CV R2 vs pembanding ({cmp_info['baseline_filename']}): "
            f"pembanding={cmp_info['baseline_cv']['r2_mean']:.4f} -> kandidat={cmp_info['candidate_cv']['r2_mean']:.4f} "
            f"(delta={cmp_info['cv_r2_delta']:+.4f}) => {decision_label}."
        )
    if sel["replaces_active"]:
        print(
            f"Artefak aktif v{report['iteration']} tersimpan ({sel['replacement_basis']}): "
            f"{MODEL_FILENAME}, {META_FILENAME}, dan {EVAL_FILENAME} di {args.artifacts_dir}."
        )
    else:
        print(
            f"Artefak aktif sebelumnya dipertahankan; hasil evaluasi kandidat tersimpan di "
            f"{EVAL_CANDIDATE_FILENAME} dalam {args.artifacts_dir}."
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
