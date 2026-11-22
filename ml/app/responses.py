"""JSON responses with the media type of docs/api-contract.md 1.2."""

from __future__ import annotations

from fastapi.responses import JSONResponse

JSON_MEDIA_TYPE = "application/json; charset=utf-8"


class ContractJSONResponse(JSONResponse):
    media_type = JSON_MEDIA_TYPE
