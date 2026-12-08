"""The nearest topic of a chat question (spec owner-insights R3, contract 0.22).

A closed category only, worked out from what the request already went through: the stage that
answered, the pill, the FAQ keyword match, or the best retrieval chunk whatever its score. It
never holds question or chunk text, and needs no extra embedding or Gemini call.
"""

from __future__ import annotations

from typing import Literal, get_args

from app.schemas.chat import ChatRequest, ChatResponse, FaqTopic, NearestTopic
from app.services.chat_faq_match import match_faq_by_keyword
from app.services.knowledge_base import Chunk
from app.services.retrieval import RetrievalResult

Stage = Literal["early", "guard", "shared", "plan"]

NEAREST_TOPICS: frozenset[str] = frozenset(get_args(NearestTopic))
FAQ_TOPICS: frozenset[str] = frozenset(get_args(FaqTopic))


def faq_topic(topic: str) -> NearestTopic:
    name = f"faq:{topic}"
    return name if name in NEAREST_TOPICS else "other"  # type: ignore[return-value]


def topic_for_chunk(chunk: Chunk, request: ChatRequest) -> NearestTopic:
    if chunk.source_type == "faq":
        # faq-NN is the 1-based position of the entry in request.faq (knowledge_base.faq_source_id).
        try:
            index = int(chunk.source_id.removeprefix("faq-")) - 1
        except ValueError:
            return "other"
        if 0 <= index < len(request.faq):
            return faq_topic(request.faq[index].topic)
        return "other"
    if chunk.source_type in ("room", "room_summary"):
        return "room"
    if chunk.source_type == "profile":
        if chunk.source_id in ("location", "nearest_campus"):
            return "location"
        if chunk.source_id.startswith("shared-"):
            return "shared_facility"
    return "other"


def topic_for_pill(pill_key: str) -> NearestTopic:
    if pill_key.startswith("faq:"):
        return faq_topic(pill_key.removeprefix("faq:"))
    if pill_key.startswith("shared:"):
        return "shared_facility"
    if pill_key == "nearest_campus":
        return "location"
    if pill_key == "gender":
        return "other"
    # available, price_ac, price_non_ac, room_facility:<slug>
    return "room"


def topic_for_retrieval(request: ChatRequest, retrieval: RetrievalResult | None) -> NearestTopic | None:
    if retrieval is None:
        return None
    if retrieval.pill and retrieval.pill_key is not None:
        return topic_for_pill(retrieval.pill_key)
    if retrieval.topic_set == "rules":
        return "other"
    if retrieval.hits:
        return topic_for_chunk(retrieval.hits[0].chunk, request)
    if retrieval.nearest is not None:
        return topic_for_chunk(retrieval.nearest.chunk, request)
    return None


def nearest_topic_for(
    request: ChatRequest,
    response: ChatResponse,
    retrieval: RetrievalResult | None,
    *,
    stage: Stage,
    computed: bool = False,
    keyword: bool = False,
) -> NearestTopic | None:
    """design.md section 3, in this order."""
    if stage == "early":
        return None
    if response.reply_type == "location":
        return "location"
    if stage == "guard":
        # The only no_data of the guards is a room code that is not in rooms.
        return "room" if response.reply_type == "no_data" else None
    if stage == "shared":
        return "shared_facility"
    if computed:
        return "room"
    if keyword:
        match = match_faq_by_keyword(request.message, request.faq)
        if match is not None:
            return faq_topic(match[0])
    return topic_for_retrieval(request, retrieval)
