"""Request and response schemas for POST /chat (docs/api-contract.md 4.4)."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app.schemas import ContractModel
from app.schemas.classify import QuestionText, RuntimeIntentLabel

ChatRole = Literal["user", "assistant"]
HouseLocation = Literal["front", "back"]
RoomStatus = Literal["available", "occupied", "unconfirmed"]
ReplyType = Literal["answer", "clarification", "fallback"]
FallbackReason = Literal[
    "no_data",
    "low_confidence",
    "out_of_scope",
    "timeout",
    "quota_exhausted",
    "provider_error",
]
GeneratedBy = Literal["generative", "static_faq"]
FaqMatch = Literal["keyword"]

FaqTopic = Literal[
    "jenis_kost",
    "sekamar_berdua",
    "jam_malam",
    "tamu",
    "merokok",
    "hewan",
    "survei",
    "akses",
    "pembayaran",
    "jaminan",
    "fasilitas",
    "keamanan",
    "layanan",
    "listrik",
    "lainnya",
]

MAX_FAQ_ENTRIES = 30
MAX_FAQ_QUESTION_LENGTH = 200
MAX_FAQ_ANSWER_LENGTH = 600

HistoryContent = Annotated[str, StringConstraints(max_length=500)]
RoomCodeText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
FaqQuestionText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_FAQ_QUESTION_LENGTH)
]
FaqAnswerText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_FAQ_ANSWER_LENGTH)
]


class ChatHistoryEntry(ContractModel):
    role: ChatRole
    content: HistoryContent


class ChatRoomFact(ContractModel):
    code: RoomCodeText
    name: str | None
    room_type: str = Field(min_length=1, max_length=120)
    monthly_price: int | None = Field(default=None, ge=0)
    facilities: list[str]
    house_location: HouseLocation
    has_ac: bool
    status: RoomStatus
    status_updated_at: str | None
    is_status_simulated: bool


class ChatSiteFact(ContractModel):
    name: str = Field(min_length=1, max_length=120)
    address: str = Field(max_length=500)


class ChatFaqFact(ContractModel):
    topic: FaqTopic
    question: FaqQuestionText
    answer: FaqAnswerText


class ChatRequest(ContractModel):
    message: QuestionText = Field(
        description="Pertanyaan calon penghuni, 1 sampai 500 karakter Unicode setelah spasi tepi dibuang."
    )
    history: list[ChatHistoryEntry] = Field(
        default_factory=list,
        max_length=6,
        description="Riwayat percakapan singkat, paling banyak 6 entri terbaru.",
    )
    rooms: list[ChatRoomFact] = Field(
        description="Daftar fakta kamar publik yang sudah terverifikasi dari kost-web."
    )
    site: ChatSiteFact = Field(description="Nama dan alamat kost dari konfigurasi kost-web.")
    faq: list[ChatFaqFact] = Field(
        default_factory=list,
        max_length=MAX_FAQ_ENTRIES,
        description="Daftar entri FAQ terverifikasi dan aktif dari kost-web, maksimal 30 entri.",
    )


class ChatResponse(ContractModel):
    reply: str = Field(min_length=1)
    reply_type: ReplyType
    fallback_reason: FallbackReason | None
    intent: RuntimeIntentLabel
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    is_confident: bool
    room_codes: list[str]
    generated_by: GeneratedBy
    model: str | None
    faq_match: FaqMatch | None = Field(
        default=None,
        description=(
            '"keyword" bila jawaban berasal dari jalur pencocokan kata kunci FAQ untuk pertanyaan '
            "tidak yakin atau out_of_scope (kost-faq R6); null untuk jalur lain."
        ),
    )
