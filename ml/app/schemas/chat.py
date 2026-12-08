"""Request and response schemas for POST /chat (docs/api-contract.md 4.4)."""

from __future__ import annotations

import re
from datetime import date
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, field_validator, model_validator

from app.schemas import ContractModel
from app.schemas.classify import QuestionText, RuntimeIntentLabel

ChatRole = Literal["user", "assistant"]
HouseLocation = Literal["front", "back"]
RoomStatus = Literal["available", "occupied", "unconfirmed"]
# chatbot-conversation (contract 0.11): conversational reply types; "fallback" only for technical failures.
ReplyType = Literal[
    "greeting",
    "thanks",
    "smalltalk",
    "answer",
    "clarify",
    "no_data",
    "out_of_scope",
    "handoff",
    "fallback",
    # Contract 0.15 (chatbot-conversation R14): kost-web writes the address into the reply.
    "location",
]
REPLY_TYPES_WITH_REASON = frozenset({"no_data", "out_of_scope", "fallback"})
REPLY_TYPES_WITHOUT_REASON = frozenset({"greeting", "thanks", "smalltalk", "answer", "clarify", "location"})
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

# owner-insights (contract 0.22): the nearest topic of a question, from a closed list; never text.
NearestTopic = Literal[
    "faq:jenis_kost",
    "faq:sekamar_berdua",
    "faq:jam_malam",
    "faq:tamu",
    "faq:merokok",
    "faq:hewan",
    "faq:survei",
    "faq:akses",
    "faq:pembayaran",
    "faq:jaminan",
    "faq:fasilitas",
    "faq:keamanan",
    "faq:layanan",
    "faq:listrik",
    "faq:lainnya",
    "shared_facility",
    "room",
    "location",
    "other",
]
MAX_SOURCE_IDS = 10
SourceIdText = Annotated[str, StringConstraints(min_length=1, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")]

MAX_FAQ_ENTRIES = 30
MAX_SUGGESTIONS = 4
MAX_SUGGESTION_LENGTH = 40
SuggestionText = Annotated[str, StringConstraints(min_length=1, max_length=MAX_SUGGESTION_LENGTH)]
MAX_FAQ_QUESTION_LENGTH = 200
MAX_FAQ_ANSWER_LENGTH = 600

MAX_ROOM_DIMENSION_M = 20
_DATE_TEXT = re.compile(r"\d{4}-\d{2}-\d{2}")
MAX_HISTORY_ENTRIES = 6
MAX_HISTORY_CONTENT_LENGTH = 500
HistoryContent = Annotated[str, StringConstraints(max_length=MAX_HISTORY_CONTENT_LENGTH)]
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
    # Contract 0.18 (chatbot-conversation R22.1-R22.2): room length and width in meters. Optional,
    # so an older kost-web that does not send them is still accepted; a size counts as recorded
    # only when both are present.
    length_m: float | None = Field(default=None, gt=0, le=MAX_ROOM_DIMENSION_M)
    width_m: float | None = Field(default=None, gt=0, le=MAX_ROOM_DIMENSION_M)
    # Contract 0.20 (catalog-reach R5.1-R5.4): the date an occupied room is free again, YYYY-MM-DD.
    # Optional, so an older kost-web is still accepted. Used only for an occupied room with a real
    # status and a date from today (WIB) on (knowledge_base.soon_available_date); ignored otherwise.
    available_from: date | None = None

    @field_validator("available_from", mode="before")
    @classmethod
    def _date_text_only(cls, value: object) -> object:
        """Contract 0.20: only the text YYYY-MM-DD (or null); a number or a date-time is refused (422)."""
        if value is None or isinstance(value, date):
            return value
        if not isinstance(value, str) or not _DATE_TEXT.fullmatch(value):
            raise ValueError("available_from must be a date written YYYY-MM-DD")
        return value


class ChatSiteFact(ContractModel):
    name: str = Field(min_length=1, max_length=120)
    address: str = Field(max_length=500)


class ChatFaqFact(ContractModel):
    topic: FaqTopic
    question: FaqQuestionText
    answer: FaqAnswerText


MAX_PROFILE_FACILITIES = 11
MAX_PROFILE_FACILITY_LENGTH = 60
MAX_PROFILE_CAMPUS_LENGTH = 80

KostGender = Literal["putra", "putri", "campur"]
# Contract 0.16 (chatbot-conversation R17): "computed" for an answer from the room computation.
AnswerPath = Literal["retrieval", "keyword", "computed", "fallback"]
ProfileFacilityText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_PROFILE_FACILITY_LENGTH)
]
ProfileCampusText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_PROFILE_CAMPUS_LENGTH)
]


