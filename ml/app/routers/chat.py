"""POST /chat endpoint for kost-ml (docs/api-contract.md 4.4, spec 11, spec chatbot-rag)."""

from __future__ import annotations

import anyio
from fastapi import APIRouter, Request

from app.log import get_logger
from app.responses import ContractJSONResponse
from app.schemas.chat import ChatRequest, ChatResponse
from app.schemas.error import ErrorBody
from app.services.chat import generate_chat_reply, guard_plan, prepare_chat_plan
from app.services.chat_faq import TIMEOUT_REPLY
from app.services.classifier import (
    ClassificationResult,
    ClassifierTimeoutError,
    ClassifierUnavailableError,
    DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    QuestionClassifier,
)
from app.services.gemini import Gemini
from app.services.knowledge_base import build_chunks
from app.services.retrieval import RETRIEVAL_TIMEOUT_SECONDS, RetrievalResult, Retriever

router = APIRouter()


def _log_answer(response: ChatResponse, retrieval: RetrievalResult | None, retrieval_off: str | None) -> None:
    """chatbot-rag R4.3: one metadata line per answer, never the question, reply, or chunk text."""
    if retrieval is None:
        hits, sources, failure = 0, "-", retrieval_off or "-"
    else:
        hits = len(retrieval.hits)
        sources = ",".join(sorted({hit.chunk.source_type for hit in retrieval.hits})) or "-"
        failure = retrieval.failure or "-"
    get_logger().info(
        "chat_answer answer_path=%s intent=%s reply_type=%s fallback_reason=%s hits=%d sources=%s embedding_failure=%s",
        response.answer_path,
        response.intent,
        response.reply_type,
        response.fallback_reason or "-",
        hits,
        sources,
        failure,
    )


def _reply(response: ChatResponse, retrieval: RetrievalResult | None, retrieval_off: str | None) -> ContractJSONResponse:
    _log_answer(response, retrieval, retrieval_off)
    return ContractJSONResponse(response.model_dump(), headers={"Cache-Control": "no-store"})


@router.post(
    "/chat",
    operation_id="chat_reply",
    summary="Answer room question",
    response_class=ContractJSONResponse,
    responses={
        200: {"model": ChatResponse, "description": "Jawaban chatbot atau jawaban cadangan FAQ statis."},
        400: {"model": ErrorBody, "description": "Body bukan JSON yang sah atau kosong (BAD_REQUEST)."},
        422: {"model": ErrorBody, "description": "Isi permintaan tidak memenuhi aturan validasi (VALIDATION_ERROR)."},
    },
)
async def chat_reply(body: ChatRequest, request: Request) -> ContractJSONResponse:
    classifier: QuestionClassifier = request.app.state.classifier
    gemini: Gemini = request.app.state.gemini
    settings = request.app.state.settings
    retriever: Retriever | None = getattr(request.app.state, "retriever", None)
    retrieval_off: str | None = getattr(request.app.state, "retrieval_disabled_reason", None)
    retrieval_timeout: float = getattr(request.app.state, "retrieval_timeout_seconds", RETRIEVAL_TIMEOUT_SECONDS)
    classify_timeout: float = getattr(
        request.app.state,
        "classify_timeout_seconds",
        DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    )

    classification: ClassificationResult | None = None
    try:
        with anyio.fail_after(classify_timeout):
            classification = await anyio.to_thread.run_sync(
                classifier.classify,
                body.message,
                abandon_on_cancel=True,
            )
    except ClassifierUnavailableError:
        get_logger().warning("Chat classifier unavailable (classifier_unavailable).")
    except (TimeoutError, ClassifierTimeoutError):
        get_logger().warning("Chat classifier unavailable (classifier_timeout).")

    # chatbot-rag R3.1: guards run before any embedding call, so a refused message never
    # leaves kost-ml.
    guarded = guard_plan(body, classification)
    if guarded is not None and guarded.immediate is not None:
        return _reply(guarded.immediate, None, None)

    retrieval: RetrievalResult | None = None
    if retriever is not None:
        chunks = build_chunks(body.rooms, body.faq, body.profile)
        try:
            with anyio.fail_after(retrieval_timeout):
                # An abandoned thread keeps filling the chunk vector cache for the next request.
                retrieval = await anyio.to_thread.run_sync(
                    lambda: retriever.search(body.message, chunks),
                    abandon_on_cancel=True,
                )
        except TimeoutError:
            retrieval = RetrievalResult([], "timeout")
        if retrieval.failure is not None:
            get_logger().warning("Chat retrieval unavailable (%s); using the FAQ keyword path.", retrieval.failure)

    plan = prepare_chat_plan(body, classification, retrieval)
    if plan.immediate is not None:
        return _reply(plan.immediate, retrieval, retrieval_off)

    # The effective classification: for the FAQ keyword path (kost-faq R6) the intent is house_rules.
    effective = plan.classification
    prompt = plan.prompt
    assert effective is not None and prompt is not None
    gemini_timeout = float(settings.gemini_timeout_seconds)

    try:
        with anyio.fail_after(gemini_timeout):
            response_model, log_reason = await anyio.to_thread.run_sync(
                lambda: generate_chat_reply(
                    request=body,
                    classification=effective,
                    prompt=prompt,
                    relevant_rooms=plan.relevant_rooms,
                    gemini=gemini,
                    model_name=settings.gemini_model,
                    timeout_seconds=gemini_timeout,
                    faq_match=plan.faq_match,
                    answer_path=plan.answer_path,
                    context_rooms=plan.context_rooms,
                ),
                abandon_on_cancel=True,
            )
    except TimeoutError:
        get_logger().warning("Chat fallback (timeout).")
        response_model = ChatResponse(
            reply=TIMEOUT_REPLY,
            reply_type="fallback",
            fallback_reason="timeout",
            intent=effective.intent,  # type: ignore[arg-type]
            confidence=effective.confidence,
            is_confident=effective.is_confident,
            room_codes=[],
            generated_by="static_faq",
            model=None,
            faq_match=plan.faq_match,
            answer_path=plan.answer_path,
        )
        return _reply(response_model, retrieval, retrieval_off)

    if log_reason is not None:
        get_logger().warning("Chat fallback (%s).", log_reason)

    return _reply(response_model, retrieval, retrieval_off)
