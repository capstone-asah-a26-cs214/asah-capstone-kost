"""Training, group-CV tuning, threshold verification, learning curve, and locked test evaluation.

Implements Requirements 2, 3, 4, and 7 of spec 10 (question-classification):
- Compares Configuration A (word TF-IDF 1-2 + LogisticRegression), Configuration B
  (char_wb TF-IDF 2-5 + LogisticRegression), and baseline DummyClassifier(most_frequent)
  on identical preprocessing and train/test split.
- Tunes C and class_weight strictly via StratifiedGroupKFold on train.csv.
- Selects the winning configuration solely from train.csv CV macro-F1 (never test.csv).
- Verifies/tunes the confidence threshold (starting at 0.45, no margin rule) strictly
  from train.csv out-of-fold CV probabilities (QC1).
- Computes a 25%/50%/75%/100% train-group learning curve on the same CV folds (QC3).
- Locks choices, refits on 100% train.csv, evaluates all three configurations on test.csv,
  and persists ONLY the selected model artifact in ml/artifacts/ (R7.6).
"""

from __future__ import annotations

import importlib.metadata
import json
import platform
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.dummy import DummyClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline

from app.services.text_normalization import (
    INTENTS,
    PREPROCESSING_SPEC,
    UNKNOWN_INTENT,
    normalize_question_text,
)
from pipelines.chatbot_dataset.schema import QuestionRow
from pipelines.question_classification.gate import DEFAULT_DATA_DIR, VerifiedSplit, load_and_verify_split

ML_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ARTIFACTS_DIR = ML_ROOT / "artifacts"

MODEL_FILENAME = "question-classifier.joblib"
META_FILENAME = "question-classifier-meta.json"
EVAL_FILENAME = "classification-eval.json"

DEFAULT_SEED = 42
DEFAULT_CV_SPLITS = 5
INITIAL_THRESHOLD = 0.45
THRESHOLD_CANDIDATES: tuple[float, ...] = (0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60)
MIN_THRESHOLD_COVERAGE = 0.70
LEARNING_CURVE_FRACTIONS: tuple[float, ...] = (0.25, 0.50, 0.75, 1.00)
C_GRID: tuple[float, ...] = (0.5, 1.0, 2.0, 5.0, 10.0)
CLASS_WEIGHT_GRID: tuple[str | None, ...] = (None, "balanced")
PYPI_CHECKED_DATE = "2026-12-01"

CONFIG_DUMMY = "dummy_most_frequent"
CONFIG_WORD = "word_tfidf_logreg"
CONFIG_CHAR = "char_wb_tfidf_logreg"
TRAINABLE_CONFIGS: tuple[str, ...] = (CONFIG_WORD, CONFIG_CHAR)

TRACKED_PACKAGES: tuple[str, ...] = (
    "scikit-learn",
    "numpy",
    "scipy",
    "joblib",
    "cloudpickle",
    "narwhals",
    "threadpoolctl",
)


@dataclass(frozen=True)
class CandidateResult:
    """CV summary for one model configuration and hyperparameter setting."""

    config_name: str
    params: dict[str, Any]
    cv_macro_f1_mean: float
    cv_macro_f1_std: float
    cv_fold_scores: tuple[float, ...]

    def to_dict(self) -> dict[str, Any]:
        return {
            "config_name": self.config_name,
            "params": self.params,
            "cv_macro_f1_mean": round(self.cv_macro_f1_mean, 6),
            "cv_macro_f1_std": round(self.cv_macro_f1_std, 6),
            "cv_fold_scores": [round(score, 6) for score in self.cv_fold_scores],
        }


@dataclass(frozen=True)
class TrainSelectionOutcome:
    """Everything decided purely from train.csv before test.csv is touched."""

    n_splits: int
    cv_candidates: tuple[CandidateResult, ...]
    baseline_cv: CandidateResult
    best_by_config: dict[str, CandidateResult]
    selected_candidate: CandidateResult
    class_weight_comparison: dict[str, Any]
    threshold_calibration: dict[str, Any]
    selected_threshold: float
    learning_curve: dict[str, Any]
    fitted_models: dict[str, Any]


def _round6(value: float) -> float:
    return round(float(value), 6)


def _collect_package_versions() -> dict[str, str]:
    versions: dict[str, str] = {"python": platform.python_version()}
    for name in TRACKED_PACKAGES:
        try:
            versions[name] = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            versions[name] = "not-installed"
    return versions