class ChatKostProfile(ContractModel):
    """Kost profile facts for retrieval (chatbot-rag R1.2): no address, coordinates, or contact."""

    gender: KostGender
    shared_facilities: list[ProfileFacilityText] = Field(default_factory=list, max_length=MAX_PROFILE_FACILITIES)
    nearest_campus: ProfileCampusText | None = None
    distance_km: float | None = Field(default=None, ge=0, le=20)


class ChatRequest(ContractModel):
    message: QuestionText = Field(
        description="Pertanyaan calon penghuni, 1 sampai 500 karakter Unicode setelah spasi tepi dibuang."
    )
    history: list[ChatHistoryEntry] = Field(
        default_factory=list,
        max_length=MAX_HISTORY_ENTRIES,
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
    profile: ChatKostProfile | None = Field(
        default=None,
        description=(
            "Profil kost dari kost-web: jenis kost, label fasilitas bersama, kampus terdekat, dan jaraknya "
            "(chatbot-rag). Tidak dikirim bila pengelola belum mengisi profil."
        ),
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
    answer_path: AnswerPath = Field(
        default="fallback",
        description=(
            '"retrieval" bila Gemini dipanggil dengan potongan hasil retrieval, "keyword" bila lewat jalur '
            'kata kunci FAQ, "computed" bila Gemini dipanggil dengan hasil hitung kamar (kontrak 0.16), '
            'dan "fallback" bila Gemini tidak dipanggil (chatbot-rag R4.1).'
        ),
    )
    partial: bool = Field(
        default=False,
        description=(
            "true hanya untuk reply_type answer yang menjawab sebagian pertanyaan; bagian yang belum ada "
            "infonya disebut di jawaban (kontrak 0.16, chatbot-conversation R18)."
        ),
    )
    suggestions: list[SuggestionText] = Field(
        default_factory=list,
        max_length=MAX_SUGGESTIONS,
        description=(
            "0 sampai 4 pertanyaan pendek dari topik yang ada datanya di permintaan ini "
            "(chatbot-conversation R4)."
        ),
    )
    nearest_topic: NearestTopic | None = Field(
        default=None,
        description=(
            "Topik terdekat pertanyaan dari daftar tertutup, juga bila skor kemiripan di bawah ambang; "
            "null bila tidak ada pencarian atau sumber (kontrak 0.22, owner-insights R3.1). Tanpa teks."
        ),
    )
    source_ids: list[SourceIdText] = Field(
        default_factory=list,
        max_length=MAX_SOURCE_IDS,
        description=(
            "Id potongan sumber jawaban seperti chunk_ids di log (faq-NN, kode kamar, profile-{id}, "
            "summary-{id}), paling banyak 10; kosong bila tidak ada (kontrak 0.22)."
        ),
    )

    @model_validator(mode="after")
    def _reason_matches_reply_type(self) -> ChatResponse:
        """fallback_reason is set for no_data, out_of_scope, fallback; null for conversational replies."""
        if self.reply_type in REPLY_TYPES_WITH_REASON and self.fallback_reason is None:
            raise ValueError(f"fallback_reason is required for reply_type {self.reply_type}.")
        if self.reply_type in REPLY_TYPES_WITHOUT_REASON and self.fallback_reason is not None:
            raise ValueError(f"fallback_reason must be null for reply_type {self.reply_type}.")
        if self.partial and self.reply_type != "answer":
            raise ValueError("partial is only allowed for reply_type answer.")
        return self


class ChatSuggestionsRequest(ContractModel):
    """POST /chat/suggestions (contract 4.4a): the knowledge base only, same rules as ChatRequest."""

    rooms: list[ChatRoomFact] = Field(description="Daftar fakta kamar publik yang sudah terverifikasi dari kost-web.")
    faq: list[ChatFaqFact] = Field(
        default_factory=list,
        max_length=MAX_FAQ_ENTRIES,
        description="Daftar entri FAQ terverifikasi dan aktif dari kost-web, maksimal 30 entri.",
    )
    profile: ChatKostProfile | None = Field(
        default=None,
        description="Profil kost dari kost-web, sama dengan POST /chat. Tidak dikirim bila belum diisi.",
    )


class ChatSuggestionsResponse(ContractModel):
    suggestions: list[SuggestionText] = Field(
        max_length=MAX_SUGGESTIONS,
        description="0 sampai 4 pertanyaan pendek dari topik yang ada datanya (chatbot-conversation R6.6).",
    )
