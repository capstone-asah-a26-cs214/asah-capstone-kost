"""Home-made stand-ins used by tests. No Google package is involved."""

from __future__ import annotations

import hashlib
import json
import re
import time
from typing import Any, Literal

from app.config import Settings
from app.services.embeddings import (
    EmbeddingPermissionError,
    EmbeddingProviderError,
    EmbeddingQuotaError,
    EmbeddingTimeoutError,
)
from app.services.retrieval import RetrievalConfig
from app.services.gemini import (
    GeminiProviderError,
    GeminiQuotaExhaustedError,
    GeminiTimeoutError,
    GeminiUnavailable,
)

_WORD = re.compile(r"[0-9a-z]+(?:-[0-9a-z]+)*")
# Short or very common words carry no meaning for the stand-in's similarity.
_STOPWORDS = frozenset(
    {"ada", "apa", "atau", "dan", "dari", "di", "ini", "itu", "ke", "ya", "yang", "kak", "gak", "ga", "dong", "nya"}
)


class FakeEmbedder:
    """Deterministic, offline stand-in: a bag of hashed words, so shared words mean similarity.

    `fail_mode` makes every call fail like the matching Vertex AI error (chatbot-rag R2.6).
    """

    def __init__(
        self,
        *,
        model: str = "embedding-test",
        dimensionality: int = 256,
        fail_mode: Literal["none", "timeout", "quota_exhausted", "permission_denied", "provider_error"] = "none",
        delay_seconds: float = 0.0,
    ) -> None:
        self.model = model
        self.dimensionality = dimensionality
        self.fail_mode = fail_mode
        self.delay_seconds = delay_seconds
        self.calls: list[tuple[str, int]] = []

    def vector(self, text: str) -> list[float]:
        values = [0.0] * self.dimensionality
        for word in _WORD.findall(text.casefold()):
            if len(word) <= 1 or word in _STOPWORDS:
                continue
            digest = hashlib.sha256(word.encode("utf-8")).digest()
            values[int.from_bytes(digest[:4], "big") % self.dimensionality] += 1.0
        if not any(values):
            values[0] = 1e-6
        return values

    def embed(self, texts: list[str], *, task: str) -> list[list[float]]:
        self.calls.append((task, len(texts)))
        if self.delay_seconds > 0:
            time.sleep(self.delay_seconds)
        if self.fail_mode == "timeout":
            raise EmbeddingTimeoutError("stand-in timeout")
        if self.fail_mode == "quota_exhausted":
            raise EmbeddingQuotaError("stand-in quota exhausted")
        if self.fail_mode == "permission_denied":
            raise EmbeddingPermissionError("stand-in permission denied")
        if self.fail_mode == "provider_error":
            raise EmbeddingProviderError("stand-in provider error")
        return [self.vector(text) for text in texts]


# k and threshold for the stand-in embedder only; production values come from
# ml/artifacts/rag-retrieval-config.json (pipelines.rag_evaluation).
TEST_RETRIEVAL_CONFIG = RetrievalConfig(
    embedding_model="embedding-test",
    output_dimensionality=256,
    top_k=4,
    min_similarity=0.25,
)

TEST_SETTINGS = Settings(
    gemini_model="gemini-test",
    gemini_timeout_seconds=10.0,
    google_cloud_project=None,
    google_cloud_location=None,
)


class FakeGemini:
    """Stand-in for Gemini that counts calls and answers or fails on request."""

    def __init__(
        self,
        reply: str = "jawaban tiruan",
        fail: bool = False,
        *,
        fail_mode: Literal["none", "timeout", "quota_exhausted", "provider_error"] = "none",
        delay_seconds: float = 0.0,
        answerable: bool | Literal["full", "partial", "none"] = True,
        raw_json: str | None = None,
    ) -> None:
        self.reply = reply
        self.fail = fail
        self.fail_mode = fail_mode
        self.delay_seconds = delay_seconds
        # chatbot-conversation R11: with a response schema the stand-in answers JSON. `raw_json`
        # replaces that JSON verbatim (to test invalid output).
        self.answerable = answerable
        self.raw_json = raw_json
        self.calls: list[str] = []
        self.system_instructions: list[str | None] = []
        self.schemas: list[dict[str, Any] | None] = []

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
        response_schema: dict[str, Any] | None = None,
    ) -> str:
        self.calls.append(prompt)
        self.system_instructions.append(system_instruction)
        self.schemas.append(response_schema)
        if self.delay_seconds > 0:
            time.sleep(self.delay_seconds)
        if self.fail_mode == "timeout":
            raise GeminiTimeoutError("stand-in timeout")
        if self.fail_mode == "quota_exhausted":
            raise GeminiQuotaExhaustedError("stand-in quota exhausted")
        if self.fail_mode == "provider_error":
            raise GeminiProviderError("stand-in provider error")
        if self.fail:
            raise GeminiUnavailable("stand-in failure")
        if response_schema is not None:
            if self.raw_json is not None:
                return self.raw_json
            # Contract 0.16 (R18): True and False stand for "full" and "none".
            verdict = {True: "full", False: "none"}.get(self.answerable, self.answerable)  # type: ignore[call-overload]
            return json.dumps({"answerable": verdict, "reply": "" if verdict == "none" else self.reply})
        return self.reply
