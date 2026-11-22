"""Routes that exist only in tests (task 52).

POST /classify and POST /chat do not exist yet, so validation is tested
through a request model installed here. The failing route puts the user's
text into its exception on purpose, the way careless code might, to prove
that the text still never reaches a response or a log.
"""

from __future__ import annotations

from collections.abc import Iterator

from fastapi import APIRouter, FastAPI
from fastapi.responses import StreamingResponse
from pydantic import Field

from app.schemas import ContractModel


class HistoryItem(ContractModel):
    role: str = Field(min_length=1, max_length=20)
    content: str = Field(max_length=500)


class EchoRequest(ContractModel):
    message: str = Field(min_length=1, max_length=500)
    count: int | None = None
    history: list[HistoryItem] = Field(default_factory=list, max_length=3)


router = APIRouter(prefix="/test")


@router.post("/echo")
def echo(body: EchoRequest) -> dict[str, bool]:
    return {"ok": True}


@router.post("/explode")
def explode(body: EchoRequest) -> dict[str, bool]:
    raise RuntimeError(f"failed while handling {body.message}")


@router.post("/explode-later")
def explode_later(body: EchoRequest) -> StreamingResponse:
    def chunks() -> Iterator[bytes]:
        yield b"{"
        raise RuntimeError(f"failed after the start for {body.message}")

    return StreamingResponse(chunks(), media_type="application/json")


def with_echo_routes(app: FastAPI) -> FastAPI:
    app.include_router(router)
    return app
