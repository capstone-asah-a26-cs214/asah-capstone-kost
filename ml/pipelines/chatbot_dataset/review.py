"""Owner review export and apply workflow with group_hash integrity (Q3, Q4, CP8)."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import re
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

from pipelines.chatbot_dataset.privacy import scan_reviewer_privacy
from pipelines.chatbot_dataset.schema import (
    CSV_COLUMNS,
    INTENTS,
    REVIEWER_PATTERN,
    SIMULATED_SOURCE_TYPES,
    QuestionRow,
)
from pipelines.chatbot_dataset.validate import (
    DEFAULT_SIMULATED_PATH,
    REPO_ROOT,
    read_csv_source,
    validate_dataset,
)

DEFAULT_REVIEW_DIR = REPO_ROOT / "data" / "simulated" / "chatbot-questions" / "review"

_GROUP_HEADING_RE = re.compile(r"^##\s+(PG_[A-Z0-9_]+)\s+\(")
_GROUP_HASH_RE = re.compile(r"^<!--\s*group_hash:\s*([0-9a-fA-F]{12})\s*-->$")
_CHECKBOX_RE = re.compile(r"^-\s+\[([ xX])\]\s+Sudah ditinjau\s*$")
_LABEL_CORRECTION_RE = re.compile(r"^-\s+Label seharusnya:\s*(.*)$")
_NOTE_RE = re.compile(r"^-\s+Catatan:\s*(.*)$")


@dataclass(frozen=True)
class ReviewGroupEntry:
    """Parsed owner review state for a single paraphrase group."""

    group_id: str
    group_hash: str
    checked: bool
    suggested_label: str
    note: str
    source_file: str


@dataclass(frozen=True)
class ReviewApplyResult:
    """Outcome summary returned by apply_review_files."""

    ok: bool
    reviewed_groups: list[str] = field(default_factory=list)
    pending_groups: list[str] = field(default_factory=list)
    needs_revision: list[tuple[str, str, str]] = field(default_factory=list)
    conflicts: list[tuple[str, str]] = field(default_factory=list)
    hash_mismatches: list[tuple[str, str, str]] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    reviewed_rows: int = 0
    pending_rows: int = 0


def compute_group_hash(rows: Sequence[QuestionRow]) -> str:
    """Compute canonical 12-hex SHA-256 hash over a paraphrase group's content."""
    canonical = [
        [row.id, row.text, row.intent, row.answerable, row.source_type]
        for row in sorted(rows, key=lambda item: item.id)
    ]
    payload = json.dumps(canonical, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:12]


def parse_review_file(path: Path) -> dict[str, ReviewGroupEntry]:
    """Parse one Markdown review file into ReviewGroupEntry records keyed by group_id."""
    entries: dict[str, ReviewGroupEntry] = {}
    if not path.is_file():
        return entries

    content = path.read_text(encoding="utf-8")
    current_group: str | None = None
    current_hash = ""
    current_checked = False
    current_label = ""
    current_note = ""

    def _flush() -> None:
        nonlocal current_group, current_hash, current_checked, current_label, current_note
        if current_group is not None:
            entries[current_group] = ReviewGroupEntry(
                group_id=current_group,
                group_hash=current_hash.lower(),
                checked=current_checked,
                suggested_label=current_label.strip(),
                note=current_note.strip(),
                source_file=path.as_posix(),
            )
        current_group = None
        current_hash = ""
        current_checked = False
        current_label = ""
        current_note = ""

    for raw_line in content.splitlines():
        line = raw_line.strip()
        heading_match = _GROUP_HEADING_RE.match(line)
        if heading_match:
            _flush()
            current_group = heading_match.group(1)
            continue
        if current_group is None:
            continue
        hash_match = _GROUP_HASH_RE.match(line)
        if hash_match:
            current_hash = hash_match.group(1)
            continue
        checkbox_match = _CHECKBOX_RE.match(line)
        if checkbox_match:
            current_checked = checkbox_match.group(1).lower() == "x"
            continue
        label_match = _LABEL_CORRECTION_RE.match(line)
        if label_match:
            current_label = label_match.group(1)
            continue
        note_match = _NOTE_RE.match(line)
        if note_match:
            current_note = note_match.group(1)

    _flush()
    return entries


