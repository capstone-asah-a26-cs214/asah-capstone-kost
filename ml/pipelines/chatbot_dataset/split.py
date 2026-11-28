"""Deterministic stratified group split (80/20 by paraphrase_group, seed=42)."""

from __future__ import annotations

import csv
import io
import json
import random
from collections import defaultdict
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from pipelines.chatbot_dataset.schema import (
    CSV_COLUMNS,
    INTENTS,
    QuestionRow,
    ValidationIssue,
    normalize_text,
)
from pipelines.chatbot_dataset.validate import (
    DEFAULT_CLEAN_PATH,
    DEFAULT_SIMULATED_PATH,
    REPO_ROOT,
    load_sources,
    validate_dataset,
)

DEFAULT_SEED = 42
DEFAULT_TEST_RATIO = 0.2
MIN_TEST_GROUPS_PER_INTENT = 2
MIN_TEST_ROWS_PER_INTENT = 5
DEFAULT_OUT_DIR = REPO_ROOT / "data" / "simulated" / "chatbot-questions"


class SplitError(ValueError):
    """Raised when deterministic split constraints cannot be satisfied."""


def _intent_rank(intent: str) -> int:
    return INTENTS.index(intent)


def _display_path(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.as_posix()


def stratified_group_split(
    rows: Sequence[QuestionRow],
    *,
    seed: int = DEFAULT_SEED,
    test_ratio: float = DEFAULT_TEST_RATIO,
) -> tuple[list[QuestionRow], list[QuestionRow]]:
    """Split rows into (train, test) stratified by intent at paraphrase_group granularity (Q6)."""
    if not (0.0 < test_ratio < 0.5):
        raise SplitError(f"test_ratio tidak sah: {test_ratio} (harus di antara 0 dan 0.5).")

    grouped: dict[str, dict[str, list[QuestionRow]]] = {
        intent: defaultdict(list) for intent in INTENTS
    }
    for row in rows:
        if row.intent not in grouped:
            raise SplitError(f"Kategori intent tidak dikenal saat split: {row.intent!r}.")
        grouped[row.intent][row.paraphrase_group].append(row)

    rng = random.Random(seed)
    train_rows: list[QuestionRow] = []
    test_rows: list[QuestionRow] = []

    for intent in INTENTS:
        groups_map = grouped[intent]
        groups = sorted(groups_map.keys())
        if len(groups) < 4:
            raise SplitError(
                f"Kategori {intent} hanya punya {len(groups)} grup; minimal 4 grup diperlukan "
                f"untuk menyisakan minimal 2 grup latih dan 2 grup uji."
            )

        rng.shuffle(groups)
        k = max(MIN_TEST_GROUPS_PER_INTENT, round(len(groups) * test_ratio))
        k = min(k, len(groups) - 2)
        test_groups = list(groups[:k])
        train_groups = list(groups[k:])

        while sum(len(groups_map[g]) for g in test_groups) < MIN_TEST_ROWS_PER_INTENT:
            min_test_idx = min(
                range(len(test_groups)),
                key=lambda idx: (len(groups_map[test_groups[idx]]), idx),
            )
            min_test_size = len(groups_map[test_groups[min_test_idx]])
            swap_train_idx = next(
                (
                    idx
                    for idx, grp in enumerate(train_groups)
                    if len(groups_map[grp]) > min_test_size
                ),
                None,
            )
            if swap_train_idx is None:
                raise SplitError(
                    f"Kategori {intent} tidak dapat memenuhi minimal {MIN_TEST_ROWS_PER_INTENT} "
                    f"contoh uji dengan {k} grup parafrasa."
                )
            test_groups[min_test_idx], train_groups[swap_train_idx] = (
                train_groups[swap_train_idx],
                test_groups[min_test_idx],
            )

        for grp in train_groups:
            train_rows.extend(groups_map[grp])
        for grp in test_groups:
            test_rows.extend(groups_map[grp])

    train_rows.sort(key=lambda r: (_intent_rank(r.intent), r.paraphrase_group, r.id))
    test_rows.sort(key=lambda r: (_intent_rank(r.intent), r.paraphrase_group, r.id))

    # Post-condition assertions (CP1, CP2, CP5)
    train_group_set = {r.paraphrase_group for r in train_rows}
    test_group_set = {r.paraphrase_group for r in test_rows}
    if train_group_set & test_group_set:
        raise SplitError("Post-condition CP1 gagal: ditemukan irisan paraphrase_group.")

    train_norm_set = {normalize_text(r.text) for r in train_rows}
    test_norm_set = {normalize_text(r.text) for r in test_rows}
    if train_norm_set & test_norm_set:
        raise SplitError("Post-condition CP2 gagal: ditemukan irisan teks ternormalisasi.")

    if len(train_rows) + len(test_rows) != len(rows):
        raise SplitError("Post-condition CP2 gagal: jumlah baris train + test tidak sama dengan sumber.")

    for intent in INTENTS:
        intent_test = [r for r in test_rows if r.intent == intent]
        intent_train = [r for r in train_rows if r.intent == intent]
        test_grp_count = len({r.paraphrase_group for r in intent_test})
        train_grp_count = len({r.paraphrase_group for r in intent_train})
        if test_grp_count < MIN_TEST_GROUPS_PER_INTENT or len(intent_test) < MIN_TEST_ROWS_PER_INTENT:
            raise SplitError(
                f"Post-condition CP5 gagal pada {intent}: test_groups={test_grp_count}, "
                f"test_rows={len(intent_test)}."
            )
        if train_grp_count < 2:
            raise SplitError(
                f"Post-condition CP5 gagal pada {intent}: train_groups={train_grp_count}."
            )

    return train_rows, test_rows


def build_summary(
    all_rows: Sequence[QuestionRow],
    train_rows: Sequence[QuestionRow],
    test_rows: Sequence[QuestionRow],
    *,
    seed: int = DEFAULT_SEED,
    test_ratio: float = DEFAULT_TEST_RATIO,
    sim_source_label: str = "data/simulated/chatbot-questions/questions.csv",
    clean_source_label: str | None = None,
) -> dict[str, Any]:
    """Build deterministic split-summary.json payload including finality status."""
    team_count = sum(1 for r in all_rows if r.source_type == "team_authored")
    interview_count = sum(1 for r in all_rows if r.source_type == "interview_informed")
    real_count = sum(1 for r in all_rows if r.source_type == "real_anonymized")
    sim_count = team_count + interview_count
    if real_count == 0:
        dataset_kind = "simulated_only"
    elif sim_count == 0:
        dataset_kind = "real_only"
    else:
        dataset_kind = "mixed"

    reviewed_rows = sum(1 for r in all_rows if r.review_status == "reviewed")
    pending_rows = len(all_rows) - reviewed_rows
    fully_reviewed = len(all_rows) > 0 and pending_rows == 0
    reviewer_counts: dict[str, int] = defaultdict(int)
    for row in all_rows:
        if row.review_status == "reviewed" and row.reviewed_by:
            reviewer_counts[row.reviewed_by] += 1
    reviewers = {name: reviewer_counts[name] for name in sorted(reviewer_counts)}
    split_status = "final_reviewed" if fully_reviewed else "preliminary_unreviewed"
    review_note = (
        "Semua baris sudah berstatus reviewed (rincian peninjau pada field reviewers); "
        "hasil pembagian final dan siap dipakai spec 10."
        if fully_reviewed
        else (
            "Hasil pembagian sementara (belum final): hanya bukti bahwa pipeline berjalan sebelum "
            "seluruh baris berstatus reviewed. Jalankan ulang split sesudah review-apply pada task 8; "
            "hanya hasil sesudah 100% reviewed yang boleh dipakai spec 10."
        )
    )

    by_intent: dict[str, dict[str, int]] = {}
    for intent in INTENTS:
        i_all = [r for r in all_rows if r.intent == intent]
        i_train = [r for r in train_rows if r.intent == intent]
        i_test = [r for r in test_rows if r.intent == intent]
        by_intent[intent] = {
            "total_rows": len(i_all),
            "total_groups": len({r.paraphrase_group for r in i_all}),
            "train_rows": len(i_train),
            "train_groups": len({r.paraphrase_group for r in i_train}),
            "test_rows": len(i_test),
            "test_groups": len({r.paraphrase_group for r in i_test}),
        }

    train_group_set = {r.paraphrase_group for r in train_rows}
    test_group_set = {r.paraphrase_group for r in test_rows}
    train_norm_set = {normalize_text(r.text) for r in train_rows}
    test_norm_set = {normalize_text(r.text) for r in test_rows}

    return {
        "split_status": split_status,
        "ready_for_spec_10": fully_reviewed,
        "dataset_kind": dataset_kind,
        "seed": seed,
        "test_ratio": test_ratio,
        "sources": {
            "simulated": sim_source_label,
            "clean": clean_source_label,
        },
        "totals": {
            "rows": len(all_rows),
            "groups": len({r.paraphrase_group for r in all_rows}),
            "train_rows": len(train_rows),
            "test_rows": len(test_rows),
            "train_groups": len(train_group_set),
            "test_groups": len(test_group_set),
        },
        "by_source_type": {
            "team_authored": team_count,
            "interview_informed": interview_count,
            "real_anonymized": real_count,
        },
        "review": {
            "reviewed_rows": reviewed_rows,
            "pending_rows": pending_rows,
            "fully_reviewed": fully_reviewed,
            "reviewers": reviewers,
            "note": review_note,
        },
        "by_intent": by_intent,
        "leakage": {
            "overlapping_groups": len(train_group_set & test_group_set),
            "overlapping_normalized_texts": len(train_norm_set & test_norm_set),
        },
    }


def _rows_to_csv_bytes(rows: Sequence[QuestionRow]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(list(CSV_COLUMNS))
    for row in rows:
        writer.writerow(row.to_csv_values())
    return buf.getvalue().encode("utf-8")


def render_split_bytes(
    rows: Sequence[QuestionRow],
    *,
    seed: int = DEFAULT_SEED,
    test_ratio: float = DEFAULT_TEST_RATIO,
    sim_source_label: str = "data/simulated/chatbot-questions/questions.csv",
    clean_source_label: str | None = None,
) -> tuple[bytes, bytes, bytes, dict[str, Any]]:
    """Run stratified_group_split and render exact UTF-8 LF bytes in memory."""
    train_rows, test_rows = stratified_group_split(rows, seed=seed, test_ratio=test_ratio)
    summary = build_summary(
        rows,
        train_rows,
        test_rows,
        seed=seed,
        test_ratio=test_ratio,
        sim_source_label=sim_source_label,
        clean_source_label=clean_source_label,
    )
    train_bytes = _rows_to_csv_bytes(train_rows)
    test_bytes = _rows_to_csv_bytes(test_rows)
    summary_bytes = (json.dumps(summary, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    return train_bytes, test_bytes, summary_bytes, summary


def write_split_outputs(
    sim_path: Path = DEFAULT_SIMULATED_PATH,
    clean_path: Path | None = DEFAULT_CLEAN_PATH,
    out_dir: Path = DEFAULT_OUT_DIR,
    *,
    seed: int = DEFAULT_SEED,
    test_ratio: float = DEFAULT_TEST_RATIO,
) -> tuple[dict[str, Any] | None, list[ValidationIssue]]:
    """Validate sources first (R4.6), then write train.csv, test.csv, and split-summary.json."""
    rows, pre_issues = load_sources(sim_path=sim_path, clean_path=clean_path)
    issues = validate_dataset(rows, pre_issues=pre_issues)
    if issues:
        return None, issues

    sim_label = _display_path(sim_path)
    clean_label = _display_path(clean_path) if (clean_path is not None and clean_path.exists()) else None

    try:
        train_bytes, test_bytes, summary_bytes, summary = render_split_bytes(
            rows,
            seed=seed,
            test_ratio=test_ratio,
            sim_source_label=sim_label,
            clean_source_label=clean_label,
        )
    except SplitError as exc:
        return None, [
            ValidationIssue(
                source_file="<split>",
                line_number=None,
                column=None,
                code="split_constraint_failed",
                message=str(exc),
            )
        ]

    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "train.csv").write_bytes(train_bytes)
    (out_dir / "test.csv").write_bytes(test_bytes)
    (out_dir / "split-summary.json").write_bytes(summary_bytes)
    return summary, []
