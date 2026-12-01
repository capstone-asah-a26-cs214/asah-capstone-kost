"""POST /classify endpoint for kost-ml (docs/api-contract.md 4.3, spec 10 R5)."""

from __future__ import annotations

import anyio
from fastapi import APIRouter, Request

from app.errors import error_response
from app.log import get_logger
from app.responses import ContractJSONResponse
from app.schemas.classify import ClassifyRequest, ClassifyResponse
from app.schemas.error import ErrorBody
from app.services.classifier import (
    ClassifierTimeoutError,
    ClassifierUnavailableError,
    DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    QuestionClassifier,
)

CLASSIFIER_UNAVAILABLE_MESSAGE = "Pengklasifikasi pertanyaan belum siap dipakai. Coba lagi beberapa saat lagi."
CLASSIFIER_TIMEOUT_MESSAGE = "Pengklasifikasi pertanyaan tidak menjawab dalam batas waktu. Coba lagi beberapa saat lagi."

router = APIRouter()


@router.post(
    "/classify",
    operation_id="classify_question",
    summary="Classify question",
    response_class=ContractJSONResponse,
    responses={
        200: {"model": ClassifyResponse, "description": "Hasil klasifikasi kategori pertanyaan."},
        400: {"model": ErrorBody, "description": "Body bukan JSON yang sah atau kosong (BAD_REQUEST)."},
        422: {"model": ErrorBody, "description": "Isi permintaan tidak memenuhi aturan validasi (VALIDATION_ERROR)."},
        503: {"model": ErrorBody, "description": "Pengklasifikasi belum siap dipakai (SERVICE_UNAVAILABLE)."},
        504: {"model": ErrorBody, "description": "Pengklasifikasi melewati batas waktu (UPSTREAM_TIMEOUT)."},
    },
)
async def classify_question(body: ClassifyRequest, request: Request) -> ContractJSONResponse:
    classifier: QuestionClassifier = request.app.state.classifier
    timeout_seconds: float = getattr(request.app.state, "classify_timeout_seconds", DEFAULT_CLASSIFY_TIMEOUT_SECONDS)

    try:
        with anyio.fail_after(timeout_seconds):
            result = await anyio.to_thread.run_sync(
                classifier.classify,
                body.text,
                abandon_on_cancel=True,
            )
    except ClassifierUnavailableError:
        get_logger().warning("Classify rejected (SERVICE_UNAVAILABLE).")
        return error_response(503, "SERVICE_UNAVAILABLE", CLASSIFIER_UNAVAILABLE_MESSAGE)
    except (TimeoutError, ClassifierTimeoutError):
        get_logger().warning("Classify failed (UPSTREAM_TIMEOUT).")
        return error_response(504, "UPSTREAM_TIMEOUT", CLASSIFIER_TIMEOUT_MESSAGE)

    payload = {
        "intent": result.intent,
        "confidence": result.confidence,
        "is_confident": result.is_confident,
        "alternatives": [
            {"intent": intent, "confidence": confidence} for intent, confidence in result.alternatives
        ],
        "classifier": {
            "kind": result.classifier_kind,
            "version": result.classifier_version,
        },
    }
    return ContractJSONResponse(payload, headers={"Cache-Control": "no-store"})
