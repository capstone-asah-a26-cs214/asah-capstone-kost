"""Tests for POST /classify endpoint, threshold handling, error codes, safe logs, and offline mode."""

from __future__ import annotations

import json
import time
import uuid
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.schemas.classify import ClassifyResponse
from app.services.classifier import (
    ArtifactQuestionClassifier,
    CHECKED_RUNTIME_PACKAGES,
    ClassificationResult,
    ClassifierTimeoutError,
    META_FILENAME,
    MODEL_FILENAME,
    UnavailableQuestionClassifier,
)
from app.services.text_normalization import INTENTS, UNKNOWN_INTENT
from pipelines.question_classification.training import run_pipeline
from tests.support.fakes import TEST_SETTINGS, FakeGemini
from tests.support.server import clean_env, running_server
from tests.test_question_classification import _make_synthetic_split

MARKER = "PENANDA-teks-pertanyaan-9e4a"
JSON_HEADERS = {"content-type": "application/json"}


@pytest.fixture
def trained_artifacts_dir(tmp_path: Path) -> Path:
    split_dir = _make_synthetic_split(tmp_path / "split", train_groups_per_intent=3, test_groups_per_intent=1)
    artifacts_dir = tmp_path / "artifacts"
    run_pipeline(data_dir=split_dir, artifacts_dir=artifacts_dir, seed=42)
    return artifacts_dir


def test_classify_returns_200_contract_body_and_handles_500_unicode_emoji(trained_artifacts_dir: Path) -> None:
    app = create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=trained_artifacts_dir)
    client = TestClient(app)

    response = client.post("/classify", json={"text": "  Kak harga tarif bulanan berapa?  "})
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json; charset=utf-8"
    assert response.headers["cache-control"] == "no-store"

    body = response.json()
    assert "data" not in body
    assert sorted(body.keys()) == ["alternatives", "classifier", "confidence", "intent", "is_confident"]
    parsed = ClassifyResponse.model_validate(body)
    assert parsed.classifier.kind == "trained"
    assert parsed.classifier.version.startswith("qc-v1-")
    assert parsed.intent in (*INTENTS, UNKNOWN_INTENT)
    assert parsed.confidence is not None and 0.0 <= parsed.confidence <= 1.0

    # Exactly 500 Unicode code points (emoji) must be accepted (R5.3).
    emoji_500 = "\U0001f600" * 500
    assert len(emoji_500) == 500
    resp_500 = client.post("/classify", json={"text": emoji_500})
    assert resp_500.status_code == 200
    # Emoji-only text has no known features -> unknown, confidence 0.0, is_confident False (R4.3, QC2).
    assert resp_500.json()["intent"] == "unknown"
    assert resp_500.json()["confidence"] == 0.0
    assert resp_500.json()["is_confident"] is False
    assert resp_500.json()["alternatives"] == []


def test_threshold_behavior_above_below_and_zero_features(trained_artifacts_dir: Path) -> None:
    # Lower threshold -> confident on clear in-domain question.
    meta_path = trained_artifacts_dir / META_FILENAME
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    meta["threshold"] = 0.20
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")

    low_thr_classifier = ArtifactQuestionClassifier.from_dir(trained_artifacts_dir)
    confident = low_thr_classifier.classify("Kak harga tarif biaya sewa bulanan?")
    assert confident.is_confident is True
    assert confident.intent == "price"
    assert confident.confidence is not None and confident.confidence >= 0.20
    assert len(confident.alternatives) == 3
    alt_scores = [score for _, score in confident.alternatives]
    assert alt_scores == sorted(alt_scores, reverse=True)
    assert all(intent != confident.intent for intent, _ in confident.alternatives)

    # Very high threshold -> low confidence -> intent="unknown", is_confident=False, top alternatives retained (QC2).
    meta["threshold"] = 0.999999
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")
    high_thr_classifier = ArtifactQuestionClassifier.from_dir(trained_artifacts_dir)
    low_conf = high_thr_classifier.classify("Kak harga tarif biaya sewa bulanan?")
    assert low_conf.is_confident is False
    assert low_conf.intent == "unknown"
    assert low_conf.confidence is not None and low_conf.confidence < 0.999999
    assert len(low_conf.alternatives) == 3
    assert low_conf.alternatives[0][0] == "price"

    # Unseen symbols/digits with zero known features -> unknown + 0.0 + empty alternatives.
    zero_feat = low_thr_classifier.classify("??? --- !!!")
    assert zero_feat.intent == "unknown"
    assert zero_feat.confidence == 0.0
    assert zero_feat.is_confident is False
    assert zero_feat.alternatives == ()


