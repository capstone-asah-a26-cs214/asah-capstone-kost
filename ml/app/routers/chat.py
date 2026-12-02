"""POST /chat endpoint for kost-ml (docs/api-contract.md 4.4, spec 11)."""

from __future__ import annotations

import anyio
from fastapi import APIRouter, Request

from app.log import get_logger
from app.responses import ContractJSONResponse
from app.schemas.chat import ChatRequest, ChatResponse
from app.schemas.error import ErrorBody
from app.services.chat import generate_chat_reply, prepare_chat_plan
from app.services.chat_faq import TIMEOUT_REPLY
from app.services.classifier import (
    ClassificationResult,
    ClassifierTimeoutError,
    ClassifierUnavailableError,
    DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    QuestionClassifier,
)
from app.services.gemini import Gemini

router = APIRouter()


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
        get_logger().warning("Chat fallback (classifier_unavailable).")
    except (TimeoutError, ClassifierTimeoutError):
        get_logger().warning("Chat fallback (classifier_timeout).")

    plan = prepare_chat_plan(body, classification)
    if plan.immediate is not None:
        return ContractJSONResponse(plan.immediate.model_dump(), headers={"Cache-Control": "no-store"})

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
        )
        return ContractJSONResponse(response_model.model_dump(), headers={"Cache-Control": "no-store"})

    if log_reason is not None:
        get_logger().warning("Chat fallback (%s).", log_reason)

    return ContractJSONResponse(response_model.model_dump(), headers={"Cache-Control": "no-store"})
