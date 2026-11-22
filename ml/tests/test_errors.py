"""Error shape of kost-ml (requirements.md 19.1 to 19.4, docs/api-contract.md 1.3)."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.config import Settings
from app.errors import (
    BAD_REQUEST_MESSAGE,
    INTERNAL_ERROR_MESSAGE,
    NOT_FOUND_MESSAGE,
    UNKNOWN_FIELD_MESSAGE,
    VALIDATION_MESSAGE,
)
from tests.support.echo_routes import with_echo_routes
from tests.support.fakes import FakeGemini

MARKER = "PENANDA-pesan-pengguna-5d1e"
JSON = {"content-type": "application/json"}


@pytest.fixture
def client(settings: Settings, fake_gemini: FakeGemini) -> TestClient:
    return TestClient(with_echo_routes(create_app(settings, fake_gemini)))


def error_of(response) -> dict:  # noqa: ANN001
    body = response.json()
    assert list(body) == ["error"], body
    assert "detail" not in body
    assert response.headers["content-type"] == "application/json; charset=utf-8"
    return body["error"]


def test_a_valid_request_passes(client: TestClient) -> None:
    response = client.post("/test/echo", json={"message": "hai", "count": 2, "history": [{"role": "user", "content": ""}]})
    assert response.status_code == 200
    assert response.json() == {"ok": True}


def test_unknown_fields_give_422(client: TestClient) -> None:
    response = client.post("/test/echo", json={"message": "hai", "secret": MARKER, "history": [{"role": "user", "content": "x", "extra": 1}]})
    assert response.status_code == 422
    error = error_of(response)
    assert error["code"] == "VALIDATION_ERROR"
    assert error["message"] == VALIDATION_MESSAGE
    assert sorted(error["details"], key=lambda entry: entry["field"]) == [
        {"field": "history.0.extra", "message": UNKNOWN_FIELD_MESSAGE},
        {"field": "secret", "message": UNKNOWN_FIELD_MESSAGE},
    ]
    assert MARKER not in response.text


def test_invalid_fields_give_one_entry_per_field(client: TestClient) -> None:
    response = client.post("/test/echo", json={"message": "", "count": MARKER, "history": [{"role": "user", "content": "x"}] * 4})
    assert response.status_code == 422
    details = error_of(response)["details"]
    assert sorted(details, key=lambda entry: entry["field"]) == [
        {"field": "count", "message": "Isi kolom ini dengan bilangan bulat."},
        {"field": "history", "message": "Isi paling banyak 3 butir."},
        {"field": "message", "message": "Isi paling sedikit 1 karakter."},
    ]
    assert MARKER not in response.text


def test_a_missing_field_is_named(client: TestClient) -> None:
    response = client.post("/test/echo", json={"count": 1})
    assert response.status_code == 422
    assert error_of(response)["details"] == [{"field": "message", "message": "Kolom ini wajib diisi."}]


def test_a_too_long_message_names_the_limit(client: TestClient) -> None:
    response = client.post("/test/echo", json={"message": MARKER * 40})
    assert response.status_code == 422
    assert error_of(response)["details"] == [{"field": "message", "message": "Isi paling banyak 500 karakter."}]
    assert MARKER not in response.text


@pytest.mark.parametrize("body", [b"[]", b'"hai"', b"5", b"null"], ids=["array", "string", "number", "null"])
def test_a_json_body_that_is_not_an_object_gives_422_on_input(client: TestClient, body: bytes) -> None:
    response = client.post("/test/echo", content=body, headers=JSON)
    assert response.status_code == 422
    assert error_of(response)["details"] == [{"field": "input", "message": "Kirim objek JSON dengan kolom yang diminta."}]


@pytest.mark.parametrize(
    "content, headers",
    [
        (b'{"message": "' + MARKER.encode(), JSON),
        (b"", JSON),
        (b"", {}),
        (b'{"message": "hai"}', {"content-type": "text/plain"}),
        (b'{"message": "hai"}', {}),
        (b'{"message": "\xff"}', JSON),
    ],
    ids=["broken JSON", "empty body", "no body and no type", "text/plain", "no media type", "not UTF-8"],
)
def test_a_body_that_is_not_json_gives_400(client: TestClient, content: bytes, headers: dict[str, str]) -> None:
    response = client.post("/test/echo", content=content, headers=headers)
    assert response.status_code == 400
    error = error_of(response)
    assert error == {"code": "BAD_REQUEST", "message": BAD_REQUEST_MESSAGE}
    assert MARKER not in response.text


@pytest.mark.parametrize("method, path", [("GET", "/belum-ada"), ("POST", "/classify"), ("POST", "/chat"), ("GET", "/healthz"), ("POST", "/health"), ("GET", "/test/echo")])
def test_unknown_paths_and_methods_give_404(client: TestClient, method: str, path: str) -> None:
    response = client.request(method, path)
    assert response.status_code == 404
    assert error_of(response) == {"code": "NOT_FOUND", "message": NOT_FOUND_MESSAGE}
    assert "allow" not in response.headers


def test_an_unexpected_error_gives_500_without_details(client: TestClient) -> None:
    response = client.post("/test/explode", json={"message": MARKER})
    assert response.status_code == 500
    assert response.json() == {"error": {"code": "INTERNAL_ERROR", "message": INTERNAL_ERROR_MESSAGE}}
    for text in [MARKER, "Traceback", "RuntimeError", "explode"]:
        assert text not in response.text


def test_errors_are_not_cached(client: TestClient) -> None:
    for response in [client.get("/belum-ada"), client.post("/test/echo", json={}), client.post("/test/explode", json={"message": "x"})]:
        assert response.headers["cache-control"] == "no-store"


def test_logs_hold_only_the_kind(client: TestClient, capsys: pytest.CaptureFixture[str]) -> None:
    client.post("/test/echo", json={"message": MARKER, "extra": MARKER})
    client.post("/test/echo", content=b'{"message": "' + MARKER.encode(), headers=JSON)
    client.post("/test/explode", json={"message": MARKER})
    client.get(f"/{MARKER}")
    out, err = capsys.readouterr()
    assert MARKER not in out + err
    assert "Request rejected (VALIDATION_ERROR)." in out
    assert "Request rejected (BAD_REQUEST)." in out
    assert "Request failed (unexpected)." in out
    assert "Request rejected (NOT_FOUND)." in out