def _build_estimator(config_name: str, params: dict[str, Any], seed: int) -> Any:
    if config_name == CONFIG_DUMMY:
        return DummyClassifier(strategy="most_frequent")
    if config_name == CONFIG_WORD:
        vectorizer = TfidfVectorizer(
            analyzer="word",
            ngram_range=(1, 2),
            sublinear_tf=True,
            min_df=1,
            lowercase=False,
        )
    elif config_name == CONFIG_CHAR:
        vectorizer = TfidfVectorizer(
            analyzer="char_wb",
            ngram_range=(2, 5),
            sublinear_tf=True,
            min_df=1,
            lowercase=False,
        )
    else:
        raise ValueError(f"Konfigurasi model tidak dikenal: {config_name}")

    classifier = LogisticRegression(
        C=float(params["C"]),
        class_weight=params["class_weight"],
        solver="lbfgs",
        max_iter=1000,
        random_state=seed,
    )
    return Pipeline([("tfidf", vectorizer), ("clf", classifier)])


def _config_params(config_name: str, c_value: float, class_weight: str | None) -> dict[str, Any]:
    if config_name == CONFIG_WORD:
        return {
            "analyzer": "word",
            "ngram_range": [1, 2],
            "sublinear_tf": True,
            "min_df": 1,
            "C": c_value,
            "class_weight": class_weight,
            "solver": "lbfgs",
            "max_iter": 1000,
        }
    return {
        "analyzer": "char_wb",
        "ngram_range": [2, 5],
        "sublinear_tf": True,
        "min_df": 1,
        "C": c_value,
        "class_weight": class_weight,
        "solver": "lbfgs",
        "max_iter": 1000,
    }


def _evaluate_candidate_cv(
    config_name: str,
    params: dict[str, Any],
    x_train: list[str],
    y_train: np.ndarray,
    folds: list[tuple[np.ndarray, np.ndarray]],
    seed: int,
) -> CandidateResult:
    fold_scores: list[float] = []
    for train_idx, val_idx in folds:
        x_tr = [x_train[i] for i in train_idx]
        y_tr = y_train[train_idx]
        x_va = [x_train[i] for i in val_idx]
        y_va = y_train[val_idx]

        estimator = _build_estimator(config_name, params, seed)
        estimator.fit(x_tr, y_tr)
        preds = estimator.predict(x_va)
        score = float(f1_score(y_va, preds, labels=list(INTENTS), average="macro", zero_division=0))
        fold_scores.append(score)

    return CandidateResult(
        config_name=config_name,
        params=params,
        cv_macro_f1_mean=float(np.mean(fold_scores)),
        cv_macro_f1_std=float(np.std(fold_scores, ddof=0)),
        cv_fold_scores=tuple(fold_scores),
    )


def _candidate_rank_key(candidate: CandidateResult) -> tuple[float, float, int, float, int]:
    # Higher mean macro-F1 wins; deterministic tie-breakers: lower std,
    # simpler class_weight (None before "balanced"), smaller C, char_wb before word.
    cw_rank = 0 if candidate.params.get("class_weight") is None else 1
    c_val = float(candidate.params.get("C", 0.0))
    cfg_rank = 0 if candidate.config_name == CONFIG_CHAR else 1
    return (
        -round(candidate.cv_macro_f1_mean, 12),
        round(candidate.cv_macro_f1_std, 12),
        cw_rank,
        c_val,
        cfg_rank,
    )


def _predict_with_nnz(pipeline: Pipeline, texts: list[str]) -> tuple[list[str], list[float], list[int]]:
    """Predict top label, top probability, and non-zero feature counts on normalized texts."""
    vectorizer = pipeline.named_steps["tfidf"]
    classifier = pipeline.named_steps["clf"]
    matrix = vectorizer.transform(texts)
    probas = classifier.predict_proba(matrix)
    classes = list(classifier.classes_)
    intent_order = {label: idx for idx, label in enumerate(INTENTS)}

    top_labels: list[str] = []
    top_scores: list[float] = []
    nnz_counts: list[int] = []

    for row_idx in range(len(texts)):
        nnz = int(matrix[row_idx].nnz)
        nnz_counts.append(nnz)
        if nnz == 0:
            top_labels.append(UNKNOWN_INTENT)
            top_scores.append(0.0)
            continue
        ranked = sorted(
            zip(classes, probas[row_idx], strict=True),
            key=lambda item: (-float(item[1]), intent_order.get(str(item[0]), 999)),
        )
        top_labels.append(str(ranked[0][0]))
        top_scores.append(float(ranked[0][1]))

    return top_labels, top_scores, nnz_counts


