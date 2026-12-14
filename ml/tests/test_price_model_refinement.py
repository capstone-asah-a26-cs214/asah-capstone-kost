"""The Q7A summary consumes local aggregates only and cannot promote a model."""

import json
import shutil
from pathlib import Path
from unittest.mock import patch

import pytest

from pipelines.price_prediction.refinement import REPORT, generate
from pipelines.price_prediction.training import (
    DEFAULT_ARTIFACTS_DIR, EVAL_FILENAME, META_FILENAME, MODEL_FILENAME,
)


@pytest.fixture
def artifacts(tmp_path: Path) -> Path:
    directory = tmp_path / "artifacts"
    directory.mkdir()
    for name in (EVAL_FILENAME, META_FILENAME, MODEL_FILENAME):
        shutil.copyfile(DEFAULT_ARTIFACTS_DIR / name, directory / name)
    return directory


def test_owner_report_reproduces_archived_metrics_without_loading_model(artifacts, tmp_path):
    output = tmp_path / "report.md"
    before = {p.name: p.read_bytes() for p in artifacts.iterdir()}
    with patch("joblib.load", side_effect=AssertionError), patch("socket.socket.connect", side_effect=AssertionError):
        generate(artifacts, output)
        first = output.read_bytes()
        generate(artifacts, output)
    assert first == output.read_bytes()
    assert before == {p.name: p.read_bytes() for p in artifacts.iterdir()}
    text = output.read_text(encoding="utf-8")
    assert text == REPORT.read_text(encoding="utf-8")
    assert "validasi silang latih | 7470 | 0,7348" in text
    assert "uji historis | 1839 | 0,7728" in text
    assert "Rungkut, bagian dari uji | 156 | 0,7779 | Rp152.535 | Rp221.172 | 14,86%" in text
    assert "Rp64.329 lebih tinggi" in text and "Rp384.903 lebih rendah" in text
    assert "belum tercapai" in text and "pernah dilihat" in text and "menunggu keputusan Q7B" in text
    assert "kos_surabaya_clean.csv" not in text


def assert_rejected(artifacts: Path, tmp_path: Path) -> None:
    previous = tmp_path / "previous.md"
    previous.write_bytes(b"unchanged")
    with pytest.raises(ValueError, match="Laporan tidak ditulis"):
        generate(artifacts, previous)
    assert previous.read_bytes() == b"unchanged"


@pytest.mark.parametrize("file,content", [
    (META_FILENAME, b""),
    (EVAL_FILENAME, b"{"),
    (EVAL_FILENAME, b"[]"),
    (MODEL_FILENAME, b"different"),
])
def test_unusable_artifacts_preserve_prior_report(artifacts, tmp_path, file, content):
    (artifacts / file).write_bytes(content)
    assert_rejected(artifacts, tmp_path)


def test_missing_artifacts_preserve_prior_report(tmp_path):
    assert_rejected(tmp_path, tmp_path)


@pytest.mark.parametrize("file,keys,value", [
    (META_FILENAME, ("artifact_version",), "5.0.0"),
    (META_FILENAME, ("dataset", "sha256"), "a" * 64),
    (META_FILENAME, ("selected_model", "test_r2"), 1.0),
    (EVAL_FILENAME, ("dataset", "leakage_check", "test_used_for_selection"), True),
    (EVAL_FILENAME, ("dataset", "leakage_check", "overlapping_groups"), 1),
    (EVAL_FILENAME, ("models", "hist_gradient_boosting_log", "cv", "r2", "folds", 1), 0.0),
    (EVAL_FILENAME, ("models", "hist_gradient_boosting_raw", "cv", "r2", "mean"), 1.0),
    (EVAL_FILENAME, ("error_by_price_band", 2, "n"), 0),
    (EVAL_FILENAME, ("error_by_price_band", 0, "mae"), 82_000),
    (EVAL_FILENAME, ("error_by_price_band", 1, "rmse"), 400_000),
    (EVAL_FILENAME, ("error_by_price_band", 3, "mape_pct"), 12.0),
    (EVAL_FILENAME, ("error_by_subdistrict", "subdistricts", 2, "mae"), float("nan")),
    (EVAL_FILENAME, ("error_by_subdistrict", "subdistricts", 2, "n"), 19),
    (EVAL_FILENAME, ("error_by_subdistrict", "subdistricts", 2, "subdistrict"), "unrelated"),
])
def test_inconsistent_aggregates_are_rejected(artifacts, tmp_path, file, keys, value):
    path = artifacts / file
    document = json.loads(path.read_text(encoding="utf-8"))
    field = document
    for key in keys[:-1]:
        field = field[key]
    field[keys[-1]] = value
    if keys[-1] == "n" and keys[0] == "error_by_subdistrict":
        # Keep the overall count valid to isolate the minimum support guard.
        document["error_by_subdistrict"]["excluded_below_min_support_rows"] += 156 - value
    path.write_text(json.dumps(document), encoding="utf-8")
    assert_rejected(artifacts, tmp_path)
