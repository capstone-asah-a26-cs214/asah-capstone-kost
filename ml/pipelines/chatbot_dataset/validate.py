"""Dataset source loading and full schema/threshold validation (spec 8)."""

from __future__ import annotations

import csv
import io
from collections import defaultdict
from collections.abc import Callable, Collection, Sequence
from pathlib import Path

from pipelines.chatbot_dataset.privacy import scan_row_privacy
from pipelines.chatbot_dataset.schema import (
    CLEAN_SOURCE_TYPES,
    CSV_COLUMNS,
    GROUP_PATTERN,
    ID_PATTERN,
    INTENTS,
    INTENT_ANSWERABLE,
    INTENT_SET,
    MAX_CATEGORY_RATIO,
    MAX_TEXT_LENGTH,
    MIN_EXAMPLES_PER_INTENT,
    MIN_GROUPS_PER_INTENT,
    MIN_TEXT_LENGTH,
    REVIEWER_PATTERN,
    SIMULATED_SOURCE_TYPES,
    VALID_ANSWERABLE,
    VALID_REVIEW_STATUSES,
    VALID_SOURCE_TYPES,
    QuestionRow,
    ValidationIssue,
    normalize_text,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SIMULATED_PATH = REPO_ROOT / "data" / "simulated" / "chatbot-questions" / "questions.csv"
DEFAULT_CLEAN_PATH = REPO_ROOT / "data" / "clean" / "chatbot-questions" / "questions.csv"

PrivacyScanner = Callable[[QuestionRow], list[ValidationIssue]]


def _display_path(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.as_posix()


def read_csv_source(
    path: Path,
    expected_source_type: str | Collection[str] = (),
) -> tuple[list[QuestionRow], list[ValidationIssue]]:
    """Read one dataset CSV enforcing UTF-8 no-BOM, LF endings, and 8 columns."""
    label = _display_path(path)
    normalized_expected: str | tuple[str, ...] = (
        expected_source_type
        if isinstance(expected_source_type, str)
        else tuple(sorted(expected_source_type))
    )
    issues: list[ValidationIssue] = []
    if not path.is_file():
        issues.append(
            ValidationIssue(
                source_file=label,
                line_number=None,
                column=None,
                code="missing_file",
                message=f"Berkas sumber tidak ditemukan: {label}.",
            )
        )
        return [], issues

    raw = path.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        issues.append(
            ValidationIssue(
                source_file=label,
                line_number=1,
                column=None,
                code="utf8_bom",
                message="Berkas CSV memakai UTF-8 BOM; wajib UTF-8 tanpa BOM.",
            )
        )
        raw = raw[3:]

    try:
        content = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        issues.append(
            ValidationIssue(
                source_file=label,
                line_number=None,
                column=None,
                code="invalid_utf8",
                message=f"Berkas CSV bukan UTF-8 yang sah: {exc.reason}.",
            )
        )
        return [], issues

    if "\r" in content:
        issues.append(
            ValidationIssue(
                source_file=label,
                line_number=None,
                column=None,
                code="crlf_line_ending",
                message="Berkas CSV memuat akhiran baris CR/CRLF; wajib LF (\\n).",
            )
        )

    if not content.strip():
        issues.append(
            ValidationIssue(
                source_file=label,
                line_number=None,
                column=None,
                code="empty_file",
                message="Berkas CSV kosong.",
            )
        )
        return [], issues

    reader = csv.reader(io.StringIO(content, newline=""))
    parsed_rows = list(reader)
    header = tuple(parsed_rows[0])
    if header != CSV_COLUMNS:
        missing = [col for col in CSV_COLUMNS if col not in header]
        extra = [col for col in header if col not in CSV_COLUMNS]
        parts: list[str] = []
        if missing:
            parts.append(f"kolom hilang: {', '.join(missing)}")
        if extra:
            parts.append(f"kolom asing: {', '.join(extra)}")
        if not parts:
            parts.append(f"urutan kolom tidak sesuai ({', '.join(header)})")
        issues.append(
            ValidationIssue(
                source_file=label,
                line_number=1,
                column=None,
                code="invalid_header",
                message=f"Header CSV tidak sesuai skema ({'; '.join(parts)}).",
            )
        )
        return [], issues

    rows: list[QuestionRow] = []
    for line_no, raw_row in enumerate(parsed_rows[1:], start=2):
        if len(raw_row) != len(CSV_COLUMNS):
            issues.append(
                ValidationIssue(
                    source_file=label,
                    line_number=line_no,
                    column=None,
                    code="wrong_column_count",
                    message=(
                        f"Jumlah kolom {len(raw_row)}, seharusnya {len(CSV_COLUMNS)}."
                    ),
                )
            )
            continue
        rows.append(
            QuestionRow(
                id=raw_row[0],
                text=raw_row[1],
                intent=raw_row[2],
                paraphrase_group=raw_row[3],
                answerable=raw_row[4],
                source_type=raw_row[5],
                review_status=raw_row[6],
                reviewed_by=raw_row[7],
                source_file=label,
                line_number=line_no,
                expected_source_type=normalized_expected,
            )
        )

    return rows, issues


def load_sources(
    sim_path: Path = DEFAULT_SIMULATED_PATH,
    clean_path: Path | None = DEFAULT_CLEAN_PATH,
) -> tuple[list[QuestionRow], list[ValidationIssue]]:
    """Load simulated source (required) and clean source (optional) and merge."""
    rows: list[QuestionRow] = []
    issues: list[ValidationIssue] = []

    sim_rows, sim_issues = read_csv_source(sim_path, expected_source_type=SIMULATED_SOURCE_TYPES)
    rows.extend(sim_rows)
    issues.extend(sim_issues)

    if clean_path is not None and clean_path.exists():
        clean_rows, clean_issues = read_csv_source(
            clean_path, expected_source_type=CLEAN_SOURCE_TYPES
        )
        rows.extend(clean_rows)
        issues.extend(clean_issues)

    return rows, issues


def validate_dataset(
    rows: Sequence[QuestionRow],
    pre_issues: Sequence[ValidationIssue] = (),
    *,
    check_thresholds: bool = True,
    privacy_scanner: PrivacyScanner | None = scan_row_privacy,
) -> list[ValidationIssue]:
    """Validate all rows against schema, uniqueness, group consistency, and thresholds."""
    issues: list[ValidationIssue] = list(pre_issues)

    if not rows:
        if not any(i.code in {"missing_file", "empty_file", "invalid_header"} for i in issues):
            issues.append(
                ValidationIssue(
                    source_file="<dataset>",
                    line_number=None,
                    column=None,
                    code="empty_dataset",
                    message="Dataset tidak memuat satu baris pertanyaan pun.",
                )
            )
        return issues

    seen_ids: dict[str, tuple[str, int]] = {}
    seen_texts: dict[str, tuple[str, str, int]] = {}
    group_intents: dict[str, set[str]] = defaultdict(set)
    group_answerables: dict[str, set[str]] = defaultdict(set)
    group_first_loc: dict[str, tuple[str, int]] = {}
    intent_rows: dict[str, int] = {intent: 0 for intent in INTENTS}
    intent_groups: dict[str, set[str]] = {intent: set() for intent in INTENTS}

    for row in rows:
        # 1. id
        if not row.id or not ID_PATTERN.fullmatch(row.id):
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="id",
                    code="invalid_id",
                    message=f"Format id tidak sah: {row.id!r}.",
                )
            )
        elif row.id in seen_ids:
            first_file, first_line = seen_ids[row.id]
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="id",
                    code="duplicate_id",
                    message=(
                        f"ID duplikat {row.id!r}; sudah muncul di {first_file}:{first_line}."
                    ),
                )
            )
        else:
            seen_ids[row.id] = (row.source_file, row.line_number)

        # 2. text
        if "\n" in row.text or "\r" in row.text:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="text",
                    code="text_newline",
                    message="Teks pertanyaan tidak boleh memuat karakter baris baru.",
                )
            )
        if row.text != row.text.strip():
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="text",
                    code="text_outer_whitespace",
                    message="Teks pertanyaan tidak boleh punya spasi di awal atau akhir.",
                )
            )
        stripped = row.text.strip()
        if len(stripped) < MIN_TEXT_LENGTH:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="text",
                    code="text_empty",
                    message="Teks pertanyaan tidak boleh kosong.",
                )
            )
        elif len(stripped) > MAX_TEXT_LENGTH:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="text",
                    code="text_too_long",
                    message=(
                        f"Panjang teks {len(stripped)} karakter Unicode, melebihi batas {MAX_TEXT_LENGTH}."
                    ),
                )
            )

        norm = normalize_text(row.text)
        if norm:
            if norm in seen_texts:
                first_id, first_file, first_line = seen_texts[norm]
                issues.append(
                    ValidationIssue(
                        source_file=row.source_file,
                        line_number=row.line_number,
                        column="text",
                        code="duplicate_text",
                        message=(
                            f"Teks ternormalisasi duplikat dengan baris {first_id} ({first_file}:{first_line})."
                        ),
                    )
                )
            else:
                seen_texts[norm] = (row.id, row.source_file, row.line_number)

        # 3. intent
        if row.intent == "unknown":
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="intent",
                    code="forbidden_unknown_intent",
                    message="Label 'unknown' hanya keluaran runtime dan tidak boleh ada di dataset.",
                )
            )
        elif row.intent not in INTENT_SET:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="intent",
                    code="invalid_intent",
                    message=f"Kategori intent tidak dikenal: {row.intent!r}.",
                )
            )

        # 4. paraphrase_group
        if not row.paraphrase_group or not GROUP_PATTERN.fullmatch(row.paraphrase_group):
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="paraphrase_group",
                    code="invalid_paraphrase_group",
                    message=f"Format paraphrase_group tidak sah: {row.paraphrase_group!r}.",
                )
            )
        else:
            group_intents[row.paraphrase_group].add(row.intent)
            group_answerables[row.paraphrase_group].add(row.answerable)
            group_first_loc.setdefault(row.paraphrase_group, (row.source_file, row.line_number))

        # 5. answerable
        if row.answerable not in VALID_ANSWERABLE:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="answerable",
                    code="invalid_answerable",
                    message=f"Nilai answerable tidak sah: {row.answerable!r}.",
                )
            )
        elif row.intent in INTENT_ANSWERABLE and row.answerable != INTENT_ANSWERABLE[row.intent]:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="answerable",
                    code="answerable_mismatch",
                    message=(
                        f"answerable={row.answerable!r} tidak cocok dengan intent={row.intent!r} "
                        f"(seharusnya {INTENT_ANSWERABLE[row.intent]!r})."
                    ),
                )
            )

        # 6. source_type vs folder (CP6)
        allowed_sources = row.allowed_source_types()
        if row.source_type not in VALID_SOURCE_TYPES:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="source_type",
                    code="invalid_source_type",
                    message=f"Nilai source_type tidak sah: {row.source_type!r}.",
                )
            )
        elif allowed_sources and row.source_type not in allowed_sources:
            expected_desc = (
                repr(allowed_sources[0])
                if len(allowed_sources) == 1
                else "salah satu dari " + ", ".join(repr(val) for val in allowed_sources)
            )
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="source_type",
                    code="source_type_folder_mismatch",
                    message=(
                        f"source_type={row.source_type!r} tidak sesuai folder "
                        f"(wajib {expected_desc})."
                    ),
                )
            )

        # 7 & 8. review_status & reviewed_by (Q3)
        if row.review_status not in VALID_REVIEW_STATUSES:
            issues.append(
                ValidationIssue(
                    source_file=row.source_file,
                    line_number=row.line_number,
                    column="review_status",
                    code="invalid_review_status",
                    message=f"Nilai review_status tidak sah: {row.review_status!r}.",
                )
            )
        elif row.review_status == "pending":
            if row.reviewed_by != "":
                issues.append(
                    ValidationIssue(
                        source_file=row.source_file,
                        line_number=row.line_number,
                        column="reviewed_by",
                        code="pending_has_reviewer",
                        message="Baris berstatus pending wajib memiliki reviewed_by kosong.",
                    )
                )
        elif row.review_status == "reviewed":
            if not row.reviewed_by:
                issues.append(
                    ValidationIssue(
                        source_file=row.source_file,
                        line_number=row.line_number,
                        column="reviewed_by",
                        code="reviewed_missing_reviewer",
                        message="Baris berstatus reviewed wajib mengisi reviewed_by.",
                    )
                )
            elif (
                row.reviewed_by != row.reviewed_by.strip()
                or not REVIEWER_PATTERN.fullmatch(row.reviewed_by)
            ):
                issues.append(
                    ValidationIssue(
                        source_file=row.source_file,
                        line_number=row.line_number,
                        column="reviewed_by",
                        code="invalid_reviewer",
                        message=(
                            "Format reviewed_by tidak sah (wajib 2-40 karakter huruf, angka, spasi, atau tanda hubung)."
                        ),
                    )
                )

        if row.intent in INTENT_SET:
            intent_rows[row.intent] += 1
            if row.paraphrase_group:
                intent_groups[row.intent].add(row.paraphrase_group)

        if privacy_scanner is not None:
            issues.extend(privacy_scanner(row))

    # Group consistency checks (CP4)
    for group_id in sorted(group_intents):
        src_file, src_line = group_first_loc[group_id]
        if len(group_intents[group_id]) > 1:
            mixed = ", ".join(sorted(group_intents[group_id]))
            issues.append(
                ValidationIssue(
                    source_file=src_file,
                    line_number=src_line,
                    column="paraphrase_group",
                    code="group_mixed_intent",
                    message=f"Grup {group_id} memuat lebih dari satu intent: {mixed}.",
                )
            )
        if len(group_answerables[group_id]) > 1:
            mixed = ", ".join(sorted(group_answerables[group_id]))
            issues.append(
                ValidationIssue(
                    source_file=src_file,
                    line_number=src_line,
                    column="paraphrase_group",
                    code="group_mixed_answerable",
                    message=f"Grup {group_id} memuat lebih dari satu answerable: {mixed}.",
                )
            )

    # Category minimum & balance thresholds (CP5)
    if check_thresholds:
        counts = [intent_rows[intent] for intent in INTENTS]
        for intent in INTENTS:
            if intent_rows[intent] < MIN_EXAMPLES_PER_INTENT:
                issues.append(
                    ValidationIssue(
                        source_file="<dataset>",
                        line_number=None,
                        column="intent",
                        code="below_min_examples",
                        message=(
                            f"Kategori {intent} hanya punya {intent_rows[intent]} contoh "
                            f"(minimum {MIN_EXAMPLES_PER_INTENT})."
                        ),
                    )
                )
            if len(intent_groups[intent]) < MIN_GROUPS_PER_INTENT:
                issues.append(
                    ValidationIssue(
                        source_file="<dataset>",
                        line_number=None,
                        column="paraphrase_group",
                        code="below_min_groups",
                        message=(
                            f"Kategori {intent} hanya punya {len(intent_groups[intent])} grup parafrasa "
                            f"(minimum {MIN_GROUPS_PER_INTENT})."
                        ),
                    )
                )
        min_count = min(counts)
        max_count = max(counts)
        if min_count > 0 and (max_count / min_count) > MAX_CATEGORY_RATIO:
            ratio = max_count / min_count
            issues.append(
                ValidationIssue(
                    source_file="<dataset>",
                    line_number=None,
                    column="intent",
                    code="category_imbalance",
                    message=(
                        f"Rasio kategori terbanyak terhadap tersedikit adalah {ratio:.2f}:1 "
                        f"(maksimum {MAX_CATEGORY_RATIO:.1f}:1)."
                    ),
                )
            )

    return issues