def _calibrate_threshold_oof(
    selected: CandidateResult,
    x_train: list[str],
    y_train: np.ndarray,
    folds: list[tuple[np.ndarray, np.ndarray]],
    seed: int,
) -> tuple[float, dict[str, Any]]:
    """Verify/tune threshold strictly on train.csv out-of-fold predictions (QC1)."""
    oof_preds: list[str] = [""] * len(x_train)
    oof_scores: list[float] = [0.0] * len(x_train)
    oof_nnz: list[int] = [0] * len(x_train)

    for train_idx, val_idx in folds:
        x_tr = [x_train[i] for i in train_idx]
        y_tr = y_train[train_idx]
        x_va = [x_train[i] for i in val_idx]

        estimator = _build_estimator(selected.config_name, selected.params, seed)
        estimator.fit(x_tr, y_tr)
        preds, scores, nnz = _predict_with_nnz(estimator, x_va)
        for pos, orig_idx in enumerate(val_idx):
            oof_preds[int(orig_idx)] = preds[pos]
            oof_scores[int(orig_idx)] = scores[pos]
            oof_nnz[int(orig_idx)] = nnz[pos]

    total = len(x_train)
    oof_raw_acc = float(accuracy_score(y_train, oof_preds))
    oof_raw_f1 = float(f1_score(y_train, oof_preds, labels=list(INTENTS), average="macro", zero_division=0))

    grid_rows: list[dict[str, Any]] = []
    by_threshold: dict[float, dict[str, Any]] = {}
    for thr in THRESHOLD_CANDIDATES:
        confident_indices = [i for i in range(total) if oof_nnz[i] > 0 and oof_scores[i] >= thr]
        confident_count = len(confident_indices)
        low_count = total - confident_count
        coverage = confident_count / total if total else 0.0
        if confident_count > 0:
            correct_conf = sum(1 for i in confident_indices if oof_preds[i] == str(y_train[i]))
            conf_acc: float | None = correct_conf / confident_count
            effective_acc = correct_conf / total
            undefined_reason: str | None = None
        else:
            conf_acc = None
            effective_acc = 0.0
            undefined_reason = "Tidak ada prediksi OOF yang mencapai ambang ini."

        entry = {
            "threshold": thr,
            "confident_count": confident_count,
            "low_confidence_count": low_count,
            "coverage": _round6(coverage),
            "confident_accuracy": _round6(conf_acc) if conf_acc is not None else None,
            "confident_accuracy_undefined_reason": undefined_reason,
            "effective_accuracy_with_threshold": _round6(effective_acc),
        }
        grid_rows.append(entry)
        by_threshold[thr] = entry

    # QC1 rule: keep INITIAL_THRESHOLD (0.45) if coverage >= 0.70 and
    # confident_accuracy >= oof_raw_acc; otherwise pick best threshold in grid
    # with coverage >= 0.70 (maximizing confident_accuracy, closest to 0.45).
    init_row = by_threshold[INITIAL_THRESHOLD]
    if (
        init_row["coverage"] >= MIN_THRESHOLD_COVERAGE
        and init_row["confident_accuracy"] is not None
        and init_row["confident_accuracy"] >= oof_raw_acc
    ):
        chosen_threshold = INITIAL_THRESHOLD
        decision_reason = (
            f"Ambang awal {INITIAL_THRESHOLD:.2f} dipertahankan karena pada validasi silang OOF train.csv "
            f"mencapai cakupan {init_row['coverage']:.4f} (>= {MIN_THRESHOLD_COVERAGE:.2f}) dengan akurasi subset "
            f"yakin {init_row['confident_accuracy']:.4f} (>= akurasi OOF mentah {oof_raw_acc:.4f})."
        )
    else:
        eligible = [
            row
            for row in grid_rows
            if row["coverage"] >= MIN_THRESHOLD_COVERAGE and row["confident_accuracy"] is not None
        ]
        if eligible:
            best_row = min(
                eligible,
                key=lambda row: (
                    -float(row["confident_accuracy"]),
                    abs(float(row["threshold"]) - INITIAL_THRESHOLD),
                    -float(row["threshold"]),
                ),
            )
            chosen_threshold = float(best_row["threshold"])
            decision_reason = (
                f"Ambang disetel dari {INITIAL_THRESHOLD:.2f} ke {chosen_threshold:.2f} berdasarkan OOF CV train.csv "
                f"untuk menjaga cakupan >= {MIN_THRESHOLD_COVERAGE:.2f} (cakupan {best_row['coverage']:.4f}, "
                f"akurasi subset yakin {best_row['confident_accuracy']:.4f})."
            )
        else:
            fallback_row = min(
                grid_rows,
                key=lambda row: (-float(row["coverage"]), abs(float(row["threshold"]) - INITIAL_THRESHOLD)),
            )
            chosen_threshold = float(fallback_row["threshold"])
            decision_reason = (
                f"Tidak ada kandidat ambang mencapai cakupan >= {MIN_THRESHOLD_COVERAGE:.2f} pada OOF CV train.csv; "
                f"dipilih {chosen_threshold:.2f} dengan cakupan tertinggi ({fallback_row['coverage']:.4f})."
            )

    calibration = {
        "method": "StratifiedGroupKFold OOF on train.csv only (no margin rule; QC1)",
        "initial_threshold": INITIAL_THRESHOLD,
        "selected_threshold": chosen_threshold,
        "min_coverage_guard": MIN_THRESHOLD_COVERAGE,
        "oof_raw_accuracy": _round6(oof_raw_acc),
        "oof_raw_macro_f1": _round6(oof_raw_f1),
        "decision_reason": decision_reason,
        "candidates": grid_rows,
    }
    return chosen_threshold, calibration


