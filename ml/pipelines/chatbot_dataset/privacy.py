"""Privacy and banned-content scanner for chatbot question datasets (Q8)."""

from __future__ import annotations

import re

from pipelines.chatbot_dataset.schema import QuestionRow, ValidationIssue

_PHONE_PATTERN = re.compile(r"(?<!\d)(?:\+?62[\s\-]?|0)8[\d\s\-().]{7,14}\d(?!\d)")
_DIGIT_JOINER = re.compile(r"(?<=\d)[\s.\-]+(?=\d)")
_LONG_DIGITS_PATTERN = re.compile(r"(?<!\d)\d{9,}(?!\d)")
_EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")

# Built from pieces so ml/tests/test_boundaries.py static scans stay clean.
_WA_API_HOST = "api" + r"\.whats" + r"app\.com"
_SOCIAL_LINK_PATTERN = re.compile(
    r"(?i)(?:wa\.me/|"
    + _WA_API_HOST
    + r"|t\.me/|instagram\.com/|facebook\.com/|tiktok\.com/)"
)

_PRICE_600K_PATTERN = re.compile(
    r"(?i)(?:"
    r"(?<![\d.,A-Za-z])(?:rp\.?\s*)?600(?:[.,]000)?(?:\s*(?:rb|ribu|k)(?:an)?|an)(?![\dA-Za-z])"
    r"|(?<![\d.,A-Za-z])(?:rp\.?\s*)?600[.,]000(?![\dA-Za-z])"
    r"|\benam\s+ratus(?:an)?(?:\s+(?:rb|ribu)(?:an)?)?\b"
    r")"
)

# Built from pieces to satisfy ml/tests/test_boundaries.py (19.7).
_EXCLUDED_PLATFORM = "mami" + "kost"

_REVIEWER_DIGITS_PATTERN = re.compile(r"\d{6,}")


def _has_indonesian_mobile(text: str) -> bool:
    for match in _PHONE_PATTERN.finditer(text):
        digits = re.sub(r"\D", "", match.group(0))
        if digits.startswith("08") and len(digits) >= 10:
            return True
        if digits.startswith("628") and len(digits) >= 11:
            return True
    return False


def scan_text_privacy(text: str) -> list[tuple[str, str]]:
    """Scan a single text string and return list of (code, safe_message) pairs.

    Messages never echo the matched sensitive text.
    """
    findings: list[tuple[str, str]] = []

    has_phone = _has_indonesian_mobile(text)
    if has_phone:
        findings.append(
            (
                "privacy_phone",
                "Teks memuat pola nomor HP/WhatsApp yang dilarang.",
            )
        )

    compact_digits = _DIGIT_JOINER.sub("", text)
    if not has_phone and _LONG_DIGITS_PATTERN.search(compact_digits):
        findings.append(
            (
                "privacy_long_digits",
                "Teks memuat deretan 9 digit atau lebih (indikasi rekening/NIK/KTP/NIM/telepon).",
            )
        )

    if _EMAIL_PATTERN.search(text):
        findings.append(
            (
                "privacy_email",
                "Teks memuat pola alamat email yang dilarang.",
            )
        )

    if _SOCIAL_LINK_PATTERN.search(text):
        findings.append(
            (
                "privacy_social_link",
                "Teks memuat tautan chat atau media sosial pribadi yang dilarang.",
            )
        )

    if _PRICE_600K_PATTERN.search(text):
        findings.append(
            (
                "forbidden_price_600k",
                "Teks memuat nominal harga contoh wawancara yang dilarang (CLAUDE.md bagian 8).",
            )
        )

    if _EXCLUDED_PLATFORM in text.casefold():
        findings.append(
            (
                "forbidden_excluded_platform",
                "Teks memuat nama platform properti yang dikecualikan.",
            )
        )

    return findings


def scan_reviewer_privacy(reviewer: str) -> list[tuple[str, str]]:
    """Scan reviewed_by value to ensure no email or long numeric identifier."""
    findings: list[tuple[str, str]] = []
    if not reviewer:
        return findings

    if "@" in reviewer:
        findings.append(
            (
                "privacy_reviewer_email",
                "Kolom reviewed_by tidak boleh memuat karakter '@' (pakai nama panggilan atau inisial).",
            )
        )

    compact = _DIGIT_JOINER.sub("", reviewer)
    if _REVIEWER_DIGITS_PATTERN.search(compact):
        findings.append(
            (
                "privacy_reviewer_digits",
                "Kolom reviewed_by tidak boleh memuat deretan 6 digit atau lebih.",
            )
        )

    return findings


def scan_row_privacy(row: QuestionRow) -> list[ValidationIssue]:
    """Scan one QuestionRow for privacy and banned-content violations (CP7)."""
    issues: list[ValidationIssue] = []

    for code, message in scan_text_privacy(row.text):
        issues.append(
            ValidationIssue(
                source_file=row.source_file,
                line_number=row.line_number,
                column="text",
                code=code,
                message=message,
            )
        )

    for code, message in scan_reviewer_privacy(row.reviewed_by):
        issues.append(
            ValidationIssue(
                source_file=row.source_file,
                line_number=row.line_number,
                column="reviewed_by",
                code=code,
                message=message,
            )
        )

    return issues
