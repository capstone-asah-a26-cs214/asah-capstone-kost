"""docs/openapi.json and `python -m app.export_openapi` (requirements.md 19.5 to 19.7).

The committed file must be byte for byte what the export writes from the
app's schema. The export runs without Gemini and without credentials.
"""

from __future__ import annotations

import ast
import json
import subprocess
import sys
from pathlib import Path

from fastapi.testclient import TestClient

from app import export_openapi
from app.application import create_app
from app.export_openapi import DEFAULT_OUTPUT, build_export_app, render_openapi
from app.schemas.health import HealthBody
from tests.support.fakes import TEST_SETTINGS, FakeGemini
from tests.support.routes import all_route_paths
from tests.support.server import ML_ROOT, clean_env

REPO_ROOT = ML_ROOT.parent
OPENAPI_FILE = REPO_ROOT / "docs" / "openapi.json"
REEXPORT_HINT = "docs/openapi.json is out of date: run `python -m app.export_openapi` in the ml folder."


def committed() -> bytes:
    return OPENAPI_FILE.read_bytes()


def schema() -> dict:
    return json.loads(committed().decode("utf-8"))


def test_default_output_is_docs_openapi_json() -> None:
    assert DEFAULT_OUTPUT == OPENAPI_FILE


def test_file_matches_the_export_of_the_app_schema() -> None:
    assert committed() == render_openapi(build_export_app()), REEXPORT_HINT


def test_file_format_is_fixed() -> None:
    data = committed()
    text = data.decode("utf-8")
    assert b"\r" not in data
    assert text.endswith("}\n") and not text.endswith("\n\n")
    loaded = json.loads(text)
    # Rendering the loaded schema again gives the same bytes: indent 2, sorted
    # keys, no escaping of non-ASCII text.
    again = json.dumps(loaded, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    assert again.encode("utf-8") == data


def run_export(output: Path, hash_seed: str) -> subprocess.CompletedProcess[str]:
    env = clean_env(GEMINI_MODEL=None, PYTHONHASHSEED=hash_seed)
    return subprocess.run(
        [sys.executable, "-m", "app.export_openapi", "--output", str(output)],
        cwd=ML_ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )


def test_command_runs_without_gemini_model_or_credentials_and_is_repeatable(tmp_path: Path) -> None:
    outputs = []
    for seed in ("1", "2"):
        output = tmp_path / f"openapi-{seed}.json"
        result = run_export(output, seed)
        assert result.returncode == 0, result.stdout + result.stderr
        assert "Wrote" in result.stdout
        outputs.append(output.read_bytes())
    assert outputs[0] == outputs[1]
    assert outputs[0] == committed(), REEXPORT_HINT


def test_schema_does_not_depend_on_settings_and_never_calls_gemini() -> None:
    gemini = FakeGemini()
    assert render_openapi(create_app(TEST_SETTINGS, gemini)) == committed()
    assert gemini.calls == []


def test_export_imports_nothing_that_reads_the_environment_or_reaches_google() -> None:
    tree = ast.parse(Path(export_openapi.__file__).read_text("utf-8"))
    imported = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imported.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module:
            imported.add(node.module)
    assert "app.main" not in imported
    assert not any(name.split(".")[0] in {"google", "vertexai", "os"} for name in imported)


def test_no_price_prediction_endpoint_is_registered() -> None:
    # Both the committed file and the app itself, so a new route is caught
    # even before the file is exported again.
    words = ("price", "harga", "predict", "prediksi")
    app = build_export_app()
    # all_route_paths also walks included routers, which FastAPI 0.165.0
    # keeps as one entry in app.routes (found in task 55).
    texts = all_route_paths(app)
    for document in (schema(), app.openapi()):
        for path, operations in document["paths"].items():
            texts.append(path)
            for operation in operations.values():
                texts.extend([operation.get("operationId", ""), operation.get("summary", ""), *operation.get("tags", [])])
    for text in texts:
        assert not any(word in text.lower() for word in words), text


def test_health_body_is_documented_with_four_required_fields() -> None:
    document = schema()
    content = document["paths"]["/health"]["get"]["responses"]["200"]["content"]
    assert content == {"application/json; charset=utf-8": {"schema": {"$ref": "#/components/schemas/HealthBody"}}}
    body = document["components"]["schemas"]["HealthBody"]
    assert sorted(body["required"]) == ["service", "status", "time", "version"]
    assert sorted(body["properties"]) == ["service", "status", "time", "version"]
    assert body["additionalProperties"] is False


def test_real_health_answer_passes_health_body() -> None:
    response = TestClient(create_app(TEST_SETTINGS, FakeGemini())).get("/health")
    assert response.status_code == 200
    HealthBody.model_validate(response.json())


def test_documenting_the_body_does_not_change_the_health_answer() -> None:
    from fastapi import FastAPI

    from app.routers import health

    plain = FastAPI()
    plain.include_router(health.router)
    documented = create_app(TEST_SETTINGS, FakeGemini())
    answers = []
    for app in (plain, documented):
        response = TestClient(app).get("/health")
        time = response.json()["time"]
        answers.append((response.status_code, dict(response.headers), response.content.replace(time.encode(), b"<time>")))
    assert answers[0] == answers[1]


def test_no_fastapi_default_error_schema_is_documented() -> None:
    # Contract 1.3 is the only error shape; FastAPI's own 422 schema
    # ({"detail": [...]}) must not show up once routes with a body arrive.
    components = schema().get("components", {}).get("schemas", {})
    assert "HTTPValidationError" not in components
    assert "ValidationError" not in components


def test_gitattributes_keeps_the_file_lf_in_every_checkout() -> None:
    lines = [line.strip() for line in (REPO_ROOT / ".gitattributes").read_text("utf-8").splitlines()]
    assert "docs/openapi.json text eol=lf" in lines