@pytest.mark.parametrize(
    "content, headers",
    [
        (b'{"text": "' + MARKER.encode(), JSON_HEADERS),
        (b"", JSON_HEADERS),
        (b'{"text": "halo"}', {"content-type": "text/plain"}),
        (b'{"text": "\xff"}', JSON_HEADERS),
    ],
    ids=["broken_json", "empty_body", "non_json_type", "invalid_utf8"],
)
def test_classify_returns_400_for_invalid_json_or_content_type(
    trained_artifacts_dir: Path,
    content: bytes,
    headers: dict[str, str],
) -> None:
    client = TestClient(create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=trained_artifacts_dir))
    response = client.post("/classify", content=content, headers=headers)
    assert response.status_code == 400
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["error"]["code"] == "BAD_REQUEST"
    assert MARKER not in response.text


@pytest.mark.parametrize(
    "payload, expected_field",
    [
        ({}, "text"),
        ({"text": ""}, "text"),
        ({"text": "    "}, "text"),
        ({"text": "a" * 501}, "text"),
        ({"text": "\U0001f600" * 501}, "text"),
        ({"text": 123}, "text"),
        ({"text": "harga berapa?", "extra": MARKER}, "extra"),
    ],
    ids=["missing", "empty", "spaces_only", "501_ascii", "501_emoji", "non_string", "extra_field"],
)
def test_classify_returns_422_for_validation_errors(
    trained_artifacts_dir: Path,
    payload: dict[str, object],
    expected_field: str,
) -> None:
    client = TestClient(create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=trained_artifacts_dir))
    response = client.post("/classify", json=payload)
    assert response.status_code == 422
    assert response.headers["cache-control"] == "no-store"
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert any(item["field"] == expected_field for item in error["details"])
    assert MARKER not in response.text


def test_classify_returns_503_when_artifact_missing_or_corrupt_while_health_stays_200(tmp_path: Path) -> None:
    empty_dir = tmp_path / "empty_artifacts"
    empty_dir.mkdir()
    client_empty = TestClient(create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=empty_dir))

    health = client_empty.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    resp = client_empty.post("/classify", json={"text": MARKER})
    assert resp.status_code == 503
    assert resp.headers["cache-control"] == "no-store"
    assert resp.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
    assert MARKER not in resp.text

    corrupt_dir = tmp_path / "corrupt_artifacts"
    corrupt_dir.mkdir()
    (corrupt_dir / MODEL_FILENAME).write_bytes(b"not-a-valid-joblib-file")
    (corrupt_dir / META_FILENAME).write_text("{corrupt", encoding="utf-8")
    client_corrupt = TestClient(create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=corrupt_dir))
    assert client_corrupt.get("/health").status_code == 200
    resp_corrupt = client_corrupt.post("/classify", json={"text": MARKER})
    assert resp_corrupt.status_code == 503
    assert resp_corrupt.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
    assert MARKER not in resp_corrupt.text


def test_classify_returns_504_on_inference_timeout() -> None:
    class TimeoutClassifier:
        def classify(self, text: str) -> ClassificationResult:
            raise ClassifierTimeoutError("simulated timeout")

    client = TestClient(create_app(TEST_SETTINGS, FakeGemini(), classifier=TimeoutClassifier()))
    response = client.post("/classify", json={"text": MARKER})
    assert response.status_code == 504
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["error"]["code"] == "UPSTREAM_TIMEOUT"
    assert MARKER not in response.text

    class SlowClassifier:
        def classify(self, text: str) -> ClassificationResult:
            time.sleep(0.25)
            return ClassificationResult(
                intent="price",
                confidence=0.9,
                is_confident=True,
                alternatives=(),
                classifier_kind="trained",
                classifier_version="test-slow",
            )

    client_slow = TestClient(
        create_app(TEST_SETTINGS, FakeGemini(), classifier=SlowClassifier(), classify_timeout_seconds=0.05)
    )
    resp_slow = client_slow.post("/classify", json={"text": MARKER})
    assert resp_slow.status_code == 504
    assert resp_slow.json()["error"]["code"] == "UPSTREAM_TIMEOUT"
    assert MARKER not in resp_slow.text


