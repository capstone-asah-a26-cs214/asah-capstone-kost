"""Shared text normalization and intent constants for question classification.

Lives inside ml/app/services so both the offline training pipeline
(ml/pipelines/question_classification) and the runtime service (POST /classify,
where ml/Dockerfile copies app and artifacts without pipelines) apply the exact
same deterministic transformation (spec 10, R2.3, QC5).
"""

from __future__ import annotations

import re
import unicodedata

# Seven official intent categories from docs/api-contract.md section 4.3
# (approved in spec 8, 25 November 2026). Fixed order for confusion matrices
# and deterministic tie-breaking.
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

# Runtime-only fallback label when confidence is below threshold or no known
# features appear in the normalized question. Never appears in dataset labels.
UNKNOWN_INTENT = "unknown"

PREPROCESSING_SPEC: dict[str, object] = {
    "function": "app.services.text_normalization.normalize_question_text",
    "steps": [
        "Normalisasi Unicode NFC",
        "Konversi huruf kecil dengan casefold()",
        "Penggantian tanda baca dan simbol non-alfanumerik menjadi spasi",
        "Peruntuhan spasi beruntun menjadi satu spasi dan pembuangan spasi tepi",
    ],
    "stateless": True,
    "vectorizer_fit_scope": "train.csv only (and train fold only during CV)",
}

_NON_WORD_OR_UNDERSCORE = re.compile(r"[^\w\s]|_")
_WHITESPACE_RUN = re.compile(r"\s+")


def normalize_question_text(text: str) -> str:
    """Apply deterministic, stateless text normalization shared by train and serve."""
    nfc = unicodedata.normalize("NFC", text)
    folded = nfc.casefold()
    spaced = _NON_WORD_OR_UNDERSCORE.sub(" ", folded)
    return _WHITESPACE_RUN.sub(" ", spaced).strip()
