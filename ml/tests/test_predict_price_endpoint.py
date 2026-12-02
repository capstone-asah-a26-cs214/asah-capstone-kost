"""Tests for POST /predict-price in kost-ml (docs/api-contract.md 4.5, price-prediction Phase 2)."""

from __future__ import annotations

import json
import logging
import shutil
import subprocess
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.services.price_predictor import (
    DEFAULT_ARTIFACTS_DIR,
    PRICE_EVAL_FILENAME,
    PRICE_META_FILENAME,
    PRICE_MODEL_FILENAME,
    ArtifactPricePredictor,
    PricePredictionInput,
    PricePredictionResult,
    UnavailablePricePredictor,
)
from tests.support.fakes import TEST_SETTINGS, FakeGemini
from tests.support.server import ML_ROOT


def _sample_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "size_m2": 12.0,
        "gender": "putri",
        "electricity_included": "tidak",
        "latitude": -7.316284,
        "longitude": 112.783491,
        "nearest_campus": "UPN_Veteran",
        "dist_nearest_campus_km": 1.25,
        "facilities": {
            "fac_room_ac": 1,
            "fac_room_kasur": 1,
            "fac_room_lemari_storage": 1,
            "fac_room_meja": 1,
            "fac_bath_k_mandi_dalam": 1,
            "fac_bath_k_mandi_luar": 0,
            "fac_share_k_mandi_luar": 0,
            "fac_share_wifi": 1,
        },
    }
    payload.update(overrides)
    return payload


def test_predict_price_is_deterministic_and_computes_mape_bounds() -> None:
    app = create_app(TEST_SETTINGS, FakeGemini())
    client = TestClient(app)

    r1 = client.post("/predict-price", json=_sample_payload())
    r2 = client.post("/predict-price", json=_sample_payload())
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.headers.get("cache-control") == "no-store"

    b1 = r1.json()
    b2 = r2.json()
    assert b1 == b2
    assert b1["predicted_price"] > 0
    assert b1["model_version"] == "4.0.0"
    assert b1["resolved_subdistrict"] == "Rungkut"
    assert isinstance(b1["assumed_absent_features"], list)
    assert len(b1["assumed_absent_features"]) == 77 - 8
    assert "fac_room_ac" not in b1["assumed_absent_features"]
    assert "fac_bath_air_panas" in b1["assumed_absent_features"]

    # Verify exact lower/upper bound formula: pred * (1 +/- cv_mape_pct / 100)
    ratio = b1["cv_mape_pct"] / 100.0
    assert b1["lower_bound"] == max(0, round(b1["predicted_price"] * (1.0 - ratio)))
    assert b1["upper_bound"] == round(b1["predicted_price"] * (1.0 + ratio))
    assert b1["lower_bound"] < b1["predicted_price"] < b1["upper_bound"]


def test_predict_price_ac_increases_estimate_relative_to_non_ac() -> None:
    client = TestClient(create_app(TEST_SETTINGS, FakeGemini()))
    base = _sample_payload()
    no_ac_fac = dict(base["facilities"])  # type: ignore[arg-type]
    no_ac_fac["fac_room_ac"] = 0

    r_ac = client.post("/predict-price", json=base)
    r_no_ac = client.post("/predict-price", json={**base, "facilities": no_ac_fac})
    assert r_ac.status_code == 200 and r_no_ac.status_code == 200
    assert r_ac.json()["predicted_price"] > r_no_ac.json()["predicted_price"]


def test_predict_price_package_version_mismatch_returns_503_while_health_stays_200(tmp_path: Path) -> None:
    shutil.copy2(DEFAULT_ARTIFACTS_DIR / PRICE_MODEL_FILENAME, tmp_path / PRICE_MODEL_FILENAME)
    shutil.copy2(DEFAULT_ARTIFACTS_DIR / PRICE_EVAL_FILENAME, tmp_path / PRICE_EVAL_FILENAME)
    meta = json.loads((DEFAULT_ARTIFACTS_DIR / PRICE_META_FILENAME).read_text(encoding="utf-8"))
    meta["package_versions"]["pandas"] = "0.0.1-mismatch"
    (tmp_path / PRICE_META_FILENAME).write_text(json.dumps(meta), encoding="utf-8")

    predictor = ArtifactPricePredictor.from_dir(tmp_path)
    assert isinstance(predictor, UnavailablePricePredictor)
    assert predictor.reason == "version_mismatch"

    app = create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=tmp_path)
    client = TestClient(app)

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    resp = client.post("/predict-price", json=_sample_payload())
    assert resp.status_code == 503
    assert resp.json()["error"]["code"] == "SERVICE_UNAVAILABLE"


