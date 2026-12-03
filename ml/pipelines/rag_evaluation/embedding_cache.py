"""Embedding wrapper for offline pipelines: a vector cache on disk and a hard request limit.

Owner conditions (3 December 2026, spec chatbot-rag R5):
- the cache lives outside the repo, one file per vector, keyed by model, dimensionality,
  task type, and the sha256 of the text, so a rerun makes no new call and a model or
  dimensionality change never reuses old vectors;
- at most `max_requests` embedding API requests per run (default 2,000); the run stops
  with EmbeddingCallLimitExceeded before a request that could pass the limit;
- the number of requests that really happened is reported.

The cache files hold the vector and its key fields only, never the text.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from app.services.embeddings import Embedder, EmbeddingTask

DEFAULT_MAX_REQUESTS = 2_000


class EmbeddingCallLimitExceeded(RuntimeError):
    """The run would pass the agreed limit of embedding requests."""


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


class CachingCountingEmbedder:
    def __init__(
        self,
        inner: Embedder,
        cache_dir: Path,
        *,
        repo_root: Path,
        max_requests: int = DEFAULT_MAX_REQUESTS,
    ) -> None:
        resolved = cache_dir.resolve()
        if resolved.is_relative_to(repo_root.resolve()):
            raise ValueError("Cache vektor embedding wajib berada di luar repo.")
        self.inner = inner
        self.model = inner.model
        self.dimensionality = inner.dimensionality
        self.cache_dir = resolved
        self.max_requests = max_requests
        self.cache_hits = 0
        self.texts_embedded = 0
        self._fallback_requests = 0

    @property
    def api_requests(self) -> int:
        """Requests sent to the embedding API in this run."""
        counted = getattr(self.inner, "request_count", None)
        return int(counted) if counted is not None else self._fallback_requests

    def _key(self, task: str, text: str) -> str:
        return _sha256(f"{self.model}|{self.dimensionality}|{task}|{_sha256(text)}")

    def _path(self, key: str) -> Path:
        return self.cache_dir / key[:2] / f"{key}.json"

    def _read(self, task: str, key: str) -> list[float] | None:
        path = self._path(key)
        if not path.is_file():
            return None
        data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
        if data.get("model") != self.model or data.get("dimensionality") != self.dimensionality or data.get("task") != task:
            return None
        vector = data.get("vector")
        if not isinstance(vector, list) or len(vector) != self.dimensionality:
            return None
        return [float(value) for value in vector]

    def _write(self, task: str, key: str, vector: list[float]) -> None:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {"model": self.model, "dimensionality": self.dimensionality, "task": task, "vector": vector}
        path.write_text(json.dumps(payload), encoding="utf-8")

    def embed(self, texts: list[str], *, task: EmbeddingTask) -> list[list[float]]:
        keys = [self._key(task, text) for text in texts]
        found: dict[str, list[float]] = {}
        for key in keys:
            if key in found:
                continue
            vector = self._read(task, key)
            if vector is not None:
                found[key] = vector
        missing: dict[str, str] = {}
        for key, text in zip(keys, texts):
            if key not in found and key not in missing:
                missing[key] = text
        self.cache_hits += sum(1 for key in keys if key in found)
        if missing:
            # Worst case: one request per text (a model that takes one input per request).
            if self.api_requests + len(missing) > self.max_requests:
                raise EmbeddingCallLimitExceeded(
                    f"Batas {self.max_requests} panggilan embedding per run akan terlampaui "
                    f"({self.api_requests} sudah terpakai, {len(missing)} teks baru)."
                )
            vectors = self.inner.embed(list(missing.values()), task=task)
            if getattr(self.inner, "request_count", None) is None:
                self._fallback_requests += 1
            self.texts_embedded += len(missing)
            for key, vector in zip(missing.keys(), vectors):
                self._write(task, key, list(vector))
                found[key] = list(vector)
        return [found[key] for key in keys]
