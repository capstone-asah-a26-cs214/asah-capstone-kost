"""Suggested follow-up questions (spec chatbot-conversation R4, R6.6).

One function, `select_suggestions`, serves both POST /chat and POST /chat/suggestions. A topic
is offered only when the request carries data for it. "Lokasi kost" is never offered: the
address is not part of the knowledge base (chatbot-rag R1.5).
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass

from app.schemas.chat import MAX_SUGGESTIONS, ChatFaqFact, ChatKostProfile, ChatRoomFact
from app.services.knowledge_base import Chunk, faq_source_id, is_status_confirmed


@dataclass(frozen=True)
class _KnowledgeView:
    rooms: list[ChatRoomFact]
    faq_topics: frozenset[str]
    profile: ChatKostProfile | None


@dataclass(frozen=True)
class Topic:
    key: str
    text: str
    has_data: Callable[[_KnowledgeView], bool]


def _faq_topic(topic: str, text: str) -> Topic:
    return Topic(f"faq:{topic}", text, lambda kb: topic in kb.faq_topics)


# The order is the priority: rooms and house rules interleaved, so a greeting offers both.
TOPICS: tuple[Topic, ...] = (
    Topic("available", "Kamar yang tersedia", lambda kb: any(is_status_confirmed(r) for r in kb.rooms)),
    Topic("price_ac", "Harga kamar AC", lambda kb: any(r.has_ac and r.monthly_price is not None for r in kb.rooms)),
    _faq_topic("hewan", "Boleh bawa hewan?"),
    Topic(
        "price_non_ac",
        "Harga kamar non-AC",
        lambda kb: any(not r.has_ac and r.monthly_price is not None for r in kb.rooms),
    ),
    _faq_topic("jam_malam", "Ada jam malam?"),
    Topic("facilities", "Fasilitas kamar", lambda kb: any(r.facilities for r in kb.rooms)),
    _faq_topic("tamu", "Boleh ada tamu menginap?"),
    Topic(
        "gender",
        "Kost putra atau putri?",
        lambda kb: kb.profile is not None or "jenis_kost" in kb.faq_topics,
    ),
    _faq_topic("pembayaran", "Cara pembayaran sewa"),
    Topic(
        "shared_facilities",
        "Fasilitas bersama",
        lambda kb: kb.profile is not None and bool(kb.profile.shared_facilities),
    ),
    _faq_topic("listrik", "Listrik termasuk sewa?"),
    Topic(
        "nearest_campus",
        "Jarak ke kampus",
        lambda kb: kb.profile is not None and bool(kb.profile.nearest_campus),
    ),
    _faq_topic("survei", "Bisa survei kamar dulu?"),
    _faq_topic("merokok", "Boleh merokok?"),
    _faq_topic("sekamar_berdua", "Boleh sekamar berdua?"),
    _faq_topic("jaminan", "Ada uang jaminan?"),
    _faq_topic("keamanan", "Keamanan kost"),
    _faq_topic("fasilitas", "Fasilitas umum kost"),
    _faq_topic("akses", "Akses jalan ke kost"),
    _faq_topic("layanan", "Layanan pengelola"),
)

_SUMMARY_TOPICS = {
    "availability": ("available",),
    "price": ("price_ac", "price_non_ac"),
}
_PROFILE_TOPICS = {"gender": "gender", "shared_facilities": "shared_facilities", "nearest_campus": "nearest_campus"}

_NON_WORD = re.compile(r"[^\w]+", re.UNICODE)


def _normalized(text: str) -> str:
    return _NON_WORD.sub(" ", text.casefold()).strip()


def used_topic_keys(chunks: Iterable[Chunk], faq: list[ChatFaqFact]) -> set[str]:
    """Topic keys of the chunks a reply was built from (R4.5)."""
    faq_topics = {faq_source_id(index): entry.topic for index, entry in enumerate(faq)}
    keys: set[str] = set()
    for chunk in chunks:
        if chunk.source_type == "faq" and chunk.source_id in faq_topics:
            topic = faq_topics[chunk.source_id]
            keys.add("gender" if topic == "jenis_kost" else f"faq:{topic}")
        elif chunk.source_type == "room_summary":
            keys.update(_SUMMARY_TOPICS.get(chunk.source_id, ()))
        elif chunk.source_type == "profile" and chunk.source_id in _PROFILE_TOPICS:
            keys.add(_PROFILE_TOPICS[chunk.source_id])
    return keys


def select_suggestions(
    rooms: list[ChatRoomFact],
    faq: list[ChatFaqFact],
    profile: ChatKostProfile | None,
    *,
    exclude_keys: Iterable[str] = (),
    recent_texts: Iterable[str] = (),
) -> list[str]:
    """Up to four short questions, only from topics that have data in this request (R4.1-R4.5)."""
    view = _KnowledgeView(rooms=list(rooms), faq_topics=frozenset(entry.topic for entry in faq), profile=profile)
    excluded = set(exclude_keys)
    recent = {_normalized(text) for text in recent_texts}
    chosen: list[str] = []
    for topic in TOPICS:
        if topic.key in excluded or _normalized(topic.text) in recent:
            continue
        if topic.has_data(view):
            chosen.append(topic.text)
        if len(chosen) == MAX_SUGGESTIONS:
            break
    return chosen
