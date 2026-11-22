"""Logs of a real uvicorn process hold no user text (requirements.md 2.11, 19.3).

Every error path gets a marker text that a user might send. Afterwards the
whole stdout and stderr of the process, uvicorn's own lines included, must
not contain the marker, and the kind of each failure must be in stdout.
"""

from __future__ import annotations

import time
import uuid

import httpx

from tests.support.server import clean_env, running_server


def test_error_paths_never_log_the_users_text() -> None:
    marker = f"PENANDA-{uuid.uuid4().hex}"
    with running_server(clean_env(), target="tests.support.marker_app:app", ready_path="/health") as server:
        base = server.base_url
        with httpx.Client(base_url=base, timeout=5) as client:
            assert client.post("/test/echo", json={"message": marker}).status_code == 200
            assert client.post("/test/echo", json={"message": marker * 40}).status_code == 422
            assert client.post("/test/echo", json={"message": "hai", marker: marker}).status_code == 422
            assert client.post("/test/echo", json={"message": "hai", "count": marker}).status_code == 422
            broken = client.post("/test/echo", content=b'{"message": "' + marker.encode(), headers={"content-type": "application/json"})
            assert broken.status_code == 400
            assert client.post("/test/echo", content=marker.encode(), headers={"content-type": "text/plain"}).status_code == 400
            exploded = client.post("/test/explode", json={"message": marker})
            assert exploded.status_code == 500
            assert marker not in exploded.text
            try:
                client.post("/test/explode-later", json={"message": marker})
            except httpx.HTTPError:
                pass  # the answer had started, so it can only be cut off
            assert client.post("/belum-ada", json={"message": marker}).status_code == 404
        time.sleep(0.5)  # let the last log lines reach the files
        assert server.process.poll() is None, "one failing request must not stop the service"
        output, stdout = server.output(), server.stdout()

    assert marker not in output
    assert "Traceback" not in output
    assert "Exception in ASGI application" not in output
    assert "Request rejected (VALIDATION_ERROR)." in stdout
    assert "Request rejected (BAD_REQUEST)." in stdout
    assert "Request rejected (NOT_FOUND)." in stdout
    assert stdout.count("Request failed (unexpected).") == 2
