"""Translate one catalogue search into explicit criteria (contract 4.8)."""

from fastapi import APIRouter

from app.responses import ContractJSONResponse
from app.schemas.catalog_search import CatalogCriteria, CatalogSearchRequest
from app.schemas.error import ErrorBody
from app.services.catalog_search import parse_catalog_search

router = APIRouter()


@router.post(
    "/parse-room-query",
    operation_id="parse_room_query",
    summary="Parse catalogue filters",
    response_class=ContractJSONResponse,
    responses={
        200: {"model": CatalogCriteria, "description": "Kriteria atau kebutuhan klarifikasi."},
        400: {"model": ErrorBody, "description": "JSON rusak atau kosong."},
        422: {"model": ErrorBody, "description": "Masukan tidak sah."},
    },
)
def parse_query(body: CatalogSearchRequest) -> ContractJSONResponse:
    return ContractJSONResponse(parse_catalog_search(body.query).model_dump(), headers={"Cache-Control": "no-store"})
