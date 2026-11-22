"""Error responses of kost-ml in the shape of docs/api-contract.md 1.3.

{"error": {"code", "message", "details"?}}, with Indonesian messages. The
mapping ([turunan] T57) follows what FastAPI 0.165.0 does with a request:

- a body that is not JSON (`json_invalid`), an empty body (`missing` at the
  body itself), a body sent without a JSON media type, or a body that is not
  UTF-8 gives 400 BAD_REQUEST;
- any other validation problem, including fields the model does not know,
  gives 422 VALIDATION_ERROR with one `details` entry per field;
- an unknown path, or a known path with a method it does not serve, gives
  404 NOT_FOUND, since the contract has no code for 405;
- anything unexpected gives 500 INTERNAL_ERROR with a fixed message.

Nothing from the request, pydantic's `input`, or an exception's message ends
up in a response body or a log line.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, MutableMapping
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.log import get_logger
from app.responses import ContractJSONResponse

BAD_REQUEST_MESSAGE = "Isi permintaan bukan JSON yang sah. Kirim body JSON dengan Content-Type application/json."
VALIDATION_MESSAGE = "Ada isian yang perlu diperbaiki."
NOT_FOUND_MESSAGE = "Alamat ini tidak ada di layanan model."
INTERNAL_ERROR_MESSAGE = "Terjadi kesalahan di layanan model. Coba lagi beberapa saat lagi."

INPUT_FIELD = "input"
UNKNOWN_FIELD_MESSAGE = "Kolom ini tidak dikenal atau tidak boleh diisi di sini."
INVALID_FIELD_MESSAGE = "Nilai kolom ini tidak sah."

# Only these ctx keys are read: limits set by the model, never the request.
_LIMIT_KEYS = ("min_length", "max_length", "ge", "gt", "le", "lt")

_FIELD_MESSAGES: dict[str, str] = {
    "missing": "Kolom ini wajib diisi.",
    "extra_forbidden": UNKNOWN_FIELD_MESSAGE,
    "string_type": "Isi kolom ini dengan teks.",
    "string_too_short": "Isi paling sedikit {min_length} karakter.",
    "string_too_long": "Isi paling banyak {max_length} karakter.",
    "int_type": "Isi kolom ini dengan bilangan bulat.",
    "int_parsing": "Isi kolom ini dengan bilangan bulat.",
    "int_from_float": "Isi kolom ini dengan bilangan bulat.",
    "float_type": "Isi kolom ini dengan angka.",
    "float_parsing": "Isi kolom ini dengan angka.",
    "bool_type": "Isi kolom ini dengan true atau false.",
    "bool_parsing": "Isi kolom ini dengan true atau false.",
    "list_type": "Isi kolom ini dengan daftar.",
    "too_short": "Isi paling sedikit {min_length} butir.",
    "too_long": "Isi paling banyak {max_length} butir.",
    "literal_error": "Pilih salah satu nilai yang diizinkan.",
    "enum": "Pilih salah satu nilai yang diizinkan.",
    "greater_than": "Nilai harus lebih dari {gt}.",
    "greater_than_equal": "Nilai paling kecil {ge}.",
    "less_than": "Nilai harus kurang dari {lt}.",
    "less_than_equal": "Nilai paling besar {le}.",
    "model_attributes_type": "Kirim objek JSON dengan kolom yang diminta.",
    "model_type": "Kirim objek JSON dengan kolom yang diminta.",
    "dict_type": "Kirim objek JSON dengan kolom yang diminta.",
}

_JSON_MEDIA_TYPES = ("application/json",)


def error_response(status: int, code: str, message: str, details: list[dict[str, str]] | None = None) -> ContractJSONResponse:
    error: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        error["details"] = details
    return ContractJSONResponse({"error": error}, status_code=status, headers={"Cache-Control": "no-store"})


def _field_message(error: dict[str, Any]) -> str:
    template = _FIELD_MESSAGES.get(str(error.get("type")))
    if template is None:
        return INVALID_FIELD_MESSAGE
    ctx = error.get("ctx") or {}
    limits = {key: ctx[key] for key in _LIMIT_KEYS if key in ctx and isinstance(ctx[key], int | float)}
    try:
        return template.format(**limits)
    except (KeyError, IndexError):
        return INVALID_FIELD_MESSAGE


def _field_name(loc: tuple[Any, ...]) -> str:
    parts = list(loc[1:]) if loc and loc[0] == "body" else list(loc)
    return ".".join(str(part) for part in parts) if parts else INPUT_FIELD


def _is_json_request(request: Request) -> bool:
    media_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    return media_type in _JSON_MEDIA_TYPES or (media_type.startswith("application/") and media_type.endswith("+json"))


def _is_bad_request(request: Request, errors: list[dict[str, Any]]) -> bool:
    for error in errors:
        loc = tuple(error.get("loc") or ())
        if error.get("type") == "json_invalid":
            return True
        if loc == ("body",) and error.get("type") == "missing":
            return True
        # FastAPI reads a body without a JSON media type as raw bytes, which
        # never fits a model.
        if loc == ("body",) and not _is_json_request(request):
            return True
    return False


def validation_details(errors: list[dict[str, Any]]) -> list[dict[str, str]]:
    by_field: dict[str, str] = {}
    for error in errors:
        field = _field_name(tuple(error.get("loc") or ()))
        # The first problem of a field is the one to fix first.
        by_field.setdefault(field, _field_message(error))
    return [{"field": field, "message": message} for field, message in by_field.items()]


async def _on_validation_error(request: Request, exc: Exception) -> ContractJSONResponse:
    assert isinstance(exc, RequestValidationError)
    errors = list(exc.errors())
    if _is_bad_request(request, errors):
        get_logger().info("Request rejected (BAD_REQUEST).")
        return error_response(400, "BAD_REQUEST", BAD_REQUEST_MESSAGE)
    get_logger().info("Request rejected (VALIDATION_ERROR).")
    return error_response(422, "VALIDATION_ERROR", VALIDATION_MESSAGE, validation_details(errors))


async def _on_http_error(request: Request, exc: Exception) -> ContractJSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    if exc.status_code == 400:
        get_logger().info("Request rejected (BAD_REQUEST).")
        return error_response(400, "BAD_REQUEST", BAD_REQUEST_MESSAGE)
    if exc.status_code in (404, 405):
        get_logger().info("Request rejected (NOT_FOUND).")
        return error_response(404, "NOT_FOUND", NOT_FOUND_MESSAGE)
    get_logger().error("Request failed (unexpected).")
    return error_response(500, "INTERNAL_ERROR", INTERNAL_ERROR_MESSAGE)


Scope = MutableMapping[str, Any]
Message = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]


class ErrorBoundary:
    """Turns an unexpected exception into 500 INTERNAL_ERROR.

    Added with `add_middleware`, it sits inside Starlette's
    ServerErrorMiddleware. Because it does not raise the exception again, the
    server never prints a traceback, which could hold a user's message.
    """

    def __init__(self, app: Callable[[Scope, Receive, Send], Awaitable[None]]) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def tracking_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception:  # noqa: BLE001 - every unexpected failure ends here
            get_logger().error("Request failed (unexpected).")
            if not started:
                response = error_response(500, "INTERNAL_ERROR", INTERNAL_ERROR_MESSAGE)
                await response(scope, receive, send)


def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, _on_validation_error)
    app.add_exception_handler(StarletteHTTPException, _on_http_error)
    app.add_middleware(ErrorBoundary)