def _compute_learning_curve(
    selected: CandidateResult,
    x_train: list[str],
    y_train: np.ndarray,
    groups_train: np.ndarray,
    folds: list[tuple[np.ndarray, np.ndarray]],
    seed: int,
) -> dict[str, Any]:
    """Evaluate selected model across 25%, 50%, 75%, and 100% of train groups per CV fold (QC3)."""
    points: list[dict[str, Any]] = []
    for fraction in LEARNING_CURVE_FRACTIONS:
        fold_scores: list[float] = []
        fold_group_counts: list[int] = []
        fold_row_counts: list[int] = []

        for fold_idx, (train_idx, val_idx) in enumerate(folds):
            if fraction >= 1.0:
                chosen_train_idx = train_idx
                selected_group_count = len({str(groups_train[i]) for i in train_idx})
            else:
                groups_by_intent: dict[str, list[str]] = {intent: [] for intent in INTENTS}
                seen_in_fold: set[str] = set()
                for idx in train_idx:
                    grp = str(groups_train[idx])
                    if grp not in seen_in_fold:
                        seen_in_fold.add(grp)
                        groups_by_intent[str(y_train[idx])].append(grp)

                rng = random.Random(seed + fold_idx * 1009 + int(round(fraction * 100)))
                chosen_groups: set[str] = set()
                for intent in INTENTS:
                    intent_groups = sorted(groups_by_intent[intent])
                    if not intent_groups:
                        raise ValueError(
                            f"Fold CV {fold_idx} tidak memiliki grup latih untuk kategori {intent}."
                        )
                    rng.shuffle(intent_groups)
                    take = max(1, int(round(len(intent_groups) * fraction)))
                    take = min(take, len(intent_groups))
                    chosen_groups.update(intent_groups[:take])

                chosen_train_idx = np.array(
                    [int(idx) for idx in train_idx if str(groups_train[idx]) in chosen_groups],
                    dtype=int,
                )
                selected_group_count = len(chosen_groups)

            x_tr = [x_train[i] for i in chosen_train_idx]
            y_tr = y_train[chosen_train_idx]
            x_va = [x_train[i] for i in val_idx]
            y_va = y_train[val_idx]

            estimator = _build_estimator(selected.config_name, selected.params, seed)
            estimator.fit(x_tr, y_tr)
            preds = estimator.predict(x_va)
            score = float(f1_score(y_va, preds, labels=list(INTENTS), average="macro", zero_division=0))
            fold_scores.append(score)
            fold_group_counts.append(selected_group_count)
            fold_row_counts.append(len(chosen_train_idx))

        points.append(
            {
                "fraction": fraction,
                "percent": int(round(fraction * 100)),
                "train_groups_mean": _round6(float(np.mean(fold_group_counts))),
                "train_rows_mean": _round6(float(np.mean(fold_row_counts))),
                "cv_macro_f1_mean": _round6(float(np.mean(fold_scores))),
                "cv_macro_f1_std": _round6(float(np.std(fold_scores, ddof=0))),
                "cv_fold_scores": [_round6(score) for score in fold_scores],
            }
        )

    score_25 = float(points[0]["cv_macro_f1_mean"])
    score_75 = float(points[2]["cv_macro_f1_mean"])
    score_100 = float(points[3]["cv_macro_f1_mean"])
    delta_25_to_100 = score_100 - score_25
    delta_75_to_100 = score_100 - score_75

    if delta_75_to_100 >= 0.015:
        trend = "still_rising"
        interpretation = (
            f"Kurva belajar masih naik: rata-rata macro-F1 CV meningkat sebesar {delta_25_to_100:+.4f} "
            f"dari 25% ke 100% grup latih dan masih naik {delta_75_to_100:+.4f} dari 75% ke 100% grup latih, "
            "sehingga penambahan data latih beragam berpotensi masih membantu."
        )
    else:
        trend = "plateauing"
        interpretation = (
            f"Kurva belajar cenderung mulai mendatar di ujung atas: dari 25% ke 100% grup latih "
            f"macro-F1 CV berubah {delta_25_to_100:+.4f}, sedangkan dari 75% ke 100% berubah {delta_75_to_100:+.4f} "
            "(< 0,015). Penambahan variasi simulasi serupa kemungkinan memberi kenaikan kecil, "
            "sementara pertanyaan nyata dari calon penghuni tetap dibutuhkan untuk menguji generalisasi."
        )

    return {
        "method": "StratifiedGroupKFold on train.csv with stratified group sub-sampling per fold (QC3)",
        "seed": seed,
        "points": points,
        "delta_25_to_100": _round6(delta_25_to_100),
        "delta_75_to_100": _round6(delta_75_to_100),
        "trend": trend,
        "interpretation": interpretation,
    }