def _render_review_markdown(
    intent: str,
    groups: dict[str, list[QuestionRow]],
    existing_entries: dict[str, ReviewGroupEntry],
) -> str:
    lines: list[str] = [
        f"# Tinjauan Label — `{intent}`",
        "",
        "Petunjuk: periksa label dan teks tiap grup. Centang `[x]` pada grup yang sudah",
        "sesuai (dengan `Label seharusnya:` dan `Catatan:` dibiarkan kosong). Bila perlu",
        "diperbaiki, biarkan `[ ]` kosong dan isi `Label seharusnya:` dan/atau `Catatan:`.",
        "Jangan ubah baris `group_hash`.",
        "",
    ]

    for group_id in sorted(groups):
        group_rows = sorted(groups[group_id], key=lambda item: item.id)
        answerable = group_rows[0].answerable
        group_hash = compute_group_hash(group_rows)
        prev = existing_entries.get(group_id)

        if prev is not None and prev.group_hash == group_hash:
            checkbox_mark = "x" if prev.checked else " "
            suggested_label = prev.suggested_label
            note = prev.note
        else:
            checkbox_mark = " "
            suggested_label = ""
            note = ""

        lines.append(f"## {group_id} (`{intent}`, `answerable={answerable}`)")
        lines.append(f"<!-- group_hash: {group_hash} -->")
        lines.append("")
        for row in group_rows:
            source_tag = f" [`{row.source_type}`]" if row.source_type != "team_authored" else ""
            lines.append(f"- `{row.id}`{source_tag} — {row.text}")
        lines.append("")
        lines.append(f"- [{checkbox_mark}] Sudah ditinjau")
        lines.append(
            f"- Label seharusnya: {suggested_label}" if suggested_label else "- Label seharusnya:"
        )
        lines.append(f"- Catatan: {note}" if note else "- Catatan:")
        lines.append("")

    return "\n".join(lines).rstrip("\n") + "\n"


def export_review_files(
    rows: Sequence[QuestionRow],
    review_dir: Path = DEFAULT_REVIEW_DIR,
) -> list[Path]:
    """Export one Markdown review file per intent category, preserving unchanged hashes."""
    review_dir.mkdir(parents=True, exist_ok=True)

    existing_entries: dict[str, ReviewGroupEntry] = {}
    for intent in INTENTS:
        existing_entries.update(parse_review_file(review_dir / f"{intent}.md"))

    by_intent: dict[str, dict[str, list[QuestionRow]]] = {
        intent: defaultdict(list) for intent in INTENTS
    }
    for row in rows:
        if row.intent in by_intent:
            by_intent[row.intent][row.paraphrase_group].append(row)

    written: list[Path] = []
    for intent in INTENTS:
        out_path = review_dir / f"{intent}.md"
        markdown = _render_review_markdown(intent, by_intent[intent], existing_entries)
        out_path.write_bytes(markdown.encode("utf-8"))
        written.append(out_path)
    return written


