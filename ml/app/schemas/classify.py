"""Request and response schemas for POST /classify (docs/api-contract.md 4.3)."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app.schemas import ContractModel

IntentLabel = Literal[
    "price",
    "facilities",
    "availability",
    "location_and_contact",
    "ambiguous_or_general",
    "house_rules",
    "out_of_scope",
]

RuntimeIntentLabel = Literal[
    "price",
    "facilities",
    "availability",
    "location_and_contact",
    "ambiguous_or_general",
    "house_rules",
    "out_of_scope",
    "unknown",
]

QuestionText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=500),
]


class ClassifyRequest(ContractModel):
    text: QuestionText = Field(
        description="Pertanyaan calon penghuni, 1 sampai 500 karakter Unicode setelah spasi tepi dibuang."
    )


class ClassifyAlternative(ContractModel):
    intent: IntentLabel
    confidence: float = Field(ge=0.0, le=1.0)


class ClassifierInfo(ContractModel):
    kind: Literal["trained", "generative"]
    version: str = Field(min_length=1)


class ClassifyResponse(ContractModel):
    intent: RuntimeIntentLabel
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    is_confident: bool
    alternatives: list[ClassifyAlternative]
    classifier: ClassifierInfo
