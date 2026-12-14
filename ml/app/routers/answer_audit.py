"""Internal, on-demand audit of masked answer text (contract 4.7)."""

from fastapi import APIRouter

from app.responses import ContractJSONResponse
from app.schemas.answer_audit import AnswerAuditRequest, AnswerAuditResponse
from app.schemas.error import ErrorBody
from app.services.answer_audit import check_answer

router = APIRouter()


@router.post(
    "/audit-answer",
    operation_id="audit_answer",
    summary="Check explicit claims against supplied facts",
    response_class=ContractJSONResponse,
    responses={
        200: {"model": AnswerAuditResponse, "description": "Hasil per jawaban dalam urutan masukan."},
        400: {"model": ErrorBody, "description": "JSON rusak atau kosong."},
        422: {"model": ErrorBody, "description": "Masukan tidak memenuhi skema."},
    },
)
def audit_answer(body: AnswerAuditRequest) -> ContractJSONResponse:
    response = AnswerAuditResponse(results=[check_answer(item) for item in body.items])
    return ContractJSONResponse(response.model_dump(), headers={"Cache-Control": "no-store"})