def _select_and_calibrate_on_train(train_rows: tuple[QuestionRow, ...], seed: int) -> TrainSelectionOutcome:
    """Run all CV tuning, model selection, threshold calibration, and learning curve ONLY on train.csv."""
    x_train = [normalize_question_text(row.text) for row in train_rows]
    y_train = np.array([row.intent for row in train_rows])
    groups_train = np.array([row.paraphrase_group for row in train_rows])

    groups_per_intent = {
        intent: len({row.paraphrase_group for row in train_rows if row.intent == intent})
        for intent in INTENTS
    }
    min_groups = min(groups_per_intent.values())
    if min_groups < 2:
        raise ValueError(
            f"Validasi silang per grup membutuhkan minimal 2 grup latih per kategori; minimum aktual {min_groups}."
        )
    n_splits = min(DEFAULT_CV_SPLITS, min_groups)

    splitter = StratifiedGroupKFold(n_splits=n_splits, shuffle=True, random_state=seed)
    folds = [(tr_idx, va_idx) for tr_idx, va_idx in splitter.split(x_train, y_train, groups_train)]

    baseline_cv = _evaluate_candidate_cv(
        CONFIG_DUMMY,
        {"strategy": "most_frequent"},
        x_train,
        y_train,
        folds,
        seed,
    )

    all_candidates: list[CandidateResult] = [baseline_cv]
    best_by_config: dict[str, CandidateResult] = {}
    cw_comparison: dict[str, Any] = {}

    for config_name in TRAINABLE_CONFIGS:
        config_candidates: list[CandidateResult] = []
        for c_value in C_GRID:
            for class_weight in CLASS_WEIGHT_GRID:
                params = _config_params(config_name, c_value, class_weight)
                cand = _evaluate_candidate_cv(config_name, params, x_train, y_train, folds, seed)
                config_candidates.append(cand)
                all_candidates.append(cand)

        best_cand = min(config_candidates, key=_candidate_rank_key)
        best_by_config[config_name] = best_cand

        best_none = min(
            [c for c in config_candidates if c.params["class_weight"] is None],
            key=_candidate_rank_key,
        )
        best_balanced = min(
            [c for c in config_candidates if c.params["class_weight"] == "balanced"],
            key=_candidate_rank_key,
        )
        diff = best_balanced.cv_macro_f1_mean - best_none.cv_macro_f1_mean
        cw_comparison[config_name] = {
            "best_none": {
                "C": best_none.params["C"],
                "cv_macro_f1_mean": _round6(best_none.cv_macro_f1_mean),
                "cv_macro_f1_std": _round6(best_none.cv_macro_f1_std),
            },
            "best_balanced": {
                "C": best_balanced.params["C"],
                "cv_macro_f1_mean": _round6(best_balanced.cv_macro_f1_mean),
                "cv_macro_f1_std": _round6(best_balanced.cv_macro_f1_std),
            },
            "balanced_minus_none": _round6(diff),
            "balanced_helped": diff > 1e-12,
        }

    selected_candidate = min(
        [best_by_config[cfg] for cfg in TRAINABLE_CONFIGS],
        key=_candidate_rank_key,
    )

    selected_threshold, threshold_calibration = _calibrate_threshold_oof(
        selected_candidate, x_train, y_train, folds, seed
    )
    learning_curve = _compute_learning_curve(
        selected_candidate, x_train, y_train, groups_train, folds, seed
    )

    # Lock choices and refit baseline, best A, and best B on 100% of train.csv.
    fitted_models: dict[str, Any] = {
        CONFIG_DUMMY: _build_estimator(CONFIG_DUMMY, baseline_cv.params, seed).fit(x_train, y_train),
    }
    for config_name in TRAINABLE_CONFIGS:
        cand = best_by_config[config_name]
        fitted_models[config_name] = _build_estimator(config_name, cand.params, seed).fit(x_train, y_train)

    return TrainSelectionOutcome(
        n_splits=n_splits,
        cv_candidates=tuple(all_candidates),
        baseline_cv=baseline_cv,
        best_by_config=best_by_config,
        selected_candidate=selected_candidate,
        class_weight_comparison=cw_comparison,
        threshold_calibration=threshold_calibration,
        selected_threshold=selected_threshold,
        learning_curve=learning_curve,
        fitted_models=fitted_models,
    )


