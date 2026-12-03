"""The answer flow of POST /chat before spec chatbot-rag (spec 11 + kost-faq R6 and R6.1a).

Kept unchanged as the baseline for pipelines.rag_evaluation (chatbot-rag R5.5)
and its tests. The /chat route no longer uses it.
"""

from __future__ import annotations

from dataclasses import replace

from app.schemas.chat import ChatRequest, ChatResponse
from app.services import chat_faq
from app.services.chat import (
    ANSWERABLE_INTENTS,
    ChatPlan,
    _fallback,
    _filter_rooms_by_attributes,
    _immediate,
    _match_mentioned_rooms,
    is_prompt_injection,
    is_sensitive_data_request,
    mentions_transaction_action,
)
from app.services.chat_faq_match import match_faq_by_keyword, select_relevant_faq
from app.services.chat_prompts import build_limited_context, build_user_prompt
from app.services.classifier import ClassificationResult
from app.services.text_normalization import UNKNOWN_INTENT


def _faq_keyword_plan(request: ChatRequest, classification: ClassificationResult) -> ChatPlan | None:
    keyword_match = match_faq_by_keyword(request.message, request.faq)
    if keyword_match is None:
        return None
    _topic, entries = keyword_match
    context = build_limited_context(intent="house_rules", rooms=[], site=request.site, faq=entries)
    prompt = build_user_prompt(message=request.message, history=request.history, context=context)
    effective = replace(classification, intent="house_rules", is_confident=False)
    return ChatPlan(None, prompt, [], effective, "keyword", "keyword")


def prepare_legacy_chat_plan(
    request: ChatRequest,
    classification: ClassificationResult | None,
) -> ChatPlan:
    """The deterministic branches of the old flow, or the user prompt for Gemini."""
    if classification is None:
        return _immediate(
            _fallback(
                reply=chat_faq.LOW_CONFIDENCE_REPLY,
                reason="low_confidence",
                intent=UNKNOWN_INTENT,
                confidence=None,
                is_confident=False,
            ),
            classification,
        )

    if is_prompt_injection(request.message):
        return _immediate(
            _fallback(
                reply=chat_faq.OUT_OF_SCOPE_REPLY,
                reason="out_of_scope",
                intent="out_of_scope",
                confidence=classification.confidence,
                is_confident=classification.is_confident,
            ),
            classification,
        )

    if is_sensitive_data_request(request.message):
        return _immediate(
            _fallback(
                reply=chat_faq.PRIVACY_REFUSAL_REPLY,
                reason="out_of_scope",
                intent="out_of_scope",
                confidence=classification.confidence,
                is_confident=classification.is_confident,
            ),
            classification,
        )

    intent = classification.intent
    confidence = classification.confidence
    is_confident = classification.is_confident

    if not is_confident or intent == UNKNOWN_INTENT:
        if not mentions_transaction_action(request.message):
            keyword_plan = _faq_keyword_plan(request, classification)
            if keyword_plan is not None:
                return keyword_plan
        return _immediate(
            _fallback(
                reply=chat_faq.LOW_CONFIDENCE_REPLY,
                reason="low_confidence",
                intent=UNKNOWN_INTENT,
                confidence=confidence,
                is_confident=False,
            ),
            classification,
        )

    if intent == "out_of_scope":
        if not mentions_transaction_action(request.message):
            keyword_plan = _faq_keyword_plan(request, classification)
            if keyword_plan is not None:
                return keyword_plan
        return _immediate(
            _fallback(
                reply=chat_faq.OUT_OF_SCOPE_REPLY,
                reason="out_of_scope",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    if intent == "house_rules":
        relevant_faq = select_relevant_faq(request.message, intent=intent, faq=request.faq)
        if not relevant_faq:
            return _immediate(
                _fallback(
                    reply=chat_faq.HOUSE_RULES_REPLY,
                    reason="no_data",
                    intent=intent,
                    confidence=confidence,
                    is_confident=True,
                ),
                classification,
            )
        context = build_limited_context(intent=intent, rooms=[], site=request.site, faq=relevant_faq)
        prompt = build_user_prompt(message=request.message, history=request.history, context=context)
        return ChatPlan(None, prompt, [], classification)

    if intent == "ambiguous_or_general":
        return _immediate(
            ChatResponse(
                reply=chat_faq.CLARIFICATION_REPLY,
                reply_type="clarification",
                fallback_reason=None,
                intent=intent,
                confidence=confidence,
                is_confident=True,
                room_codes=[],
                generated_by="static_faq",
                model=None,
            ),
            classification,
        )

    if intent not in ANSWERABLE_INTENTS:
        return _immediate(
            _fallback(
                reply=chat_faq.LOW_CONFIDENCE_REPLY,
                reason="low_confidence",
                intent=UNKNOWN_INTENT,
                confidence=confidence,
                is_confident=False,
            ),
            classification,
        )

    matched_rooms, unknown_explicit_code = _match_mentioned_rooms(request.message, request.rooms)
    if unknown_explicit_code:
        return _immediate(
            _fallback(
                reply=chat_faq.NO_ROOM_CODE_REPLY,
                reason="no_data",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    relevant_rooms = _filter_rooms_by_attributes(request.message, matched_rooms)
    relevant_faq = select_relevant_faq(request.message, intent=intent, faq=request.faq)

    if intent in {"price", "facilities", "availability"} and not relevant_rooms and not relevant_faq:
        return _immediate(
            _fallback(
                reply=chat_faq.NO_DATA_REPLY,
                reason="no_data",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    if intent == "price":
        priced_rooms = [room for room in relevant_rooms if room.monthly_price is not None]
        if not priced_rooms and not relevant_faq:
            return _immediate(
                _fallback(
                    reply=chat_faq.NO_PRICE_DATA_REPLY,
                    reason="no_data",
                    intent=intent,
                    confidence=confidence,
                    is_confident=True,
                ),
                classification,
            )
        relevant_rooms = priced_rooms

    if intent == "location_and_contact" and not request.site.address.strip() and not relevant_rooms and not relevant_faq:
        return _immediate(
            _fallback(
                reply=chat_faq.NO_DATA_REPLY,
                reason="no_data",
                intent=intent,
                confidence=confidence,
                is_confident=True,
            ),
            classification,
        )

    context = build_limited_context(intent=intent, rooms=relevant_rooms, site=request.site, faq=relevant_faq)
    prompt = build_user_prompt(message=request.message, history=request.history, context=context)
    return ChatPlan(None, prompt, relevant_rooms, classification)
