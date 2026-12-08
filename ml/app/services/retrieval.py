"""In-process FAISS retrieval over knowledge-base chunks (spec chatbot-rag, R2).

The index lives in process memory only. It is cached by model, dimensionality,
and a hash of the knowledge-base content; chunk vectors are cached by model,
dimensionality, task, and a hash of the chunk text. Neither cache holds session
data, visitor identifiers, or question text. Nothing is written to disk.
"""

from __future__ import annotations

import hashlib
import json
import threading
from collections import OrderedDict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.services.embeddings import Embedder, EmbeddingUnavailable
from app.services.knowledge_base import Chunk, knowledge_base_hash

RETRIEVAL_CONFIG_FILENAME = "rag-retrieval-config.json"
# chatbot-rag R2.6 and design.md 5: question embedding plus any index build.
RETRIEVAL_TIMEOUT_SECONDS = 4.0
MAX_CACHED_VECTORS = 512
MAX_CACHED_INDEXES = 8


@dataclass(frozen=True)
class RetrievalConfig:
    embedding_model: str
    output_dimensionality: int
    top_k: int
    min_similarity: float
    # chatbot-conversation R10 (round 2): a best score below this means out_of_scope.
    # None (an artifact without the key) keeps the earlier rule.
    out_of_scope_below: float | None = None


@dataclass(frozen=True)
class Hit:
    chunk: Chunk
    score: float


@dataclass(frozen=True)
class RetrievalResult:
    hits: list[Hit]
    # None when the search ran; otherwise the reason it could not run.
    failure: str | None = None
    # The best similarity before the threshold, or None when the search did not run.
    top_score: float | None = None
    # True when the hits are the sources of a suggestion pill (R4.7), not a similarity search.
    pill: bool = False
    # Round 3 (R11.4): the key of that pill, for the anomaly log.
    pill_key: str | None = None
    # Round 3 (R12.2): chunk keys at or above the threshold for the visitor's earlier questions.
    history_keys: frozenset[str] = frozenset()
    # chatbot-conversation R20, R21 (contract 0.17): "rules" when the hits are every FAQ entry on a
    # rules topic, "stay_over" when FAQ entries on guests and sharing were put in front of the hits.
    topic_set: str | None = None
    # owner-insights R3.1 (contract 0.22): the best chunk of the search whatever its score, so the
    # nearest topic is known below the threshold too. None when the search did not run.
    nearest: Hit | None = None


def load_retrieval_config(artifacts_dir: Path) -> RetrievalConfig | None:
    """Read ml/artifacts/rag-retrieval-config.json, or None when it is missing or not valid."""
    path = artifacts_dir / RETRIEVAL_CONFIG_FILENAME
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        floor = raw.get("out_of_scope_below")
        config = RetrievalConfig(
            embedding_model=str(raw["embedding_model"]).strip(),
            output_dimensionality=int(raw["output_dimensionality"]),
            top_k=int(raw["top_k"]),
            min_similarity=float(raw["min_similarity"]),
            out_of_scope_below=None if floor is None else float(floor),
        )
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None
    if (
        not config.embedding_model
        or config.output_dimensionality <= 0
        or not 1 <= config.top_k <= 20
        or not -1.0 <= config.min_similarity <= 1.0
    ):
        return None
    if config.out_of_scope_below is not None and not -1.0 <= config.out_of_scope_below <= config.min_similarity:
        # chatbot-conversation R10.5: a floor above the answer threshold is not a valid file.
        return None
    return config


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _normalized_matrix(vectors: list[list[float]]) -> Any:
    import faiss
    import numpy as np

    matrix = np.asarray(vectors, dtype="float32")
    if matrix.ndim != 2:
        raise EmbeddingUnavailable("Embedding vectors have an unexpected shape.")
    matrix = np.ascontiguousarray(matrix)
    faiss.normalize_L2(matrix)
    return matrix