def test_predict_price_missing_or_corrupt_artifact_returns_503(tmp_path: Path) -> None:
    app_missing = create_app(TEST_SETTINGS, FakeGemini(), artifacts_dir=tmp_path)
    resp_missing = TestClient(app_missing).post("/predict-price", json=_sample_payload())
    assert resp_missing.status_code == 503
    assert resp_missing.json()["error"]["code"] == "SERVICE_UNAVAILABLE"

    shutil.copy2(DEFAULT_ARTIFACTS_DIR / PRICE_META_FILENAME, tmp_path / PRICE_META_FILENAME)
    shutil.copy2(DEFAULT_ARTIFACTS_DIR / PRICE_EVAL_FILENAME, tmp_path / PRICE_EVAL_FILENAME)
    (tmp_path / PRICE_MODEL_FILENAME).write_bytes(b"corrupt-joblib-bytes")
    predictor = ArtifactPricePredictor.from_dir(tmp_path)
    assert isinstance(predictor, UnavailablePricePredictor)
    assert predictor.reason == "corrupt_model"


@pytest.mark.parametrize(
    "bad_body",
    [
        {"size_m2": 0, "gender": "putri", "electricity_included": "tidak", "latitude": -7.3, "longitude": 112.7, "nearest_campus": "UPN_Veteran", "dist_nearest_campus_km": 1.0},
        {"size_m2": -5, "gender": "putri", "electricity_included": "tidak", "latitude": -7.3, "longitude": 112.7, "nearest_campus": "UPN_Veteran", "dist_nearest_campus_km": 1.0},
        {"size_m2": 12, "gender": "unknown_gender", "electricity_included": "tidak", "latitude": -7.3, "longitude": 112.7, "nearest_campus": "UPN_Veteran", "dist_nearest_campus_km": 1.0},
        {"size_m2": 12, "gender": "putri", "electricity_included": "ya", "latitude": -7.3, "longitude": 112.7, "nearest_campus": "UPN_Veteran", "dist_nearest_campus_km": 1.0},
        {"size_m2": 12, "gender": "putri", "electricity_included": "tidak", "latitude": -7.3, "longitude": 112.7, "nearest_campus": "KAMPUS_PALSU", "dist_nearest_campus_km": 1.0},
        {"size_m2": 12, "gender": "putri", "electricity_included": "tidak", "latitude": -7.3, "longitude": 112.7, "nearest_campus": "UPN_Veteran", "dist_nearest_campus_km": 25.0},
        {"size_m2": 12, "gender": "putri", "electricity_included": "tidak", "latitude": 120.0, "longitude": 112.7, "nearest_campus": "UPN_Veteran", "dist_nearest_campus_km": 1.0},
        # Unknown top-level field
        {**_sample_payload(), "extra_unknown": 1},
        # Forbidden top-level columns
        {**_sample_payload(), "price_monthly": 900000},
        {**_sample_payload(), "rating": 4.9},
        {**_sample_payload(), "url": "https://example.invalid"},
        # Forbidden keys inside facilities
        {**_sample_payload(), "facilities": {"price_monthly": 1}},
        {**_sample_payload(), "facilities": {"offers_yearly": 1}},
        {**_sample_payload(), "facilities": {"flag_price_any": 1}},
        {**_sample_payload(), "facilities": {"rating": 1}},
        # Unknown fac_* key not in active model binary_fac
        {**_sample_payload(), "facilities": {"fac_room_helipad": 1}},
        # Non-binary value inside facilities
        {**_sample_payload(), "facilities": {"fac_room_ac": 2}},
    ],
)
def test_predict_price_rejects_invalid_and_forbidden_inputs_with_422(bad_body: dict[str, object]) -> None:
    client = TestClient(create_app(TEST_SETTINGS, FakeGemini()))
    resp = client.post("/predict-price", json=bad_body)
    assert resp.status_code == 422
    body = resp.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert isinstance(body["error"]["details"], list)
    assert len(body["error"]["details"]) >= 1


