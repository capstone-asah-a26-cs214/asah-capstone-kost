"""Dataset finality and anti-leakage gate for spec 10 (Requirement 1).

Official training and evaluation only proceed when split-summary.json,
train.csv, and test.csv satisfy every finality, review, label, and independent
zero-leakage check. There is intentionally no CLI flag or parameter to bypass
this gate (R1.3).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.services.text_normalization import INTENT_SET, INTENTS, UNKNOWN_INTENT, normalize_question_text
from pipelines.chatbot_dataset.schema import QuestionRow, normalize_text
from pipelines.chatbot_dataset.validate import read_csv_source

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DATA_DIR = REPO_ROOT / "data" / "simulated" / "chatbot-questions"


class DatasetGateError(Exception):
    """Raised when the dataset split does not meet Requirement 1 finality rules."""

    def __init__(self, reasons: list[str]) -> None:
        self.reasons = tuple(reasons)
        header = "Gerbang finalitas dataset spec 10 gagal; pelatihan dibatalkan dan artefak tidak diubah:"
        body = "\n".join(f"- {reason}" for reason in reasons)
        super().__init__(f"{header}\n{body}")


@dataclass(frozen=True)
class VerifiedSplit:
    """Validated train/test rows and metadata ready for spec 10 training."""

    data_dir: Path
    summary: dict[str, Any]
    train_rows: tuple[QuestionRow, ...]
    test_rows: tuple[QuestionRow, ...]


def _check_rows(rows: list[QuestionRow], split_name: str, reasons: list[str]) -> None:
    if not rows:
        reasons.append(f"Berkas {split_name}.csv tidak memuat satu baris pertanyaan pun.")
        return

    unreviewed_count = 0
    missing_reviewer_count = 0
    unknown_intent_count = 0
    invalid_intents: set[str] = set()
    missing_group_count = 0
    empty_norm_count = 0
    seen_intents: set[str] = set()

    for row in rows:
        if row.review_status != "reviewed":
            unreviewed_count += 1
        elif not row.reviewed_by.strip():
            missing_reviewer_count += 1

        if row.intent == UNKNOWN_INTENT:
            unknown_intent_count += 1
        elif row.intent not in INTENT_SET:
            invalid_intents.add(row.intent)
        else:
            seen_intents.add(row.intent)

        if not row.paraphrase_group.strip():
            missing_group_count += 1

        if not normalize_question_text(row.text):
            empty_norm_count += 1

    if unreviewed_count > 0:
        reasons.append(
            f"{split_name}.csv masih memuat {unreviewed_count} baris dengan review_status bukan 'reviewed'."
        )
    if missing_reviewer_count > 0:
        reasons.append(
            f"{split_name}.csv memuat {missing_reviewer_count} baris berstatus 'reviewed' tanpa reviewed_by."
        )
    if unknown_intent_count > 0:
        reasons.append(
            f"{split_name}.csv memuat {unknown_intent_count} baris berlabel 'unknown' yang dilarang di dataset."
        )
    if invalid_intents:
        joined = ", ".join(sorted(invalid_intents))
        reasons.append(f"{split_name}.csv memuat kategori intent di luar daftar resmi: {joined}.")

    missing_intents = [intent for intent in INTENTS if intent not in seen_intents]
    if missing_intents:
        reasons.append(
            f"{split_name}.csv belum memuat seluruh 7 kategori resmi (hilang: {', '.join(missing_intents)})."
        )

    if missing_group_count > 0:
        reasons.append(f"{split_name}.csv memuat {missing_group_count} baris tanpa paraphrase_group.")
    if empty_norm_count > 0:
        reasons.append(f"{split_name}.csv memuat {empty_norm_count} baris teks kosong sesudah normalisasi.")


def load_and_verify_split(data_dir: Path = DEFAULT_DATA_DIR) -> VerifiedSplit:
    """Validate split-summary.json, train.csv, and test.csv strictly (R1.1-R1.3)."""
    reasons: list[str] = []

    summary_path = data_dir / "split-summary.json"
    train_path = data_dir / "train.csv"
    test_path = data_dir / "test.csv"

    summary: dict[str, Any] = {}
    if not summary_path.is_file():
        reasons.append("Berkas split-summary.json tidak ditemukan.")
    else:
        try:
            loaded = json.loads(summary_path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            reasons.append(f"Berkas split-summary.json rusak atau bukan JSON yang sah ({type(exc).__name__}).")
        else:
            if not isinstance(loaded, dict):
                reasons.append("Isi split-summary.json harus berupa objek JSON.")
            else:
                summary = loaded

    if summary:
        split_status = summary.get("split_status")
        if split_status != "final_reviewed":
            reasons.append(
                f"split-summary.json memiliki split_status={split_status!r}; wajib 'final_reviewed'."
            )
        if summary.get("ready_for_spec_10") is not True:
            reasons.append(
                f"split-summary.json memiliki ready_for_spec_10={summary.get('ready_for_spec_10')!r}; wajib true."
            )

        review = summary.get("review")
        if not isinstance(review, dict):
            reasons.append("Bagian 'review' pada split-summary.json hilang atau tidak sah.")
        else:
            if review.get("fully_reviewed") is not True:
                reasons.append("split-summary.json menunjukkan review.fully_reviewed bukan true.")
            if review.get("pending_rows") != 0:
                reasons.append(
                    f"split-summary.json menunjukkan review.pending_rows={review.get('pending_rows')!r}; wajib 0."
                )

        leakage = summary.get("leakage")
        if not isinstance(leakage, dict):
            reasons.append("Bagian 'leakage' pada split-summary.json hilang atau tidak sah.")
        else:
            if leakage.get("overlapping_groups") != 0:
                reasons.append(
                    f"split-summary.json melaporkan leakage.overlapping_groups={leakage.get('overlapping_groups')!r}; wajib 0."
                )
            if leakage.get("overlapping_normalized_texts") != 0:
                reasons.append(
                    "split-summary.json melaporkan "
                    f"leakage.overlapping_normalized_texts={leakage.get('overlapping_normalized_texts')!r}; wajib 0."
                )

    train_rows, train_issues = read_csv_source(train_path)
    test_rows, test_issues = read_csv_source(test_path)

    for issue in train_issues:
        reasons.append(f"train.csv ({issue.code}): {issue.message}")
    for issue in test_issues:
        reasons.append(f"test.csv ({issue.code}): {issue.message}")

    if not train_issues:
        _check_rows(train_rows, "train", reasons)
    if not test_issues:
        _check_rows(test_rows, "test", reasons)

    # Independent zero-leakage verification regardless of split-summary.json claims.
    if train_rows and test_rows:
        train_groups = {row.paraphrase_group for row in train_rows if row.paraphrase_group}
        test_groups = {row.paraphrase_group for row in test_rows if row.paraphrase_group}
        overlapping_groups = sorted(train_groups & test_groups)
        if overlapping_groups:
            reasons.append(
                "Verifikasi independen menemukan kebocoran paraphrase_group antara train.csv dan test.csv: "
                f"{', '.join(overlapping_groups)}."
            )

        train_texts = {normalize_text(row.text) for row in train_rows if normalize_text(row.text)}
        test_texts = {normalize_text(row.text) for row in test_rows if normalize_text(row.text)}
        overlapping_texts = train_texts & test_texts
        if overlapping_texts:
            reasons.append(
                f"Verifikasi independen menemukan {len(overlapping_texts)} teks ternormalisasi yang muncul di train.csv sekaligus test.csv."
            )

        totals = summary.get("totals")
        if isinstance(totals, dict):
            expected_checks = [
                ("train_rows", len(train_rows)),
                ("test_rows", len(test_rows)),
                ("train_groups", len(train_groups)),
                ("test_groups", len(test_groups)),
            ]
            for key, actual in expected_checks:
                expected = totals.get(key)
                if expected is not None and expected != actual:
                    reasons.append(
                        f"Jumlah {key} aktual ({actual}) tidak cocok dengan split-summary.json ({expected})."
                    )

    if reasons:
        raise DatasetGateError(reasons)

    # Deterministic ordering by row ID so downstream CV/training does not depend
    # on incidental input order.
    ordered_train = tuple(sorted(train_rows, key=lambda row: row.id))
    ordered_test = tuple(sorted(test_rows, key=lambda row: row.id))
    return VerifiedSplit(
        data_dir=data_dir,
        summary=summary,
        train_rows=ordered_train,
        test_rows=ordered_test,
    )
