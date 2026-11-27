"""Command-line interface for pipelines.chatbot_dataset (spec 8)."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from pipelines.chatbot_dataset.review import (
    DEFAULT_REVIEW_DIR,
    apply_review_files,
    export_review_files,
)
from pipelines.chatbot_dataset.schema import INTENTS, SIMULATED_SOURCE_TYPES
from pipelines.chatbot_dataset.split import (
    DEFAULT_OUT_DIR,
    DEFAULT_SEED,
    DEFAULT_TEST_RATIO,
    write_split_outputs,
)
from pipelines.chatbot_dataset.validate import (
    DEFAULT_CLEAN_PATH,
    DEFAULT_SIMULATED_PATH,
    load_sources,
    read_csv_source,
    validate_dataset,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.chatbot_dataset",
        description="Validasi, tinjauan, dan pembagian dataset pertanyaan chatbot.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    validate_cmd = subparsers.add_parser(
        "validate",
        help="Memvalidasi sumber dataset pertanyaan chatbot (simulated dan clean).",
    )
    validate_cmd.add_argument(
        "--simulated",
        type=Path,
        default=DEFAULT_SIMULATED_PATH,
        help="Path berkas CSV pertanyaan buatan tim.",
    )
    validate_cmd.add_argument(
        "--clean",
        type=Path,
        default=DEFAULT_CLEAN_PATH,
        help="Path berkas CSV pertanyaan nyata berizin (opsional).",
    )
    validate_cmd.add_argument(
        "--no-clean",
        action="store_true",
        help="Abaikan berkas clean meskipun ada.",
    )

    export_cmd = subparsers.add_parser(
        "review-export",
        help="Mengekspor 7 berkas tinjauan Markdown per kategori untuk pemilik repo.",
    )
    export_cmd.add_argument(
        "--simulated",
        type=Path,
        default=DEFAULT_SIMULATED_PATH,
        help="Path berkas CSV pertanyaan buatan tim.",
    )
    export_cmd.add_argument(
        "--review-dir",
        type=Path,
        default=DEFAULT_REVIEW_DIR,
        help="Direktori tujuan berkas tinjauan Markdown.",
    )

    apply_cmd = subparsers.add_parser(
        "review-apply",
        help="Menerapkan hasil tinjauan pemilik repo ke questions.csv dengan verifikasi group_hash.",
    )
    apply_cmd.add_argument(
        "--simulated",
        type=Path,
        default=DEFAULT_SIMULATED_PATH,
        help="Path berkas CSV pertanyaan buatan tim.",
    )
    apply_cmd.add_argument(
        "--review-dir",
        type=Path,
        default=DEFAULT_REVIEW_DIR,
        help="Direktori berkas tinjauan Markdown.",
    )
    apply_cmd.add_argument(
        "--reviewer",
        required=True,
        help="Nama panggilan atau inisial pemilik repo (tanpa email atau 6+ digit).",
    )

    split_cmd = subparsers.add_parser(
        "split",
        help="Memvalidasi dan membagi dataset menjadi train.csv, test.csv, dan split-summary.json.",
    )
    split_cmd.add_argument(
        "--simulated",
        type=Path,
        default=DEFAULT_SIMULATED_PATH,
        help="Path berkas CSV pertanyaan buatan tim.",
    )
    split_cmd.add_argument(
        "--clean",
        type=Path,
        default=DEFAULT_CLEAN_PATH,
        help="Path berkas CSV pertanyaan nyata berizin (opsional).",
    )
    split_cmd.add_argument(
        "--no-clean",
        action="store_true",
        help="Abaikan berkas clean meskipun ada.",
    )
    split_cmd.add_argument(
        "--out-dir",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help="Direktori keluaran train.csv, test.csv, dan split-summary.json.",
    )
    split_cmd.add_argument(
        "--seed",
        type=int,
        default=DEFAULT_SEED,
        help="Seed deterministik pembagian grup (bawaan: 42).",
    )
    split_cmd.add_argument(
        "--test-ratio",
        type=float,
        default=DEFAULT_TEST_RATIO,
        help="Rasio target grup data uji (bawaan: 0.2).",
    )

    return parser


def _run_validate(args: argparse.Namespace) -> int:
    clean_path = None if args.no_clean else args.clean
    rows, pre_issues = load_sources(sim_path=args.simulated, clean_path=clean_path)
    issues = validate_dataset(rows, pre_issues=pre_issues)
    if issues:
        print(
            f"Validasi gagal: ditemukan {len(issues)} pelanggaran.",
            file=sys.stderr,
        )
        for issue in issues:
            print(f"- {issue.format_line()}", file=sys.stderr)
        return 1

    group_count = len({row.paraphrase_group for row in rows})
    reviewed = sum(1 for row in rows if row.review_status == "reviewed")
    pending = len(rows) - reviewed
    print(
        f"Validasi lulus: {len(rows)} baris, {group_count} grup parafrasa, "
        f"{len(INTENTS)} kategori (reviewed={reviewed}, pending={pending})."
    )
    return 0


def _run_review_export(args: argparse.Namespace) -> int:
    rows, pre_issues = read_csv_source(args.simulated, expected_source_type=SIMULATED_SOURCE_TYPES)
    issues = validate_dataset(rows, pre_issues=pre_issues, check_thresholds=False)
    if issues:
        print(
            f"Ekspor tinjauan dibatalkan: ditemukan {len(issues)} pelanggaran validasi.",
            file=sys.stderr,
        )
        for issue in issues:
            print(f"- {issue.format_line()}", file=sys.stderr)
        return 1

    written = export_review_files(rows, review_dir=args.review_dir)
    group_count = len({row.paraphrase_group for row in rows})
    print(
        f"Ekspor tinjauan selesai: {len(written)} berkas kategori di {args.review_dir} "
        f"({group_count} grup parafrasa, {len(rows)} baris)."
    )
    return 0


def _run_review_apply(args: argparse.Namespace) -> int:
    result = apply_review_files(
        sim_path=args.simulated,
        review_dir=args.review_dir,
        reviewer=args.reviewer,
    )
    if not result.ok:
        print("Penerapan tinjauan ditolak; questions.csv tidak diubah.", file=sys.stderr)
        for err in result.errors:
            print(f"- {err}", file=sys.stderr)
        for group_id, suggested in result.conflicts:
            print(
                f"- Konflik pada {group_id}: dicentang [x] sekaligus mengisi "
                f"'Label seharusnya: {suggested}'.",
                file=sys.stderr,
            )
        for group_id, expected_hash, actual_hash in result.hash_mismatches:
            print(
                f"- Hash tidak cocok pada {group_id}: di questions.csv={expected_hash}, "
                f"di berkas tinjauan={actual_hash or '<kosong>'}. Jalankan review-export ulang.",
                file=sys.stderr,
            )
        return 1

    print(
        f"Penerapan tinjauan selesai: {len(result.reviewed_groups)} grup ({result.reviewed_rows} baris) reviewed, "
        f"{len(result.pending_groups)} grup ({result.pending_rows} baris) pending, "
        f"{len(result.needs_revision)} grup perlu diperbaiki."
    )
    for group_id, suggested, note in result.needs_revision:
        details: list[str] = []
        if suggested:
            details.append(f"Label seharusnya: {suggested}")
        if note:
            details.append(f"Catatan: {note}")
        print(f"- Perlu diperbaiki ({group_id}): {'; '.join(details)}")
    return 0


def _run_split(args: argparse.Namespace) -> int:
    clean_path = None if args.no_clean else args.clean
    summary, issues = write_split_outputs(
        sim_path=args.simulated,
        clean_path=clean_path,
        out_dir=args.out_dir,
        seed=args.seed,
        test_ratio=args.test_ratio,
    )
    if issues or summary is None:
        print(
            f"Pembagian dibatalkan: ditemukan {len(issues)} pelanggaran; keluaran tidak diubah.",
            file=sys.stderr,
        )
        for issue in issues:
            print(f"- {issue.format_line()}", file=sys.stderr)
        return 1

    totals = summary["totals"]
    review = summary["review"]
    print(
        f"Pembagian selesai (seed={summary['seed']}, status={summary['split_status']}, "
        f"ready_for_spec_10={summary['ready_for_spec_10']}): "
        f"train={totals['train_rows']} baris ({totals['train_groups']} grup), "
        f"test={totals['test_rows']} baris ({totals['test_groups']} grup), "
        f"reviewed={review['reviewed_rows']}, pending={review['pending_rows']}."
    )
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command == "validate":
        return _run_validate(args)
    if args.command == "review-export":
        return _run_review_export(args)
    if args.command == "review-apply":
        return _run_review_apply(args)
    if args.command == "split":
        return _run_split(args)
    parser.error(f"Subperintah tidak dikenal: {args.command}")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
