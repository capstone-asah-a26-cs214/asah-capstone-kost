"""Runs kost-ml as a real uvicorn process for tests that need one.

The environment given to the process has no Google variables and no gcloud
configuration, so the process starts without any Google credentials.
"""

from __future__ import annotations

import os
import socket
import subprocess
import sys
import tempfile
import time
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

import httpx

ML_ROOT = Path(__file__).resolve().parents[2]
START_TIMEOUT_SECONDS = 30.0


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def clean_env(**overrides: str | None) -> dict[str, str]:
    """os.environ without Google or Gemini variables, plus the given ones.

    An override of None removes the variable.
    """
    env = {
        name: value
        for name, value in os.environ.items()
        if not name.startswith(("GOOGLE_", "GEMINI_", "CLOUDSDK_")) and name != "PORT"
    }
    # An empty gcloud configuration folder, so no user login can be found.
    env["CLOUDSDK_CONFIG"] = tempfile.mkdtemp(prefix="kost-ml-gcloud-")
    env["PYTHONUNBUFFERED"] = "1"
    for name, value in overrides.items():
        if value is None:
            env.pop(name, None)
        else:
            env[name] = value
    return env


def uvicorn_command(port: int, target: str = "app.main:app") -> list[str]:
    return [sys.executable, "-m", "uvicorn", target, "--host", "127.0.0.1", "--port", str(port)]


@dataclass
class RunningServer:
    process: subprocess.Popen[bytes]
    base_url: str
    stdout_path: Path
    stderr_path: Path

    def output(self) -> str:
        """Everything the process wrote to stdout and stderr so far."""
        return self.stdout_path.read_text("utf-8", "replace") + self.stderr_path.read_text("utf-8", "replace")

    def stdout(self) -> str:
        return self.stdout_path.read_text("utf-8", "replace")

    def stderr(self) -> str:
        return self.stderr_path.read_text("utf-8", "replace")


@contextmanager
def running_server(
    env: dict[str, str],
    target: str = "app.main:app",
    ready_path: str = "/openapi.json",
    command: list[str] | None = None,
    port: int | None = None,
) -> Iterator[RunningServer]:
    """Starts kost-ml and waits until ready_path answers 200.

    With command, that command is run as given (it must listen on port);
    otherwise uvicorn serves target on 127.0.0.1.
    """
    if command is not None and port is None:
        raise ValueError("A command needs the port it listens on.")
    port = port if port is not None else free_port()
    folder = Path(tempfile.mkdtemp(prefix="kost-ml-run-"))
    stdout_path, stderr_path = folder / "stdout.txt", folder / "stderr.txt"
    argv = command if command is not None else uvicorn_command(port, target)
    with stdout_path.open("wb") as stdout, stderr_path.open("wb") as stderr:
        process = subprocess.Popen(argv, cwd=ML_ROOT, env=env, stdout=stdout, stderr=stderr)
    server = RunningServer(process, f"http://127.0.0.1:{port}", stdout_path, stderr_path)
    try:
        deadline = time.monotonic() + START_TIMEOUT_SECONDS
        while True:
            if process.poll() is not None:
                raise AssertionError(f"kost-ml stopped with exit code {process.returncode}:\n{server.output()}")
            try:
                if httpx.get(server.base_url + ready_path, timeout=1.0).status_code == 200:
                    break
            except httpx.TransportError:
                pass
            if time.monotonic() > deadline:
                raise AssertionError(f"kost-ml did not answer {ready_path} in time:\n{server.output()}")
            time.sleep(0.1)
        yield server
    finally:
        if process.poll() is None:
            process.terminate()
            process.wait(timeout=10)