def _serialize_rows_csv(rows: Sequence[QuestionRow]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(list(CSV_COLUMNS))
    for row in rows:
        writer.writerow(row.to_csv_values())
    return buf.getvalue().encode("utf-8")


def apply_review_files(
    sim_path: Path = DEFAULT_SIMULATED_PATH,
    review_dir: Path = DEFAULT_REVIEW_DIR,
    reviewer: str = "",
) -> ReviewApplyResult:
    """Apply owner-checked Markdown review files to questions.csv with CP8 checks."""
    errors: list[str] = []
    cleaned_reviewer = reviewer.strip()
    if not cleaned_reviewer or cleaned_reviewer != reviewer or not REVIEWER_PATTERN.fullmatch(reviewer):
        errors.append(
            "Nilai --reviewer tidak sah (wajib 2-40 karakter huruf, angka, spasi, atau tanda hubung tanpa spasi tepi)."
        )
    else:
        for _, message in scan_reviewer_privacy(reviewer):
            errors.append(message)

    rows, pre_issues = read_csv_source(sim_path, expected_source_type=SIMULATED_SOURCE_TYPES)
    validation_issues = validate_dataset(rows, pre_issues=pre_issues, check_thresholds=False)
    for issue in validation_issues:
        errors.append(issue.format_line())

    if errors:
        return ReviewApplyResult(ok=False, errors=errors)

    entries: dict[str, ReviewGroupEntry] = {}
    for intent in INTENTS:
        review_file = review_dir / f"{intent}.md"
        if review_file.is_file():
            entries.update(parse_review_file(review_file))

    groups_by_id: dict[str, list[QuestionRow]] = defaultdict(list)
    for row in rows:
        groups_by_id[row.paraphrase_group].append(row)

    reviewed_groups: list[str] = []
    pending_groups: list[str] = []
    needs_revision: list[tuple[str, str, str]] = []
    conflicts: list[tuple[str, str]] = []
    hash_mismatches: list[tuple[str, str, str]] = []

    approved_group_set: set[str] = set()

    for group_id in sorted(groups_by_id):
        group_rows = groups_by_id[group_id]
        expected_hash = compute_group_hash(group_rows)
        entry = entries.get(group_id)

        if entry is None:
            pending_groups.append(group_id)
            continue

        if entry.checked and entry.suggested_label:
            conflicts.append((group_id, entry.suggested_label))
            continue

        if entry.checked and entry.group_hash != expected_hash:
            hash_mismatches.append((group_id, expected_hash, entry.group_hash))
            continue

        if entry.suggested_label or entry.note:
            needs_revision.append((group_id, entry.suggested_label, entry.note))
            pending_groups.append(group_id)
            continue

        if entry.checked:
            approved_group_set.add(group_id)
            reviewed_groups.append(group_id)
        else:
            pending_groups.append(group_id)

    if conflicts or hash_mismatches:
        return ReviewApplyResult(
            ok=False,
            reviewed_groups=reviewed_groups,
            pending_groups=pending_groups,
            needs_revision=needs_revision,
            conflicts=conflicts,
            hash_mismatches=hash_mismatches,
            reviewed_rows=sum(len(groups_by_id[g]) for g in reviewed_groups),
            pending_rows=sum(len(groups_by_id[g]) for g in pending_groups),
        )

    updated_rows: list[QuestionRow] = []
    for row in rows:
        if row.paraphrase_group in approved_group_set:
            preserved_reviewer = (
                row.reviewed_by
                if row.review_status == "reviewed" and row.reviewed_by
                else reviewer
            )
            updated_rows.append(
                QuestionRow(
                    id=row.id,
                    text=row.text,
                    intent=row.intent,
                    paraphrase_group=row.paraphrase_group,
                    answerable=row.answerable,
                    source_type=row.source_type,
                    review_status="reviewed",
                    reviewed_by=preserved_reviewer,
                    source_file=row.source_file,
                    line_number=row.line_number,
                    expected_source_type=row.expected_source_type,
                )
            )
        else:
            updated_rows.append(
                QuestionRow(
                    id=row.id,
                    text=row.text,
                    intent=row.intent,
                    paraphrase_group=row.paraphrase_group,
                    answerable=row.answerable,
                    source_type=row.source_type,
                    review_status="pending",
                    reviewed_by="",
                    source_file=row.source_file,
                    line_number=row.line_number,
                    expected_source_type=row.expected_source_type,
                )
            )

    sim_path.write_bytes(_serialize_rows_csv(updated_rows))

    reviewed_row_count = sum(1 for row in updated_rows if row.review_status == "reviewed")
    pending_row_count = len(updated_rows) - reviewed_row_count
    return ReviewApplyResult(
        ok=True,
        reviewed_groups=reviewed_groups,
        pending_groups=pending_groups,
        needs_revision=needs_revision,
        conflicts=[],
        hash_mismatches=[],
        reviewed_rows=reviewed_row_count,
        pending_rows=pending_row_count,
    )