class Retriever:
    def __init__(self, embedder: Embedder, config: RetrievalConfig) -> None:
        self.embedder = embedder
        self.config = config
        self._lock = threading.Lock()
        self._vectors: OrderedDict[str, list[float]] = OrderedDict()
        self._indexes: OrderedDict[str, tuple[Any, list[Chunk]]] = OrderedDict()

    def _vector_key(self, task: str, text: str) -> str:
        return f"{self.config.embedding_model}|{self.config.output_dimensionality}|{task}|{_sha256(text)}"

    def _chunk_vectors(self, chunks: list[Chunk]) -> list[list[float]]:
        keys = [self._vector_key("RETRIEVAL_DOCUMENT", chunk.text) for chunk in chunks]
        with self._lock:
            known = {key: self._vectors[key] for key in keys if key in self._vectors}
        missing = {key: chunk.text for key, chunk in zip(keys, chunks) if key not in known}
        if missing:
            vectors = self.embedder.embed(list(missing.values()), task="RETRIEVAL_DOCUMENT")
            fresh = dict(zip(missing.keys(), vectors))
            known.update(fresh)
            with self._lock:
                for key, vector in fresh.items():
                    self._vectors[key] = vector
                    self._vectors.move_to_end(key)
                while len(self._vectors) > MAX_CACHED_VECTORS:
                    self._vectors.popitem(last=False)
        return [known[key] for key in keys]

    def _index_for(self, chunks: list[Chunk]) -> tuple[Any, list[Chunk]]:
        import faiss

        cache_key = (
            f"{self.config.embedding_model}|{self.config.output_dimensionality}|{knowledge_base_hash(chunks)}"
        )
        with self._lock:
            cached = self._indexes.get(cache_key)
            if cached is not None:
                self._indexes.move_to_end(cache_key)
                return cached
        matrix = _normalized_matrix(self._chunk_vectors(chunks))
        index = faiss.IndexFlatIP(matrix.shape[1])
        index.add(matrix)
        entry = (index, list(chunks))
        with self._lock:
            self._indexes[cache_key] = entry
            while len(self._indexes) > MAX_CACHED_INDEXES:
                self._indexes.popitem(last=False)
        return entry

    def rank(self, message: str, chunks: list[Chunk]) -> list[Hit]:
        """Top-k chunks at or above the threshold. Errors are raised (pipelines.rag_evaluation)."""
        return self.scored(message, chunks)[0]

    def scored(self, message: str, chunks: list[Chunk]) -> tuple[list[Hit], float | None]:
        """(top-k chunks at or above the threshold, best score before the threshold). Errors are raised."""
        if not chunks:
            return [], None
        index, indexed_chunks = self._index_for(chunks)
        query = _normalized_matrix(self.embedder.embed([message], task="RETRIEVAL_QUERY"))
        return self.hits_from_index(index, indexed_chunks, query)

    def search(
        self,
        message: str,
        chunks: list[Chunk],
        history_queries: list[str] | tuple[str, ...] = (),
    ) -> RetrievalResult:
        """Top-k chunks at or above the similarity threshold, or the failure reason.

        `history_queries` (chatbot-conversation R12.2) are embedded in the same request as the
        message; their chunks above the threshold are returned as `history_keys`.
        """
        if not chunks:
            return RetrievalResult([])
        try:
            index, indexed_chunks = self._index_for(chunks)
            texts = [message, *history_queries]
            queries = _normalized_matrix(self.embedder.embed(texts, task="RETRIEVAL_QUERY"))
            hits, top_score, nearest = self._scan(index, indexed_chunks, queries[0:1])
            history_keys: set[str] = set()
            for row in range(1, len(texts)):
                earlier, _ = self.hits_from_index(index, indexed_chunks, queries[row : row + 1])
                history_keys.update(hit.chunk.key for hit in earlier)
            return RetrievalResult(
                hits,
                top_score=top_score,
                history_keys=frozenset(history_keys),
                nearest=nearest,
            )
        except EmbeddingUnavailable as exc:
            return RetrievalResult([], getattr(exc, "reason", "provider_error"))
        except Exception:  # noqa: BLE001 - FAISS or numpy failure; never fail the request
            return RetrievalResult([], "index_error")

    def hits_from_index(self, index: Any, chunks: list[Chunk], query: Any) -> tuple[list[Hit], float | None]:
        hits, top_score, _ = self._scan(index, chunks, query)
        return hits, top_score

    def _scan(self, index: Any, chunks: list[Chunk], query: Any) -> tuple[list[Hit], float | None, Hit | None]:
        """(hits at or above the threshold, best score, best chunk whatever its score)."""
        limit = min(self.config.top_k, len(chunks))
        scores, positions = index.search(query, limit)
        hits = []
        top_score: float | None = None
        nearest: Hit | None = None
        for score, position in zip(scores[0].tolist(), positions[0].tolist()):
            if position < 0:
                continue
            if top_score is None or score > top_score:
                top_score = float(score)
                nearest = Hit(chunks[position], float(score))
            if score < self.config.min_similarity:
                continue
            hits.append(Hit(chunks[position], float(score)))
        return hits, top_score, nearest


def disabled_reason(
    *,
    embedding_model: str | None,
    config: RetrievalConfig | None,
    project: str | None,
    location: str | None,
) -> str | None:
    """Why retrieval stays off (chatbot-rag R2.2), or None when it can run. Never names a value."""
    if not embedding_model:
        return "embedding_model_unset"
    if config is None:
        return "retrieval_config_missing"
    if config.embedding_model != embedding_model:
        return "embedding_model_mismatch"
    if not location:
        return "embedding_location_unset"
    if not project:
        return "vertex_ai_not_configured"
    return None
