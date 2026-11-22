"""GET /health for kost-ml (docs/api-contract.md 4.2, requirements.md 4.4 to 4.6).

The body is the same as kost-web's: status, service, version, and time. The
route takes no request and imports nothing that reaches Gemini, so it answers
even when Gemini is out of reach or no credentials exist. There is no /healthz.
"""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter

from app.responses import ContractJSONResponse
from app.version import VERSION

router = APIRouter()


def utc_now_iso() -> str:
    """UTC time with milliseconds and a trailing Z, like JavaScript's toISOString."""
    return datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


@router.get("/health", response_class=ContractJSONResponse)
def health() -> ContractJSONResponse:
    return ContractJSONResponse(
        {"status": "ok", "service": "kost-ml", "version": VERSION, "time": utc_now_iso()},
        headers={"Cache-Control": "no-store"},
    )