def test_predict_price_invalid_json_gives_400() -> None:
    client = TestClient(create_app(TEST_SETTINGS, FakeGemini()))
    resp = client.post("/predict-price", content=b"{not-json", headers={"Content-Type": "application/json"})
    assert resp.status_code == 400
    assert resp.json()["error"]["code"] == "BAD_REQUEST"


def test_predict_price_timeout_gives_504() -> None:
    class SlowPredictor:
        def predict(self, features: PricePredictionInput) -> PricePredictionResult:  # noqa: ARG002
            time.sleep(0.4)
            raise AssertionError("should have timed out")

    app = create_app(
        TEST_SETTINGS,
        FakeGemini(),
        price_predictor=SlowPredictor(),
        predict_price_timeout_seconds=0.05,
    )
    resp = TestClient(app).post("/predict-price", json=_sample_payload())
    assert resp.status_code == 504
    assert resp.json()["error"]["code"] == "UPSTREAM_TIMEOUT"


def test_predict_price_logs_contain_no_feature_values(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG, logger="kost_ml")
    client = TestClient(create_app(TEST_SETTINGS, FakeGemini()))

    marker_lat = -7.31364
    marker_lon = 112.78819
    marker_dist = 1.4321
    client.post(
        "/predict-price",
        json=_sample_payload(latitude=marker_lat, longitude=marker_lon, dist_nearest_campus_km=marker_dist),
    )
    client.post(
        "/predict-price",
        json=_sample_payload(latitude=marker_lat, longitude=marker_lon, facilities={"fac_room_helipad": 1}),
    )
    app_unavail = create_app(TEST_SETTINGS, FakeGemini(), price_predictor=UnavailablePricePredictor("test"))
    TestClient(app_unavail).post(
        "/predict-price",
        json=_sample_payload(latitude=marker_lat, longitude=marker_lon),
    )

    combined = "\n".join(record.getMessage() for record in caplog.records)
    for secret in (str(marker_lat), str(marker_lon), str(marker_dist), "UPN_Veteran", "Rungkut", "fac_room_ac"):
        assert secret not in combined


def test_price_model_loads_without_pipelines_package_like_docker_image(tmp_path: Path) -> None:
    """Verify price-model.joblib unpickles cleanly when ml/pipelines is absent (Docker parity, PP21)."""
    script = (
        "import sys\n"
        "from pathlib import Path\n"
        "class _BlockPipelines:\n"
        "    def find_spec(self, fullname, path, target=None):\n"
        "        if fullname == 'pipelines' or fullname.startswith('pipelines.'):\n"
        "            raise ModuleNotFoundError(fullname)\n"
        "        return None\n"
        "sys.meta_path.insert(0, _BlockPipelines())\n"
        "from app.services.price_predictor import ArtifactPricePredictor, PricePredictionInput\n"
        "pred = ArtifactPricePredictor.from_dir(Path('artifacts'))\n"
        "res = pred.predict(PricePredictionInput(\n"
        "    size_m2=12.0, gender='putri', electricity_included='tidak',\n"
        "    latitude=-7.317492, longitude=112.781936, nearest_campus='UPN_Veteran',\n"
        "    dist_nearest_campus_km=1.25, facilities={'fac_room_ac': 1}\n"
        "))\n"
        "assert res.predicted_price > 0 and res.resolved_subdistrict == 'Rungkut'\n"
        "print('DOCKER_PARITY_OK', res.predicted_price, res.model_version)\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", script],
        cwd=ML_ROOT,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert "DOCKER_PARITY_OK" in result.stdout
