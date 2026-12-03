"""Text embeddings for chatbot retrieval (spec chatbot-rag, R2.3 and R2.6).

VertexAIEmbedder uses the official google-genai package in Vertex AI mode with
Application Default Credentials (Cloud Run service account, no API key), like
VertexAIGemini. The google.genai import stays lazy inside embed(), so startup,
GET /health, and export_openapi never load Google libraries. Tests pass a
deterministic stand-in that follows the same Protocol.

Errors never carry the embedded text.
"""

from __future__ import annotations

import threading
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Literal, Protocol

EmbeddingTask = Literal["RETRIEVAL_DOCUMENT", "RETRIEVAL_QUERY"]

# One request per text runs on at most this many threads (design.md 2).
MAX_PARALLEL_SINGLE_REQUESTS = 8
# Texts per batch request (the documented per-request input limit is 250).
MAX_BATCH_SIZE = 100


class EmbeddingUnavailable(Exception):
    """Embeddings cannot be made: not connected, timed out, refused, out of quota, or failed."""

    reason = "provider_error"


class EmbeddingTimeoutError(EmbeddingUnavailable):
    reason = "timeout"


class EmbeddingQuotaError(EmbeddingUnavailable):
    reason = "quota_exhausted"


class EmbeddingPermissionError(EmbeddingUnavailable):
    reason = "permission_denied"


class EmbeddingProviderError(EmbeddingUnavailable):
    reason = "provider_error"


class _UnexpectedShape(EmbeddingProviderError):
    """The API returned a different number of vectors or a different size than asked."""


class Embedder(Protocol):
    model: str
    dimensionality: int

    def embed(self, texts: list[str], *, task: EmbeddingTask) -> list[list[float]]: ...


class EmbedderNotConnected:
    """Used when retrieval is off. Every call fails."""

    def __init__(self, model: str = "", dimensionality: int = 0) -> None:
        self.model = model
        self.dimensionality = dimensionality

    def embed(self, texts: list[str], *, task: EmbeddingTask) -> list[list[float]]:
        raise EmbeddingProviderError("Embeddings are not connected.")


def _map_api_error(exc: Exception) -> EmbeddingUnavailable:
    code = getattr(exc, "code", None)
    status = str(getattr(exc, "status", "") or "").upper()
    if code in (408, 504) or "DEADLINE" in status or "TIMEOUT" in status:
        return EmbeddingTimeoutError("Embedding API deadline exceeded.")
    if code == 429 or "RESOURCE_EXHAUSTED" in status:
        return EmbeddingQuotaError("Embedding quota exhausted.")
    if code in (401, 403) or "PERMISSION_DENIED" in status or "UNAUTHENTICATED" in status:
        return EmbeddingPermissionError("Embedding call was refused.")
    return EmbeddingProviderError("Embedding API returned an error.")


def _is_batch_refusal(exc: Exception) -> bool:
    """A 400 caused by sending more than one input to a model that takes one at a time."""
    code = getattr(exc, "code", None)
    status = str(getattr(exc, "status", "") or "").upper()
    if isinstance(exc, ValueError):
        return "one content at a time" in str(exc)
    return code == 400 or "INVALID_ARGUMENT" in status


class VertexAIEmbedder:
    """google-genai in Vertex AI mode using ADC / service account (no API key)."""

    def __init__(
        self,
        *,
        model: str,
        dimensionality: int,
        project: str | None,
        location: str | None,
        request_timeout_seconds: float = 10.0,
    ) -> None:
        self.model = model
        self.dimensionality = dimensionality
        self.project = (project or "").strip() or None
        self.location = (location or "").strip() or None
        self.request_timeout_seconds = request_timeout_seconds
        # Set after the first batch request is refused, so later calls go straight to singles.
        self.single_input_only = False
        self.request_count = 0
        self._count_lock = threading.Lock()

    def _client_and_config(self, task: EmbeddingTask) -> tuple[Any, Any, Any]:
        from google import genai
        from google.genai import errors, types

        timeout_ms = max(1_000, int(round(self.request_timeout_seconds * 1_000)))
        client = genai.Client(
            vertexai=True,
            project=self.project,
            location=self.location,
            http_options=types.HttpOptions(timeout=timeout_ms),
        )
        config = types.EmbedContentConfig(task_type=task, output_dimensionality=self.dimensionality)
        return client, config, errors

    def _request(self, client: Any, config: Any, texts: list[str]) -> list[list[float]]:
        with self._count_lock:
            self.request_count += 1
        response = client.models.embed_content(model=self.model, contents=texts, config=config)
        embeddings = getattr(response, "embeddings", None) or []
        vectors = [list(getattr(item, "values", None) or []) for item in embeddings]
        if len(vectors) != len(texts) or any(len(vector) != self.dimensionality for vector in vectors):
            raise _UnexpectedShape("Embedding API returned an unexpected shape.")
        return vectors

    def embed(self, texts: list[str], *, task: EmbeddingTask) -> list[list[float]]:
        if not texts:
            return []
        if not self.project or not self.location:
            raise EmbeddingProviderError("Vertex AI project or location is not configured.")
        try:
            client, config, errors = self._client_and_config(task)
        except Exception as exc:  # noqa: BLE001 - SDK import or client setup failed
            raise EmbeddingProviderError("Embedding client could not be created.") from exc

        def translate(exc: Exception) -> EmbeddingUnavailable:
            if isinstance(exc, EmbeddingUnavailable):
                return exc
            if isinstance(exc, TimeoutError) or "timeout" in type(exc).__name__.lower():
                return EmbeddingTimeoutError("Embedding request timed out.")
            if isinstance(exc, errors.APIError):
                return _map_api_error(exc)
            # Transport or auth failure; never echo the text.
            return EmbeddingProviderError("Embedding provider call failed.")

        def run(batch: list[str]) -> list[list[float]]:
            try:
                return self._request(client, config, batch)
            except Exception as exc:  # noqa: BLE001
                raise translate(exc) from exc

        if len(texts) > 1 and not self.single_input_only:
            vectors: list[list[float]] = []
            try:
                for start in range(0, len(texts), MAX_BATCH_SIZE):
                    vectors.extend(self._request(client, config, texts[start : start + MAX_BATCH_SIZE]))
                return vectors
            except Exception as exc:  # noqa: BLE001
                if not isinstance(exc, _UnexpectedShape) and (isinstance(exc, EmbeddingUnavailable) or not _is_batch_refusal(exc)):
                    raise translate(exc) from exc
                # The model takes one input per request (design.md 5): switch to singles for good.
                self.single_input_only = True

        if len(texts) == 1:
            return run(texts)
        with ThreadPoolExecutor(max_workers=min(MAX_PARALLEL_SINGLE_REQUESTS, len(texts))) as pool:
            results = list(pool.map(lambda text: run([text])[0], texts))
        return results