def _evaluate_predictions_on_test(y_true: list[str], y_pred: list[str]) -> dict[str, Any]:
    """Compute exact test metrics and record any mathematically undefined per-class metric (R3.3)."""
    labels = list(INTENTS)
    matrix = confusion_matrix(y_true, y_pred, labels=labels)
    total = len(y_true)
    accuracy = float(accuracy_score(y_true, y_pred)) if total else 0.0

    per_class: dict[str, dict[str, Any]] = {}
    precisions_for_macro: list[float] = []
    recalls_for_macro: list[float] = []
    f1s_for_macro: list[float] = []

    for idx, label in enumerate(labels):
        tp = int(matrix[idx, idx])
        pred_pos = int(matrix[:, idx].sum())
        true_pos = int(matrix[idx, :].sum())

        undefined_reasons: list[str] = []
        if pred_pos == 0:
            precision: float | None = None
            precision_num = 0.0
            undefined_reasons.append(f"precision tidak terdefinisi (0 prediksi untuk kelas {label})")
        else:
            precision_num = tp / pred_pos
            precision = _round6(precision_num)

        if true_pos == 0:
            recall: float | None = None
            recall_num = 0.0
            undefined_reasons.append(f"recall tidak terdefinisi (0 contoh uji untuk kelas {label})")
        else:
            recall_num = tp / true_pos
            recall = _round6(recall_num)

        if precision is None or recall is None:
            f1_val: float | None = None
            f1_num = 0.0
            undefined_reasons.append(f"F1 tidak terdefinisi karena pembagi 0 pada kelas {label}")
        elif (precision_num + recall_num) == 0.0:
            f1_num = 0.0
            f1_val = 0.0
        else:
            f1_num = (2.0 * precision_num * recall_num) / (precision_num + recall_num)
            f1_val = _round6(f1_num)

        precisions_for_macro.append(precision_num)
        recalls_for_macro.append(recall_num)
        f1s_for_macro.append(f1_num)

        per_class[label] = {
            "support": true_pos,
            "predicted_count": pred_pos,
            "true_positives": tp,
            "precision": precision,
            "recall": recall,
            "f1": f1_val,
            "undefined_reason": "; ".join(undefined_reasons) if undefined_reasons else None,
        }

    return {
        "accuracy": _round6(accuracy),
        "macro_precision": _round6(float(np.mean(precisions_for_macro))),
        "macro_recall": _round6(float(np.mean(recalls_for_macro))),
        "macro_f1": _round6(float(np.mean(f1s_for_macro))),
        "per_class": per_class,
        "confusion_matrix": {
            "labels": labels,
            "matrix": [[int(cell) for cell in row] for row in matrix.tolist()],
        },
    }


def _evaluate_threshold_on_test(
    pipeline: Pipeline,
    x_test: list[str],
    y_test: list[str],
    threshold: float,
) -> dict[str, Any]:
    preds, scores, nnz = _predict_with_nnz(pipeline, x_test)
    total = len(y_test)
    confident_indices = [i for i in range(total) if nnz[i] > 0 and scores[i] >= threshold]
    zero_feature_count = sum(1 for count in nnz if count == 0)
    confident_count = len(confident_indices)
    low_count = total - confident_count
    coverage = confident_count / total if total else 0.0

    if confident_count > 0:
        correct_conf = sum(1 for i in confident_indices if preds[i] == y_test[i])
        conf_acc: float | None = _round6(correct_conf / confident_count)
        effective_acc = _round6(correct_conf / total)
        undefined_reason: str | None = None
    else:
        conf_acc = None
        effective_acc = 0.0
        undefined_reason = "Tidak ada contoh uji yang mencapai ambang keyakinan."

    return {
        "threshold": threshold,
        "total_test_rows": total,
        "confident_count": confident_count,
        "low_confidence_count": low_count,
        "zero_feature_count": zero_feature_count,
        "coverage": _round6(coverage),
        "confident_accuracy": conf_acc,
        "confident_accuracy_undefined_reason": undefined_reason,
        "effective_accuracy_with_threshold": effective_acc,
    }


