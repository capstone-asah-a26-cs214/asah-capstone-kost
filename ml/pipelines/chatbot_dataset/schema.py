"""Schema constants, data structures, and text normalization (spec 8)."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

INTENTS: tuple[str, ...] = (
    "price",
    "facilities",
    "availability",
    "location_and_contact",
    "ambiguous_or_general",
    "house_rules",
    "out_of_scope",
)

INTENT_SET: frozenset[str] = frozenset(INTENTS)

# Snapshot of answerability against current catalog room facts (Jawaban 1).
# house_rules is "no" while house rules are not yet stored in room data, and
# may change if UMKM adds house-rule data later.
INTENT_ANSWERABLE: dict[str, str] = {
    "price": "yes",
    "facilities": "yes",
    "availability": "yes",
    "location_and_contact": "yes",
    "ambiguous_or_general": "clarify",
    "house_rules": "no",
    "out_of_scope": "no",
}

VALID_ANSWERABLE: frozenset[str] = frozenset({"yes", "clarify", "no"})

CSV_COLUMNS: tuple[str, ...] = (
    "id",
    "text",
    "intent",
    "paraphrase_group",
    "answerable",
    "source_type",
    "review_status",
    "reviewed_by",
)

SIMULATED_SOURCE_TYPES: frozenset[str] = frozenset({"team_authored", "interview_informed"})
CLEAN_SOURCE_TYPES: frozenset[str] = frozenset({"real_anonymized"})
VALID_SOURCE_TYPES: frozenset[str] = SIMULATED_SOURCE_TYPES | CLEAN_SOURCE_TYPES
VALID_REVIEW_STATUSES: frozenset[str] = frozenset({"pending", "reviewed"})

# Single-label priority order for mixed questions (Q1). Among the four
# room-fact categories (price, availability, facilities, location_and_contact),
# the core question takes precedence; the tie-breaker below applies only when
# the core question is genuinely unclear.
PRIORITY_ORDER_Q1: tuple[str, ...] = (
    "out_of_scope",
    "house_rules",
    "availability",
    "price",
    "facilities",
    "location_and_contact",
    "ambiguous_or_general",
)

MIN_EXAMPLES_PER_INTENT = 30
MIN_GROUPS_PER_INTENT = 10
MAX_CATEGORY_RATIO = 1.5
MIN_TEXT_LENGTH = 1
MAX_TEXT_LENGTH = 500

ID_PATTERN = re.compile(r"^[A-Z][A-Z0-9_-]{2,31}$")
GROUP_PATTERN = re.compile(r"^PG_[A-Z0-9_]+$")
REVIEWER_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 \-]{1,39}$")

EDGE_PUNCTUATION = "?.!,:;'\"()[]"
_WHITESPACE_RUN = re.compile(r"\s+")


@dataclass(frozen=True)
class QuestionRow:
    """One question row loaded from a dataset CSV file."""

    id: str
    text: str
    intent: str
    paraphrase_group: str
    answerable: str
    source_type: str
    review_status: str
    reviewed_by: str
    source_file: str = ""
    line_number: int = 0
    expected_source_type: str | tuple[str, ...] = ""

    def allowed_source_types(self) -> tuple[str, ...]:
        """Return normalized tuple of allowed source_type values for this row's folder."""
        if not self.expected_source_type:
            return ()
        if isinstance(self.expected_source_type, str):
            return (self.expected_source_type,)
        return self.expected_source_type

    def to_csv_values(self) -> list[str]:
        """Return field values in canonical CSV_COLUMNS order."""
        return [
            self.id,
            self.text,
            self.intent,
            self.paraphrase_group,
            self.answerable,
            self.source_type,
            self.review_status,
            self.reviewed_by,
        ]


@dataclass(frozen=True)
class ValidationIssue:
    """Structured validation finding reported without echoing sensitive text."""

    source_file: str
    line_number: int | None
    column: str | None
    code: str
    message: str

    def format_line(self) -> str:
        """Render a readable single-line Indonesian diagnostic."""
        location = self.source_file or "<dataset>"
        if self.line_number is not None:
            location = f"{location}:{self.line_number}"
        if self.column:
            location = f"{location} [{self.column}]"
        return f"{location} ({self.code}): {self.message}"


def normalize_text(text: str) -> str:
    """Normalize text for duplicate detection (Q7).

    Applies Unicode NFC, casefold, collapses internal whitespace runs to a
    single space, and strips outer whitespace and edge punctuation.
    """
    nfc = unicodedata.normalize("NFC", text)
    folded = nfc.casefold()
    collapsed = _WHITESPACE_RUN.sub(" ", folded)
    return collapsed.strip(f" \t\r\n{EDGE_PUNCTUATION}")
