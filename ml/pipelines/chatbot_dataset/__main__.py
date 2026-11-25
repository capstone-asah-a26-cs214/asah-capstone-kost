"""Command-line interface for pipelines.chatbot_dataset (spec 8)."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from pipelines.chatbot_dataset.schema import INTENTS
from pipelines.chatbot_dataset.validate import (
    DEFAULT_CLEAN_PATH,
    DEFAULT_SIMULATED_PATH,
    load_sources,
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


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command == "validate":
        return _run_validate(args)
    parser.error(f"Subperintah tidak dikenal: {args.command}")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