def _summarize_dataset_and_balance(
    verified: VerifiedSplit,
    cw_comparison: dict[str, Any],
    selected_config: str,
) -> tuple[dict[str, Any], dict[str, Any]]:
    by_intent: dict[str, dict[str, int]] = {}
    for intent in INTENTS:
        tr_rows = [row for row in verified.train_rows if row.intent == intent]
        te_rows = [row for row in verified.test_rows if row.intent == intent]
        by_intent[intent] = {
            "train_rows": len(tr_rows),
            "train_groups": len({row.paraphrase_group for row in tr_rows}),
            "test_rows": len(te_rows),
            "test_groups": len({row.paraphrase_group for row in te_rows}),
            "total_rows": len(tr_rows) + len(te_rows),
            "total_groups": len({row.paraphrase_group for row in (*tr_rows, *te_rows)}),
        }

    total_counts = [by_intent[intent]["total_rows"] for intent in INTENTS]
    train_counts = [by_intent[intent]["train_rows"] for intent in INTENTS]
    overall_ratio = max(total_counts) / min(total_counts)
    train_ratio = max(train_counts) / min(train_counts)

    selected_cw = cw_comparison[selected_config]
    if selected_cw["balanced_helped"]:
        cw_conclusion = (
            f"Pada konfigurasi terpilih ({selected_config}), class_weight='balanced' meningkatkan "
            f"rata-rata macro-F1 CV sebesar {selected_cw['balanced_minus_none']:+.4f} "
            f"({selected_cw['best_none']['cv_macro_f1_mean']:.4f} -> {selected_cw['best_balanced']['cv_macro_f1_mean']:.4f})."
        )
    elif abs(float(selected_cw["balanced_minus_none"])) <= 1e-12:
        cw_conclusion = (
            f"Pada konfigurasi terpilih ({selected_config}), class_weight='balanced' menghasilkan "
            f"rata-rata macro-F1 CV yang sama dengan class_weight=None ({selected_cw['best_none']['cv_macro_f1_mean']:.4f}); "
            "class_weight=None dipilih sebagai opsi lebih sederhana."
        )
    else:
        cw_conclusion = (
            f"Pada konfigurasi terpilih ({selected_config}), class_weight='balanced' tidak meningkatkan "
            f"rata-rata macro-F1 CV ({selected_cw['best_balanced']['cv_macro_f1_mean']:.4f} vs "
            f"class_weight=None {selected_cw['best_none']['cv_macro_f1_mean']:.4f}, selisih "
            f"{selected_cw['balanced_minus_none']:+.4f}); ketimpangan ringan rasio {overall_ratio:.2f}:1 "
            "tidak terbantu oleh pembobotan seimbang pada CV."
        )

    dataset_info = {
        "dataset_kind": verified.summary.get("dataset_kind", "simulated_only"),
        "split_status": verified.summary.get("split_status"),
        "ready_for_spec_10": verified.summary.get("ready_for_spec_10"),
        "split_seed": verified.summary.get("seed"),
        "by_source_type": verified.summary.get("by_source_type", {}),
        "totals": {
            "rows": len(verified.train_rows) + len(verified.test_rows),
            "groups": len({row.paraphrase_group for row in (*verified.train_rows, *verified.test_rows)}),
            "train_rows": len(verified.train_rows),
            "train_groups": len({row.paraphrase_group for row in verified.train_rows}),
            "test_rows": len(verified.test_rows),
            "test_groups": len({row.paraphrase_group for row in verified.test_rows}),
        },
        "by_intent": by_intent,
    }

    balance_info = {
        "overall_max_to_min_ratio": round(overall_ratio, 4),
        "overall_max_rows": max(total_counts),
        "overall_min_rows": min(total_counts),
        "train_max_to_min_ratio": round(train_ratio, 4),
        "train_max_rows": max(train_counts),
        "train_min_rows": min(train_counts),
        "class_weight_cv_comparison": cw_comparison,
        "conclusion": cw_conclusion,
    }
    return dataset_info, balance_info


