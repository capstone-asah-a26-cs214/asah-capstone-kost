"""The image's CMD, run on the PC (task 54; requirements 20.2).

Docker is not installed, so the script that `sh -c` runs in the image is
split the way sh splits it, `python` becomes this venv's interpreter, and the
word $PORT becomes the PORT given to the process, as sh would expand it. The
service must then listen on that port, without --reload, and write its log
to stdout only, with no client address or port in any line.
"""

from __future__ import annotations

import re
import socket
import sys
import time

import httpx

from tests.support.dockerfile import cmd_words
from tests.support.server import clean_env, free_port, running_server

LOG_LINE = re.compile(r"^(DEBUG|INFO|WARNING|ERROR|CRITICAL): (uvicorn|uvicorn\.error|kost_ml): \S.*$")


def image_command(env: dict[str, str]) -> list[str]:
    words = cmd_words()
    assert words[0] == "exec" and words[1] == "python", words
    words = [sys.executable, *words[2:]]
    assert words.count("$PORT") == 1
    return [env["PORT"] if word == "$PORT" else word for word in words]


def raw_request(port: int, head: bytes) -> tuple[int, int]:
    """Sends one request on a new connection; returns the client port and the status."""
    with socket.create_connection(("127.0.0.1", port), timeout=5) as connection:
        client_port = connection.getsockname()[1]
        connection.sendall(head)
        data = b""
        while chunk := connection.recv(65536):
            data += chunk
    return client_port, int(data.split(b" ", 2)[1])


def request(port: int, method: str, path: str) -> tuple[int, int]:
    head = f"{method} {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
    return raw_request(port, head.encode("ascii"))


def test_image_command_listens_on_port_and_logs_to_stdout_without_client_addresses() -> None:
    port = free_port()
    env = clean_env(GEMINI_MODEL="local-test", PORT=str(port))
    command = image_command(env)
    assert "--reload" not in command
    with running_server(env, command=command, port=port, ready_path="/health") as server:
        health = httpx.get(f"http://127.0.0.1:{port}/health", timeout=5)
        assert health.status_code == 200
        assert health.json()["service"] == "kost-ml"
        results = [
            request(port, "GET", "/health"),
            request(port, "GET", "/nope"),
            request(port, "POST", "/health"),
            raw_request(port, b"NOT A REQUEST\r\n\r\n"),
        ]
        assert [status for _, status in results] == [200, 404, 404, 400]
        time.sleep(0.5)
    stdout, stderr = server.stdout(), server.stderr()
    output = stdout + stderr

    assert stderr == ""
    assert f"INFO: uvicorn.error: Uvicorn running on http://0.0.0.0:{port}" in stdout
    lines = stdout.splitlines()
    assert lines and all(LOG_LINE.match(line) for line in lines), lines
    # Both the uvicorn lines and the app's lines are there, in one format,
    # and each app line appears once (no second handler).
    assert lines.count("INFO: kost_ml: Request rejected (NOT_FOUND).") == 2
    assert any(line.startswith("WARNING: uvicorn.error: Invalid HTTP request") for line in lines)

    # No client address or port, and no access lines.
    assert "127.0.0.1" not in output
    for client_port, _ in results:
        assert not re.search(rf"\b{client_port}\b", output), client_port
    assert "HTTP/1.1" not in output
    assert '"GET' not in output
