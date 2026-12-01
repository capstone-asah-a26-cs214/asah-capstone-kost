"""Tests for spec 10 dataset gate, preprocessing, training pipeline, determinism, and anti-leakage."""

from __future__ import annotations

import csv
import json
import subprocess
import sys
from pathlib import Path

import joblib
import numpy as np
import pytest

from app.services.text_normalization import INTENTS, normalize_question_text
from pipelines.chatbot_dataset.schema import CSV_COLUMNS, INTENT_ANSWERABLE
from pipelines.question_classification.__main__ import build_parser
from pipelines.question_classification.gate import DEFAULT_DATA_DIR, DatasetGateError, load_and_verify_split
from pipelines.question_classification.training import (
    CONFIG_CHAR,
    CONFIG_DUMMY,
    CONFIG_WORD,
    EVAL_FILENAME,
    META_FILENAME,
    MODEL_FILENAME,
    run_pipeline,
)
from tests.support.server import ML_ROOT, clean_env


def _write_csv(path: Path, rows: list[list[str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(list(CSV_COLUMNS))
        writer.writerows(rows)


def _make_synthetic_split(
    base_dir: Path,
    *,
    train_groups_per_intent: int = 3,
    test_groups_per_intent: int = 1,
    rows_per_group: int = 2,
    split_status: str = "final_reviewed",
    ready_for_spec_10: bool = True,
    fully_reviewed: bool = True,
    pending_rows: int = 0,
    review_status: str = "reviewed",
    reviewed_by: str = "Uji",
) -> Path:
    """Create a minimal synthetic final-reviewed split in tmp_path (R1.4)."""
    base_dir.mkdir(parents=True, exist_ok=True)
    vocab_by_intent = {
        "price": ("harga", "tarif", "biaya", "sewa", "bulanan"),
        "facilities": ("fasilitas", "kasur", "lemari", "wifi", "kipas"),
        "availability": ("kosong", "tersedia", "penuh", "sisa", "kamar"),
        "location_and_contact": ("alamat", "lokasi", "peta", "whatsapp", "kontak"),
        "ambiguous_or_general": ("info", "halo", "tanya", "detail", "umum"),
        "house_rules": ("aturan", "tamu", "parkir", "listrik", "malam"),
        "out_of_scope": ("booking", "transfer", "dp", "pesan", "cuaca"),
    }

    train_rows: list[list[str]] = []
    test_rows: list[list[str]] = []
    counter = 1

    for intent in INTENTS:
        words = vocab_by_intent[intent]
        answerable = INTENT_ANSWERABLE[intent]
        for group_idx in range(train_groups_per_intent + test_groups_per_intent):
            is_test = group_idx >= train_groups_per_intent
            group_id = f"PG_{intent.upper()}_{group_idx + 1:02d}"
            target = test_rows if is_test else train_rows
            for row_idx in range(rows_per_group):
                row_id = f"Q{counter:03d}"
                counter += 1
                w1 = words[row_idx % len(words)]
                w2 = words[(group_idx + row_idx + 1) % len(words)]
                text = f"Kak {w1} {w2} variasi {group_idx + 1} nomor {row_idx + 1}?"
                target.append(
                    [
                        row_id,
                        text,
                        intent,
                        group_id,
                        answerable,
                        "team_authored",
                        review_status,
                        reviewed_by,
                    ]
                )

    _write_csv(base_dir / "train.csv", train_rows)
    _write_csv(base_dir / "test.csv", test_rows)

    summary = {
        "split_status": split_status,
        "ready_for_spec_10": ready_for_spec_10,
        "dataset_kind": "simulated_only",
        "seed": 42,
        "test_ratio": 0.2,
        "totals": {
            "rows": len(train_rows) + len(test_rows),
            "groups": (train_groups_per_intent + test_groups_per_intent) * len(INTENTS),
            "train_rows": len(train_rows),
            "test_rows": len(test_rows),
            "train_groups": train_groups_per_intent * len(INTENTS),
            "test_groups": test_groups_per_intent * len(INTENTS),
        },
        "by_source_type": {
            "team_authored": len(train_rows) + len(test_rows),
            "interview_informed": 0,
            "real_anonymized": 0,
        },
        "review": {
            "reviewed_rows": len(train_rows) + len(test_rows) - pending_rows,
            "pending_rows": pending_rows,
            "fully_reviewed": fully_reviewed,
            "reviewers": {reviewed_by: len(train_rows) + len(test_rows)} if reviewed_by else {},
        },
        "leakage": {
            "overlapping_groups": 0,
            "overlapping_normalized_texts": 0,
        },
    }
    (base_dir / "split-summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    return base_dir


def test_normalize_question_text_is_deterministic_and_handles_punctuation() -> None:
    assert normalize_question_text("  Kamar Non-AC?!   Harganya berapa? ") == "kamar non ac harganya berapa"
    assert normalize_question_text("???   ---") == ""
    assert normalize_question_text("kafe\u0301") == normalize_question_text("kaf\u00e9")


def test_gate_accepts_official_repo_split() -> None:
    verified = load_and_verify_split(DEFAULT_DATA_DIR)
    assert len(verified.train_rows) == 200
    assert len(verified.test_rows) == 48
    assert verified.summary["split_status"] == "final_reviewed"
    assert verified.summary["ready_for_spec_10"] is True


def test_gate_rejects_preliminary_unreviewed_split_and_never_writes_artifacts(tmp_path: Path) -> None:
    split_dir = _make_synthetic_split(
        tmp_path / "prelim",
        split_status="preliminary_unreviewed",
        ready_for_spec_10=False,
        fully_reviewed=False,
        pending_rows=5,
        review_status="pending",
        reviewed_by="",
    )
    artifacts_dir = tmp_path / "artifacts"
    artifacts_dir.mkdir()
    sentinel = artifacts_dir / "sentinel.txt"
    sentinel.write_text("jangan-timpa", encoding="utf-8")

    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipelines.question_classification",
            "--data-dir",
            str(split_dir),
            "--artifacts-dir",
            str(artifacts_dir),
        ],
        cwd=ML_ROOT,
        env=clean_env(),
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert result.returncode != 0
    assert "preliminary_unreviewed" in result.stderr
    assert "ready_for_spec_10" in result.stderr
    assert sorted(p.name for p in artifacts_dir.iterdir()) == ["sentinel.txt"]
    assert sentinel.read_text(encoding="utf-8") == "jangan-timpa"


def test_cli_has_no_force_or_bypass_flag() -> None:
    parser = build_parser()
    option_names = [opt for action in parser._actions for opt in action.option_strings]
    for forbidden in ("--force", "--skip-gate", "--allow-unreviewed", "--ignore-gate"):
        assert forbidden not in option_names


def test_gate_rejects_missing_or_corrupt_summary(tmp_path: Path) -> None:
    split_dir = _make_synthetic_split(tmp_path / "missing")
    (split_dir / "split-summary.json").unlink()
    with pytest.raises(DatasetGateError, match="split-summary.json tidak ditemukan"):
        load_and_verify_split(split_dir)

    (split_dir / "split-summary.json").write_text("{broken json", encoding="utf-8", newline="\n")
    with pytest.raises(DatasetGateError, match="rusak atau bukan JSON"):
        load_and_verify_split(split_dir)


def test_gate_independently_catches_group_and_text_leakage(tmp_path: Path) -> None:
    split_dir = _make_synthetic_split(tmp_path / "leak_group")
    test_text = (split_dir / "test.csv").read_text(encoding="utf-8")
    leaked = test_text.replace("PG_PRICE_04", "PG_PRICE_01", 1)
    (split_dir / "test.csv").write_text(leaked, encoding="utf-8", newline="\n")
    with pytest.raises(DatasetGateError, match="kebocoran paraphrase_group"):
        load_and_verify_split(split_dir)

    split_dir2 = _make_synthetic_split(tmp_path / "leak_text")
    train_lines = (split_dir2 / "train.csv").read_text(encoding="utf-8").splitlines()
    test_lines = (split_dir2 / "test.csv").read_text(encoding="utf-8").splitlines()
    first_train_fields = next(csv.reader([train_lines[1]]))
    first_test_fields = next(csv.reader([test_lines[1]]))
    first_test_fields[1] = first_train_fields[1].upper()
    with (split_dir2 / "test.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(list(CSV_COLUMNS))
        writer.writerow(first_test_fields)
        for line in test_lines[2:]:
            writer.writerow(next(csv.reader([line])))
    with pytest.raises(DatasetGateError, match="teks ternormalisasi"):
        load_and_verify_split(split_dir2)


def test_gate_rejects_unknown_intent_and_missing_reviewer(tmp_path: Path) -> None:
    split_dir = _make_synthetic_split(tmp_path / "bad_label")
    content = (split_dir / "train.csv").read_text(encoding="utf-8")
    (split_dir / "train.csv").write_text(content.replace(",price,", ",unknown,", 1), encoding="utf-8", newline="\n")
    with pytest.raises(DatasetGateError, match="unknown"):
        load_and_verify_split(split_dir)

    split_dir2 = _make_synthetic_split(tmp_path / "no_reviewer", reviewed_by="")
    with pytest.raises(DatasetGateError, match="tanpa reviewed_by"):
        load_and_verify_split(split_dir2)


def test_pipeline_is_deterministic_across_two_runs_and_saves_only_selected_model(tmp_path: Path) -> None:
    split_dir = _make_synthetic_split(tmp_path / "split", train_groups_per_intent=3, test_groups_per_intent=1)
    art_1 = tmp_path / "artifacts_1"
    art_2 = tmp_path / "artifacts_2"

    report_1 = run_pipeline(data_dir=split_dir, artifacts_dir=art_1, seed=42)
    report_2 = run_pipeline(data_dir=split_dir, artifacts_dir=art_2, seed=42)

    assert report_1 == report_2
    assert (art_1 / EVAL_FILENAME).read_bytes() == (art_2 / EVAL_FILENAME).read_bytes()
    assert (art_1 / META_FILENAME).read_bytes() == (art_2 / META_FILENAME).read_bytes()
    assert b"\r" not in (art_1 / EVAL_FILENAME).read_bytes()

    # Only ONE .joblib artifact (the selected model) is stored (R7.6).
    joblib_files = list(art_1.glob("*.joblib"))
    assert [path.name for path in joblib_files] == [MODEL_FILENAME]

    # All three configurations are evaluated on test.csv (R7.1, R7.3).
    by_config = report_1["test_evaluation"]["by_config"]
    assert set(by_config.keys()) == {CONFIG_DUMMY, CONFIG_WORD, CONFIG_CHAR}
    assert report_1["selection"]["selected_config"] in {CONFIG_WORD, CONFIG_CHAR}
    assert len(report_1["cv_candidates"]) == 1 + 10 + 10

    # Confusion matrix is 7x7 with explicit INTENTS order; no clustering metrics (R3.1, R3.2).
    cm = by_config[report_1["selection"]["selected_config"]]["confusion_matrix"]
    assert cm["labels"] == list(INTENTS)
    assert len(cm["matrix"]) == 7
    assert all(len(row) == 7 for row in cm["matrix"])
    eval_text = (art_1 / EVAL_FILENAME).read_text(encoding="utf-8").lower()
    for clustering_metric in ("silhouette", "davies-bouldin", "davies_bouldin", "calinski"):
        assert clustering_metric not in eval_text

    # Learning curve has 25%, 50%, 75%, 100%, and 100% equals selected CV macro-F1 (R7.7, QC3).
    lc_points = report_1["learning_curve"]["points"]
    assert [pt["percent"] for pt in lc_points] == [25, 50, 75, 100]
    assert lc_points[-1]["cv_macro_f1_mean"] == report_1["selection"]["selected_cv_macro_f1_mean"]
    assert report_1["learning_curve"]["trend"] in {"still_rising", "plateauing"}


def test_test_csv_never_leaks_into_cv_selection_threshold_learning_curve_or_weights(tmp_path: Path) -> None:
    """Mutating test.csv must leave CV, selected config, threshold, learning curve, and model weights identical."""
    split_a = _make_synthetic_split(tmp_path / "split_a", train_groups_per_intent=3, test_groups_per_intent=1)
    split_b = _make_synthetic_split(tmp_path / "split_b", train_groups_per_intent=3, test_groups_per_intent=1)

    # Completely alter test.csv wording in split_b (still valid reviewed rows, zero leakage).
    rows_b = list(csv.reader((split_b / "test.csv").read_text(encoding="utf-8").splitlines()))
    header, body = rows_b[0], rows_b[1:]
    mutated = []
    for idx, row in enumerate(body):
        copy = list(row)
        copy[1] = f"Kalimat uji alternatif sama sekali berbeda nomor {idx + 500} untuk {copy[2]}?"
        mutated.append(copy)
    with (split_b / "test.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(mutated)

    art_a = tmp_path / "art_a"
    art_b = tmp_path / "art_b"
    rep_a = run_pipeline(data_dir=split_a, artifacts_dir=art_a, seed=42)
    rep_b = run_pipeline(data_dir=split_b, artifacts_dir=art_b, seed=42)

    assert rep_a["cv_candidates"] == rep_b["cv_candidates"]
    assert rep_a["selection"] == rep_b["selection"]
    assert rep_a["threshold_calibration"] == rep_b["threshold_calibration"]
    assert rep_a["learning_curve"] == rep_b["learning_curve"]

    model_a = joblib.load(art_a / MODEL_FILENAME)
    model_b = joblib.load(art_b / MODEL_FILENAME)
    assert model_a.named_steps["tfidf"].vocabulary_ == model_b.named_steps["tfidf"].vocabulary_
    np.testing.assert_allclose(model_a.named_steps["clf"].coef_, model_b.named_steps["clf"].coef_)
    np.testing.assert_allclose(model_a.named_steps["clf"].intercept_, model_b.named_steps["clf"].intercept_)


def test_cli_runs_offline_in_temp_dir_without_google_credentials(tmp_path: Path) -> None:
    split_dir = _make_synthetic_split(tmp_path / "cli_split", train_groups_per_intent=3, test_groups_per_intent=1)
    artifacts_dir = tmp_path / "cli_artifacts"
    env = clean_env()
    assert not [name for name in env if name.startswith("GOOGLE_")]

    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipelines.question_classification",
            "--data-dir",
            str(split_dir),
            "--artifacts-dir",
            str(artifacts_dir),
            "--seed",
            "42",
        ],
        cwd=ML_ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert "Selesai: model terpilih=" in result.stdout
    assert (artifacts_dir / MODEL_FILENAME).is_file()
    assert (artifacts_dir / META_FILENAME).is_file()
    assert (artifacts_dir / EVAL_FILENAME).is_file()


def test_training_and_inference_share_identical_text_normalization_function() -> None:
    """Guarantee training and runtime inference call the exact same stateless normalizer (R2.3 deviation)."""
    from app.services import classifier as classifier_module
    from pipelines.question_classification import training as training_module

    assert training_module.normalize_question_text is normalize_question_text
    assert classifier_module.normalize_question_text is normalize_question_text

    official_dir = ML_ROOT / "artifacts"
    pipeline = joblib.load(official_dir / MODEL_FILENAME)
    assert pipeline.named_steps["tfidf"].lowercase is False

    runtime_clf = classifier_module.ArtifactQuestionClassifier.from_dir(official_dir)
    assert isinstance(runtime_clf, classifier_module.ArtifactQuestionClassifier)

    samples = [
        "  BERAPA Harga Kamar Non-AC?!  ",
        "Fasilitas kasur + lemari di kamar ada nggak???",
        "kafe\u0301 dekat lokasi kost alamatnya dimana",
    ]
    normalized_samples = [normalize_question_text(text) for text in samples]
    train_labels, train_scores, _ = training_module._predict_with_nnz(pipeline, normalized_samples)

    for raw_text, expected_label, expected_score in zip(samples, train_labels, train_scores, strict=True):
        result = runtime_clf.classify(raw_text)
        assert result.confidence == round(expected_score, 6)
        if result.is_confident:
            assert result.intent == expected_label
        else:
            assert result.alternatives[0][0] == expected_label