def _write_json_lf(path: Path, payload: dict[str, Any]) -> None:
    text = json.dumps(payload, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    path.write_bytes(text.encode("utf-8"))


def run_pipeline(
    *,
    data_dir: Path = DEFAULT_DATA_DIR,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    seed: int = DEFAULT_SEED,
) -> dict[str, Any]:
    """Execute the complete verified spec 10 pipeline and write selected artifacts."""
    # Step 1: Strict finality & anti-leakage gate (never touches artifacts on failure).
    verified = load_and_verify_split(data_dir)

    # Step 2: CV tuning, model selection, threshold verification, and learning curve ONLY on train.csv.
    outcome = _select_and_calibrate_on_train(verified.train_rows, seed=seed)

    selected = outcome.selected_candidate
    model_version = f"qc-v1-{selected.config_name}-seed{seed}"
    package_versions = _collect_package_versions()

    # Step 3: After model choice & threshold are locked, evaluate all 3 configs on test.csv.
    x_test = [normalize_question_text(row.text) for row in verified.test_rows]
    y_test = [row.intent for row in verified.test_rows]

    test_evaluation: dict[str, Any] = {}
    for config_name in (CONFIG_DUMMY, CONFIG_WORD, CONFIG_CHAR):
        estimator = outcome.fitted_models[config_name]
        y_pred = [str(label) for label in estimator.predict(x_test)]
        metrics = _evaluate_predictions_on_test(y_test, y_pred)
        cv_ref = outcome.baseline_cv if config_name == CONFIG_DUMMY else outcome.best_by_config[config_name]
        test_evaluation[config_name] = {
            "params": cv_ref.params,
            "cv_macro_f1_mean": _round6(cv_ref.cv_macro_f1_mean),
            "cv_macro_f1_std": _round6(cv_ref.cv_macro_f1_std),
            **metrics,
        }

    selected_model = outcome.fitted_models[selected.config_name]
    selected_threshold_summary = _evaluate_threshold_on_test(
        selected_model, x_test, y_test, outcome.selected_threshold
    )

    dataset_info, balance_info = _summarize_dataset_and_balance(
        verified, outcome.class_weight_comparison, selected.config_name
    )

    other_config = CONFIG_WORD if selected.config_name == CONFIG_CHAR else CONFIG_CHAR
    other_best = outcome.best_by_config[other_config]
    selection_reason = (
        f"Dipilih {selected.config_name} (C={selected.params['C']}, "
        f"class_weight={selected.params['class_weight']}) karena memperoleh rata-rata macro-F1 "
        f"StratifiedGroupKFold ({outcome.n_splits} fold) tertinggi di train.csv sebesar "
        f"{selected.cv_macro_f1_mean:.4f} (std {selected.cv_macro_f1_std:.4f}), dibanding "
        f"{other_config} terbaik {other_best.cv_macro_f1_mean:.4f} (std {other_best.cv_macro_f1_std:.4f}) "
        f"dan baseline {CONFIG_DUMMY} {outcome.baseline_cv.cv_macro_f1_mean:.4f}. "
        "Keputusan diambil sebelum test.csv dibuka."
    )

    eval_report: dict[str, Any] = {
        "schema_version": 1,
        "seed": seed,
        "classifier": {
            "kind": "trained",
            "version": model_version,
        },
        "pypi_checked_date": PYPI_CHECKED_DATE,
        "package_versions": package_versions,
        "dataset": dataset_info,
        "class_balance": balance_info,
        "preprocessing": PREPROCESSING_SPEC,
        "cv_setup": {
            "splitter": "StratifiedGroupKFold",
            "n_splits": outcome.n_splits,
            "group_column": "paraphrase_group",
            "shuffle": True,
            "seed": seed,
            "selection_metric": "macro_f1",
        },
        "cv_candidates": [cand.to_dict() for cand in outcome.cv_candidates],
        "selection": {
            "selected_config": selected.config_name,
            "selected_params": selected.params,
            "selected_cv_macro_f1_mean": _round6(selected.cv_macro_f1_mean),
            "selected_cv_macro_f1_std": _round6(selected.cv_macro_f1_std),
            "selection_basis": "StratifiedGroupKFold macro-F1 on train.csv only (never test.csv)",
            "reason": selection_reason,
            "best_by_config": {
                CONFIG_DUMMY: outcome.baseline_cv.to_dict(),
                CONFIG_WORD: outcome.best_by_config[CONFIG_WORD].to_dict(),
                CONFIG_CHAR: outcome.best_by_config[CONFIG_CHAR].to_dict(),
            },
        },
        "threshold_calibration": outcome.threshold_calibration,
        "learning_curve": outcome.learning_curve,
        "test_evaluation": {
            "by_config": test_evaluation,
            "selected_config": selected.config_name,
            "selected_model_threshold_summary": selected_threshold_summary,
        },
        "limitations": [
            (
                f"Ukuran data uji sangat kecil ({dataset_info['totals']['test_rows']} baris / "
                f"{dataset_info['totals']['test_groups']} grup parafrasa, hanya 6-8 contoh dan 2-3 grup "
                "per kategori), sehingga satu grup uji yang salah klasifikasi dapat menggeser macro-F1 secara terasa."
            ),
            (
                f"Seluruh dataset berstatus {dataset_info['dataset_kind']} (buatan tim berbantuan AI yang "
                "ditinjau pemilik repo, bukan rekaman chat calon penghuni asli), sehingga variasi bahasa "
                "pengguna nyata di lapangan bisa berbeda."
            ),
            "Evaluasi hanya memakai metrik klasifikasi; tidak ada metrik clustering yang dipakai.",
        ],
    }

    metadata_payload: dict[str, Any] = {
        "schema_version": 1,
        "classifier_kind": "trained",
        "model_version": model_version,
        "model_file": MODEL_FILENAME,
        "selected_config": selected.config_name,
        "selected_params": selected.params,
        "threshold": outcome.selected_threshold,
        "intents": list(INTENTS),
        "preprocessing": PREPROCESSING_SPEC,
        "seed": seed,
        "pypi_checked_date": PYPI_CHECKED_DATE,
        "package_versions": package_versions,
        "dataset": {
            "dataset_kind": dataset_info["dataset_kind"],
            "split_status": dataset_info["split_status"],
            "train_rows": dataset_info["totals"]["train_rows"],
            "train_groups": dataset_info["totals"]["train_groups"],
            "test_rows": dataset_info["totals"]["test_rows"],
            "test_groups": dataset_info["totals"]["test_groups"],
        },
    }

    # Step 4: Persist ONLY the selected model artifact and its metadata + evaluation report (R7.6).
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    for stray_model in artifacts_dir.glob("*.joblib"):
        if stray_model.name != MODEL_FILENAME:
            stray_model.unlink()

    joblib.dump(selected_model, artifacts_dir / MODEL_FILENAME)
    _write_json_lf(artifacts_dir / META_FILENAME, metadata_payload)
    _write_json_lf(artifacts_dir / EVAL_FILENAME, eval_report)
    return eval_report
