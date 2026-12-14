"""Closed inputs and claim-level evidence for the private answer audit."""

from typing import Annotated, Literal

from pydantic import Field, StrictBool, StrictInt, StringConstraints, field_validator

from app.schemas import ContractModel
from app.schemas.chat import FaqAnswerText, RoomStatus

Topic = Literal["pets", "curfew", "status", "price", "facility"]
Facility = Literal[
    "bed", "wardrobe", "desk", "chair", "private_bathroom", "fan", "wifi",
    "hot_water", "tv", "shower", "sitting_toilet",
]


class AuditFaq(ContractModel):
    kind: Literal["faq"]
    topic: Literal["hewan", "jam_malam"]
    text: FaqAnswerText


class AuditRoom(ContractModel):
    kind: Literal["room"]
    code: str = Field(min_length=1, max_length=20, pattern=r"^[A-Z0-9-]+$")
    status: RoomStatus
    monthly_price: Annotated[StrictInt, Field(ge=0)] | None
    has_ac: StrictBool
    facilities: list[Facility] = Field(max_length=11)

    @field_validator("facilities")
    @classmethod
    def unique(cls, value: list[Facility]) -> list[Facility]:
        if len(set(value)) != len(value):
            raise ValueError("Fasilitas berulang.")
        return value


class AuditItem(ContractModel):
    answer: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    sources: list[Annotated[AuditFaq | AuditRoom, Field(discriminator="kind")]] = Field(min_length=1, max_length=10)


class AnswerAuditRequest(ContractModel):
    items: list[AuditItem] = Field(min_length=1, max_length=50)


class AuditResult(ContractModel):
    label: Literal["consistent", "review", "insufficient"]
    topic: Topic | None
    source_index: Annotated[int, Field(ge=0, le=9)] | None


class AnswerAuditResponse(ContractModel):
    results: list[AuditResult] = Field(min_length=1, max_length=50)
