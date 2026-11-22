"""kost-ml started as a real uvicorn process (requirements.md 2.3, 2.4, 2.5, 21.2)."""

from __future__ import annotations

import subprocess

import httpx
import pytest
import uvicorn

from tests.support.server import ML_ROOT, clean_env, free_port, running_server, uvicorn_command

MARKERS = {
    "GOOGLE_CLOUD_PROJECT": "penanda-proyek-91c2",
    "GOOGLE_CLOUD_LOCATION": "penanda-lokasi-91c2",
    "GEMINI_TIMEOUT_SECONDS": "8.25",
}


@pytest.mark.parametrize("model", [None, "", "   "], ids=["absent", "empty", "spaces"])
def test_stops_with_a_nonzero_exit_code_without_gemini_model(model: str | None) -> None:
    port = free_port()
    env = clean_env(GEMINI_MODEL=model, PORT=str(port), **MARKERS)
    result = subprocess.run(uvicorn_command(port), cwd=ML_ROOT, env=env, capture_output=True, timeout=30)
    output = (result.stdout + result.stderr).decode("utf-8", "replace")

    assert result.returncode != 0
    assert "GEMINI_MODEL" in output
    for value in [*MARKERS.values(), str(port)]:
        assert value not in output, f"the output shows the value {value!r}"


def test_starts_without_google_credentials_and_optional_variables() -> None:
    env = clean_env(GEMINI_MODEL="gemini-test")
    assert not [name for name in env if name.startswith("GOOGLE_")]
    with running_server(env, ready_path="/health") as server:
        response = httpx.get(server.base_url + "/health", timeout=5)
        assert response.status_code == 200
        assert response.json()["service"] == "kost-ml"
        assert server.process.poll() is None


def test_default_uvicorn_port_is_not_8080() -> None:
    # The Firestore emulator uses 8080 (design.md "Pengembangan lokal").
    assert uvicorn.Config(app="app.main:app").port != 8080
