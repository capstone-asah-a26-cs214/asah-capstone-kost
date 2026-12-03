"""Static checks of ml/Dockerfile and ml/.dockerignore (task 54; requirements 20.1, 20.2, 20.4, 20.5).

Docker is not installed, so the image is not built here. The build itself,
and the user and port inside a running container, are proven by Cloud Build
and Cloud Run in spec 12.
"""

from __future__ import annotations

import ast
import json
import re
from pathlib import Path

from app.log import LOG_FORMAT
from tests.support.dockerfile import (
    argument,
    cmd_array,
    cmd_script,
    cmd_words,
    ignore_patterns,
    ignored,
    instructions,
    keyword,
)
from tests.support.server import ML_ROOT

BASE_IMAGE = "python:3.12.16-slim-trixie"


def lines_with(name: str) -> list[str]:
    return [line for line in instructions() if keyword(line) == name]


def test_base_image_is_python_3_12_with_an_exact_patch_tag() -> None:
    froms = lines_with("FROM")
    assert froms == [f"FROM {BASE_IMAGE}"]
    assert re.fullmatch(r"python:3\.12\.\d+-slim-[a-z]+", BASE_IMAGE)


def test_only_the_runtime_requirements_are_installed() -> None:
    all_lines = instructions()
    assert "COPY requirements.txt ./" in all_lines
    runs = lines_with("RUN")
    assert any(run.startswith("RUN pip install --no-cache-dir -r requirements.txt") for run in runs)
    assert any("pip check" in run for run in runs)
    assert not any("requirements-dev" in line for line in all_lines)
    assert ignored("requirements-dev.txt")


def test_copies_only_app_artifacts_and_requirements() -> None:
    assert lines_with("ADD") == []
    sources = []
    for line in lines_with("COPY"):
        words = argument(line).split()
        assert not any(word.startswith("--from") for word in words)
        sources.extend(words[:-1])
    assert sorted(sources) == ["app", "artifacts", "requirements.txt"]
    assert "COPY artifacts ./artifacts" in instructions()


def test_runs_as_a_user_that_is_not_root() -> None:
    all_lines = instructions()
    users = lines_with("USER")
    assert users, "no USER instruction"
    last_user = users[-1]
    value = argument(last_user)
    assert value.split(":")[0] not in {"root", "0"}
    assert value == "10001:10001"
    after = all_lines[all_lines.index(last_user) + 1 :]
    assert not any(keyword(line) == "RUN" for line in after)
    assert any(keyword(line) == "CMD" for line in after)
    assert any("useradd" in run and "--uid 10001" in run for run in lines_with("RUN"))


def test_cmd_reads_port_and_listens_on_all_interfaces_without_reload() -> None:
    assert cmd_array()[:2] == ["sh", "-c"]
    assert lines_with("ENTRYPOINT") == []
    script = cmd_script()
    assert script.startswith("exec python -m uvicorn app.main:app ")
    assert '--port "$PORT"' in script
    words = cmd_words()
    assert words[words.index("--host") + 1] == "0.0.0.0"
    assert words[words.index("--port") + 1] == "$PORT"
    assert "--reload" not in script


def test_cmd_uses_the_log_config_and_drops_access_lines() -> None:
    words = cmd_words()
    assert words[words.index("--log-config") + 1] == "app/uvicorn_log.json"
    assert "--no-access-log" in words


def test_python_output_is_unbuffered() -> None:
    env = " ".join(argument(line) for line in lines_with("ENV"))
    assert re.search(r"(^|\s)PYTHONUNBUFFERED=1(\s|$)", env)


def test_log_config_sends_uvicorn_to_stdout_in_the_app_format() -> None:
    config = json.loads((ML_ROOT / "app" / "uvicorn_log.json").read_text("utf-8"))
    assert [formatter["format"] for formatter in config["formatters"].values()] == [LOG_FORMAT]
    assert [handler["stream"] for handler in config["handlers"].values()] == ["ext://sys.stdout"]
    assert config["disable_existing_loggers"] is False
    assert config["loggers"]["uvicorn.access"]["handlers"] == []


def test_dockerignore_leaves_out_local_and_secret_files() -> None:
    for path in [
        ".venv/Scripts/python.exe",
        ".venv/pyvenv.cfg",
        "tests/test_health.py",
        "tests/support/server.py",
        "notebooks/eksplorasi.ipynb",
        ".env",
        ".env.local",
        ".env.production",
        ".env.example",
        "app/.env",
        "app/__pycache__/main.cpython-312.pyc",
        "app/routers/__pycache__/health.cpython-312.pyc",
        "app/stray.pyc",
        ".pytest_cache/v/cache/nodeids",
        "requirements-dev.txt",
        "service-account.json",
        "artifacts/kost-ml-key.json",
        "credentials.json",
        "app/application_default_credentials.json",
        "server.pem",
        "server.key",
    ]:
        assert ignored(path), path
    for name in [".venv", "tests", "notebooks", ".env", ".env.*", "**/__pycache__", ".pytest_cache"]:
        assert name in ignore_patterns(), name


def test_dockerignore_keeps_what_the_image_needs() -> None:
    for path in [
        "requirements.txt",
        "app/main.py",
        "app/uvicorn_log.json",
        "app/routers/health.py",
        "artifacts/.gitkeep",
        "artifacts/model.joblib",
    ]:
        assert not ignored(path), path
    for pattern in ignore_patterns():
        first = pattern.lstrip("!").strip("/").split("/")[0]
        assert first not in {"app", "artifacts", "requirements.txt"}, pattern


def test_dockerignore_on_the_real_ml_tree() -> None:
    files = [path.relative_to(ML_ROOT).as_posix() for path in ML_ROOT.rglob("*") if path.is_file()]
    kept = [path for path in files if not ignored(path)]
    for path in kept:
        assert not path.startswith((".venv/", "tests/", "notebooks/", ".pytest_cache/")), path
        assert "__pycache__" not in path and not path.endswith(".pyc"), path
        assert not Path(path).name.startswith(".env"), path
    assert "app/uvicorn_log.json" in kept
    assert "artifacts/.gitkeep" in kept
    assert "requirements.txt" in kept


FORBIDDEN_IMPORTS = ("httpx", "requests", "urllib.request", "urllib3", "http.client", "socket", "aiohttp", "google", "vertexai")
ALLOWED_LAZY_GEMINI_IMPORTS = {"google", "google.genai"}


def test_app_downloads_nothing_at_start() -> None:
    # 20.5: artifacts come from the image, so nothing in ml/app may fetch them
    # at startup. Spec 11 allows google.genai ONLY as a lazy import inside a
    # method of app/services/gemini.py (never at module top level). chatbot-rag
    # (3 December 2026) allows the same lazy import in app/services/embeddings.py.
    lazy_google_files = {
        (ML_ROOT / "app" / "services" / "gemini.py").resolve(),
        (ML_ROOT / "app" / "services" / "embeddings.py").resolve(),
    }
    for source in sorted((ML_ROOT / "app").rglob("*.py")):
        tree = ast.parse(source.read_text("utf-8"))
        top_level_nodes = set(tree.body)
        for node in ast.walk(tree):
            names = []
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom) and node.module:
                names = [node.module]
            for name in names:
                is_lazy_gemini = (
                    source.resolve() in lazy_google_files
                    and node not in top_level_nodes
                    and (name in ALLOWED_LAZY_GEMINI_IMPORTS or name.startswith("google.genai."))
                )
                if is_lazy_gemini:
                    continue
                assert not any(name == bad or name.startswith(bad + ".") for bad in FORBIDDEN_IMPORTS), (source, name)
