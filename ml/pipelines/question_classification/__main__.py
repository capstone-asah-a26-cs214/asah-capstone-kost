"""CLI entry point: `python -m pipelines.question_classification` (spec 10, R2.4).

Runs the verified dataset gate, group-CV tuning/selection on train.csv,
threshold verification, learning curve, locked test.csv evaluation, and saves
only the selected model artifact and classification-eval.json. There is no flag
to bypass the dataset finality gate (R1.3).
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from pipelines.question_classification.gate import DEFAULT_DATA_DIR, DatasetGateError
from pipelines.question_classification.training import (
    DEFAULT_ARTIFACTS_DIR,
    DEFAULT_SEED,
    EVAL_FILENAME,
    MODEL_FILENAME,
    run_pipeline,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.question_classification",
        description="Latih, evaluasi, dan simpan model klasifikasi pertanyaan Kost Umik Susi.",
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=DEFAULT_DATA_DIR,
        help="Direktori berisi split-summary.json, train.csv, dan test.csv.",
    )
    parser.add_argument(
        "--artifacts-dir",
        type=Path,
        default=DEFAULT_ARTIFACTS_DIR,
        help="Direktori keluaran untuk artefak model terpilih dan classification-eval.json.",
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
        report = run_pipeline(
            data_dir=args.data_dir,
            artifacts_dir=args.artifacts_dir,
            seed=args.seed,
        )
    except DatasetGateError as exc:
        print(str(exc), file=sys.stderr)
        return 1

    selected = report["selection"]["selected_config"]
    cv_mean = report["selection"]["selected_cv_macro_f1_mean"]
    cv_std = report["selection"]["selected_cv_macro_f1_std"]
    test_selected = report["test_evaluation"]["by_config"][selected]
    threshold = report["threshold_calibration"]["selected_threshold"]

    print(
        f"Selesai: model terpilih={selected} (CV macro-F1={cv_mean:.4f} +/- {cv_std:.4f}, "
        f"ambang={threshold:.2f}, test accuracy={test_selected['accuracy']:.4f}, "
        f"test macro-F1={test_selected['macro_f1']:.4f})."
    )
    print(f"Artefak tersimpan di {args.artifacts_dir / MODEL_FILENAME} dan {args.artifacts_dir / EVAL_FILENAME}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
