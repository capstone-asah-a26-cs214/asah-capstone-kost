"""Runtime question classifier loaded strictly from local ml/artifacts/ (spec 10, R4 & R5)."""

from __future__ import annotations

import importlib.metadata
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

import joblib

from app.services.text_normalization import INTENT_SET, INTENTS, UNKNOWN_INTENT, normalize_question_text

ML_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ARTIFACTS_DIR = ML_ROOT / "artifacts"
MODEL_FILENAME = "question-classifier.joblib"
META_FILENAME = "question-classifier-meta.json"
DEFAULT_CLASSIFY_TIMEOUT_SECONDS = 5.0
CHECKED_RUNTIME_PACKAGES: tuple[str, ...] = ("scikit-learn", "numpy", "scipy", "joblib")


def _installed_package_versions() -> dict[str, str]:
    installed: dict[str, str] = {}
    for name in CHECKED_RUNTIME_PACKAGES:
        try:
            installed[name] = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            installed[name] = ""
    return installed


class ClassifierUnavailableError(Exception):
    """Raised when the trained classifier artifact is missing, corrupt, or invalid."""


class ClassifierTimeoutError(Exception):
    """Raised when classification exceeds the internal inference timeout."""


@dataclass(frozen=True)
class ClassificationResult:
    """Output of classifying one question before HTTP serialization."""

    intent: str
    confidence: float | None
    is_confident: bool
    alternatives: tuple[tuple[str, float], ...]
    classifier_kind: str
    classifier_version: str


class QuestionClassifier(Protocol):
    """Interface implemented by the artifact-backed classifier and test doubles."""

    def classify(self, text: str) -> ClassificationResult: ...


class UnavailableQuestionClassifier:
    """Stand-in installed when artifacts are absent or invalid so /health stays 200 (R5.4)."""

    def __init__(self, reason: str) -> None:
        self.reason = reason

    def classify(self, text: str) -> ClassificationResult:
        raise ClassifierUnavailableError(self.reason)


class ArtifactQuestionClassifier:
    """Loads one selected sklearn pipeline + JSON metadata from ml/artifacts/ (no network)."""

    def __init__(
        self,
        *,
        pipeline: Any,
        version: str,
        threshold: float,
        classifier_kind: str = "trained",
    ) -> None:
        self._vectorizer = pipeline.named_steps["tfidf"]
        self._clf = pipeline.named_steps["clf"]
        self._classes = tuple(str(label) for label in self._clf.classes_)
        self._intent_order = {label: idx for idx, label in enumerate(INTENTS)}
        self.version = version
        self.threshold = threshold
        self.classifier_kind = classifier_kind

    @classmethod
    def from_dir(cls, artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR) -> QuestionClassifier:
        """Load local artifact safely; return UnavailableQuestionClassifier on any missing/corrupt file."""
        model_path = artifacts_dir / MODEL_FILENAME
        meta_path = artifacts_dir / META_FILENAME

        if not model_path.is_file() or not meta_path.is_file():
            return UnavailableQuestionClassifier("missing_artifact")

        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError):
            return UnavailableQuestionClassifier("invalid_metadata")

        if not isinstance(meta, dict):
            return UnavailableQuestionClassifier("invalid_metadata")

        version = meta.get("model_version")
        threshold = meta.get("threshold")
        intents = meta.get("intents")
        kind = meta.get("classifier_kind", "trained")

        if not isinstance(version, str) or not version.strip():
            return UnavailableQuestionClassifier("invalid_metadata")
        if not isinstance(threshold, (int, float)) or not (0.0 < float(threshold) <= 1.0):
            return UnavailableQuestionClassifier("invalid_metadata")
        if intents != list(INTENTS):
            return UnavailableQuestionClassifier("invalid_metadata")
        if kind not in {"trained", "generative"}:
            return UnavailableQuestionClassifier("invalid_metadata")

        # Verify runtime ML package versions before unpickling joblib artifact.
        recorded_versions = meta.get("package_versions")
        if not isinstance(recorded_versions, dict):
            return UnavailableQuestionClassifier("version_mismatch")
        installed_versions = _installed_package_versions()
        for package_name in CHECKED_RUNTIME_PACKAGES:
            recorded = recorded_versions.get(package_name)
            if not isinstance(recorded, str) or recorded != installed_versions[package_name]:
                return UnavailableQuestionClassifier("version_mismatch")

        try:
            pipeline = joblib.load(model_path)
        except Exception:  # noqa: BLE001 - corrupt joblib must degrade cleanly to 503
            return UnavailableQuestionClassifier("corrupt_model")

        named_steps = getattr(pipeline, "named_steps", None)
        if not isinstance(named_steps, dict) or "tfidf" not in named_steps or "clf" not in named_steps:
            return UnavailableQuestionClassifier("invalid_model")

        vectorizer = named_steps["tfidf"]
        clf = named_steps["clf"]
        if not hasattr(vectorizer, "transform") or not hasattr(clf, "predict_proba") or not hasattr(clf, "classes_"):
            return UnavailableQuestionClassifier("invalid_model")

        classes = {str(label) for label in clf.classes_}
        if classes != INTENT_SET:
            return UnavailableQuestionClassifier("invalid_model_classes")

        return cls(
            pipeline=pipeline,
            version=version.strip(),
            threshold=float(threshold),
            classifier_kind=str(kind),
        )

    def classify(self, text: str) -> ClassificationResult:
        """Normalize text identically to training, score classes, and apply threshold (R4, QC2)."""
        normalized = normalize_question_text(text)
        if not normalized:
            return ClassificationResult(
                intent=UNKNOWN_INTENT,
                confidence=0.0,
                is_confident=False,
                alternatives=(),
                classifier_kind=self.classifier_kind,
                classifier_version=self.version,
            )

        matrix = self._vectorizer.transform([normalized])
        if int(matrix.nnz) == 0:
            return ClassificationResult(
                intent=UNKNOWN_INTENT,
                confidence=0.0,
                is_confident=False,
                alternatives=(),
                classifier_kind=self.classifier_kind,
                classifier_version=self.version,
            )

        probas = self._clf.predict_proba(matrix)[0]
        ranked = sorted(
            zip(self._classes, probas, strict=True),
            key=lambda item: (-float(item[1]), self._intent_order.get(item[0], 999)),
        )
        top_intent = ranked[0][0]
        top_conf = min(1.0, max(0.0, round(float(ranked[0][1]), 6)))

        if top_conf >= self.threshold:
            alternatives = tuple(
                (label, min(1.0, max(0.0, round(float(score), 6)))) for label, score in ranked[1:4]
            )
            return ClassificationResult(
                intent=top_intent,
                confidence=top_conf,
                is_confident=True,
                alternatives=alternatives,
                classifier_kind=self.classifier_kind,
                classifier_version=self.version,
            )

        alternatives = tuple(
            (label, min(1.0, max(0.0, round(float(score), 6)))) for label, score in ranked[:3]
        )
        return ClassificationResult(
            intent=UNKNOWN_INTENT,
            confidence=top_conf,
            is_confident=False,
            alternatives=alternatives,
            classifier_kind=self.classifier_kind,
            classifier_version=self.version,
        )