def test_classify_logs_never_leak_question_text_and_runs_offline(
    trained_artifacts_dir: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    gemini = FakeGemini(fail=True)
    app_ok = create_app(TEST_SETTINGS, gemini, artifacts_dir=trained_artifacts_dir)
    client_ok = TestClient(app_ok)

    assert client_ok.post("/classify", json={"text": f"Berapa harga {MARKER}?"}).status_code == 200
    assert client_ok.post("/classify", json={"text": MARKER * 40}).status_code == 422
    assert client_ok.post("/classify", content=b'{"text": "' + MARKER.encode(), headers=JSON_HEADERS).status_code == 400
    assert gemini.calls == []

    out, err = capsys.readouterr()
    assert MARKER not in out + err


def test_real_uvicorn_classify_paths_never_log_question_text() -> None:
    marker = f"PENANDA-{uuid.uuid4().hex}"
    env = clean_env(GEMINI_MODEL="gemini-test")
    assert not [name for name in env if name.startswith("GOOGLE_")]
    with running_server(env, ready_path="/health") as server:
        with httpx.Client(base_url=server.base_url, timeout=5) as client:
            assert client.get("/health").status_code == 200
            r_valid = client.post("/classify", json={"text": f"Harga kamar {marker}?"})
            assert r_valid.status_code in (200, 503)
            assert marker not in r_valid.text
            assert client.post("/classify", json={"text": marker * 20}).status_code == 422
            assert client.post(
                "/classify",
                content=b'{"text": "' + marker.encode(),
                headers=JSON_HEADERS,
            ).status_code == 400
            assert client.get("/classify").status_code == 404
        time.sleep(0.4)
        assert server.process.poll() is None
        output = server.output()

    assert marker not in output
    assert "Traceback" not in output


def test_default_app_loads_official_trained_artifact_and_classifies() -> None:
    """Verify the committed ml/artifacts/ bundle loads cleanly and serves POST /classify 200."""
    client = TestClient(create_app(TEST_SETTINGS, FakeGemini()))
    assert client.get("/health").status_code == 200

    response = client.post("/classify", json={"text": "Berapa harga sewa kamar per bulan?"})
    assert response.status_code == 200
    body = response.json()
    parsed = ClassifyResponse.model_validate(body)
    assert parsed.classifier.kind == "trained"
    assert parsed.classifier.version == "qc-v1-char_wb_tfidf_logreg-seed42"
    assert parsed.intent == "price"
    assert parsed.is_confident is True


def test_classify_loads_when_metadata_package_versions_match(trained_artifacts_dir: Path) -> None:
    app = create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=trained_artifacts_dir)
    client = TestClient(app)

    assert isinstance(app.state.classifier, ArtifactQuestionClassifier)
    assert client.get("/health").status_code == 200
    response = client.post("/classify", json={"text": "Kak harga tarif sewa bulanan berapa?"})
    assert response.status_code == 200
    ClassifyResponse.model_validate(response.json())


@pytest.mark.parametrize(
    "tampered_package",
    [*CHECKED_RUNTIME_PACKAGES, "__missing__"],
    ids=[*CHECKED_RUNTIME_PACKAGES, "missing_package_versions"],
)
def test_classify_returns_503_on_package_version_mismatch_without_loading_joblib(
    trained_artifacts_dir: Path,
    tampered_package: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    meta_path = trained_artifacts_dir / META_FILENAME
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    if tampered_package == "__missing__":
        meta.pop("package_versions", None)
    else:
        meta["package_versions"][tampered_package] = "0.0.0"
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")

    def fail_if_joblib_called(_path: Path) -> object:
        raise AssertionError("joblib.load must not be called when package_versions mismatches")

    monkeypatch.setattr("app.services.classifier.joblib.load", fail_if_joblib_called)

    app = create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=trained_artifacts_dir)
    assert isinstance(app.state.classifier, UnavailableQuestionClassifier)
    assert app.state.classifier.reason == "version_mismatch"

    client = TestClient(app)
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    response = client.post("/classify", json={"text": "Berapa harga sewa kamar per bulan?"})
    assert response.status_code == 503
    assert response.headers["cache-control"] == "no-store"
    error = response.json()["error"]
    assert error["code"] == "SERVICE_UNAVAILABLE"
    assert "version_mismatch" not in response.text
    assert "0.0.0" not in response.text
    assert tampered_package not in response.text


