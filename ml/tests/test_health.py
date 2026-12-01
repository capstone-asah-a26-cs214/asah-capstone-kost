"""GET /health of kost-ml (requirements.md 4.4 to 4.6, docs/api-contract.md 4.2)."""

from __future__ import annotations

import ast
import inspect
import json
import re
from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.application import create_app
from app.config import Settings
from app.routers import health
from app.version import VERSION
from tests.support.fakes import FakeGemini
from tests.support.server import ML_ROOT

ISO_UTC_MS = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$")


def client_with(settings: Settings, gemini: FakeGemini) -> TestClient:
    return TestClient(create_app(settings, gemini))


def test_answers_200_with_a_flat_body(settings: Settings, fake_gemini: FakeGemini) -> None:
    response = client_with(settings, fake_gemini).get("/health")
    assert response.status_code == 200
    body = response.json()
    assert sorted(body) == ["service", "status", "time", "version"]
    assert body["status"] == "ok"
    assert body["service"] == "kost-ml"
    assert body["version"] == VERSION


def test_version_matches_kost_web() -> None:
    package = json.loads((ML_ROOT.parent / "web" / "package.json").read_text("utf-8"))
    assert VERSION == package["version"]
    assert VERSION.strip() == VERSION and VERSION


def test_reports_the_time_as_iso_8601_utc_with_milliseconds(settings: Settings, fake_gemini: FakeGemini) -> None:
    client = client_with(settings, fake_gemini)
    before = datetime.now(UTC)
    time_text = client.get("/health").json()["time"]
    after = datetime.now(UTC)
    assert ISO_UTC_MS.match(time_text), time_text
    reported = datetime.fromisoformat(time_text.replace("Z", "+00:00"))
    # The reported time is cut to milliseconds, so it may sit up to 1 ms before `before`.
    assert before.timestamp() - 0.001 <= reported.timestamp() <= after.timestamp()


def test_headers_follow_the_contract(settings: Settings, fake_gemini: FakeGemini) -> None:
    response = client_with(settings, fake_gemini).get("/health")
    assert response.headers["content-type"] == "application/json; charset=utf-8"
    assert response.headers["cache-control"] == "no-store"
    assert "set-cookie" not in response.headers


def test_does_not_call_gemini(settings: Settings, fake_gemini: FakeGemini) -> None:
    client = client_with(settings, fake_gemini)
    for _ in range(3):
        assert client.get("/health").status_code == 200
    assert fake_gemini.calls == []


def test_answers_while_gemini_fails(settings: Settings) -> None:
    failing = FakeGemini(fail=True)
    response = client_with(settings, failing).get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert failing.calls == []


def test_answers_with_the_default_gemini_that_is_not_connected(settings: Settings) -> None:
    assert TestClient(create_app(settings)).get("/health").status_code == 200


def test_healthz_is_an_unknown_path(settings: Settings, fake_gemini: FakeGemini) -> None:
    client = client_with(settings, fake_gemini)
    assert client.get("/healthz").status_code == 404
    paths = set(create_app(settings, fake_gemini).openapi()["paths"])
    assert "/health" in paths
    assert "/healthz" not in paths
    assert not any("healthz" in path.lower() for path in paths)


def test_route_takes_no_request_and_imports_nothing_that_reaches_gemini() -> None:
    assert inspect.signature(health.health).parameters == {}
    tree = ast.parse((ML_ROOT / "app" / "routers" / "health.py").read_text("utf-8"))
    imported = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            imported.add(node.module)
        elif isinstance(node, ast.Import):
            imported.update(alias.name for alias in node.names)
    assert imported == {"__future__", "datetime", "fastapi", "app.responses", "app.version"}
