"""FAISS retrieval and the Vertex AI embedder wrapper (spec chatbot-rag R2). Offline."""

from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from app.services import embeddings as embeddings_module
from app.services.embeddings import (
    EmbeddingPermissionError,
    EmbeddingProviderError,
    EmbeddingQuotaError,
    EmbeddingTimeoutError,
    VertexAIEmbedder,
)
from app.services.knowledge_base import Chunk
from app.services.retrieval import (
    RETRIEVAL_CONFIG_FILENAME,
    RetrievalConfig,
    Retriever,
    disabled_reason,
    load_retrieval_config,
)
from tests.support.fakes import TEST_RETRIEVAL_CONFIG, FakeEmbedder


def chunks() -> list[Chunk]:
    return [
        Chunk("faq", "faq-01", "Topik hewan peliharaan. Boleh membawa kucing, kecuali anjing."),
        Chunk("faq", "faq-02", "Topik tamu. Tamu menginap wajib lapor pengelola."),
        Chunk("profile", "shared_facilities", "Fasilitas bersama: parkir motor, dapur, jemuran."),
        Chunk("room", "SIM-A1", "Kamar SIM-A1 ber-AC, harga sewa Rp1.234.000.", ("SIM-A1",)),
    ]


def test_search_returns_the_most_similar_chunk_first_and_respects_the_threshold() -> None:
    retriever = Retriever(FakeEmbedder(), TEST_RETRIEVAL_CONFIG)
    result = retriever.search("parkir motor ada?", chunks())
    assert result.failure is None
    assert result.hits[0].chunk.key == "profile:shared_facilities"
    assert all(hit.score >= TEST_RETRIEVAL_CONFIG.min_similarity for hit in result.hits)
    assert retriever.search("asdfghjkl qwerty", chunks()).hits == []


def test_top_k_limits_the_number_of_hits() -> None:
    config = RetrievalConfig("embedding-test", 256, top_k=1, min_similarity=-1.0)
    result = Retriever(FakeEmbedder(), config).search("kucing tamu parkir", chunks())
    assert len(result.hits) == 1


def test_empty_knowledge_base_returns_no_hits_without_embedding() -> None:
    embedder = FakeEmbedder()
    assert Retriever(embedder, TEST_RETRIEVAL_CONFIG).search("parkir?", []).hits == []
    assert embedder.calls == []


def test_index_and_vectors_are_cached() -> None:
    embedder = FakeEmbedder()
    retriever = Retriever(embedder, TEST_RETRIEVAL_CONFIG)
    retriever.search("parkir motor?", chunks())
    retriever.search("boleh bawa kucing?", chunks())
    assert embedder.calls == [("RETRIEVAL_DOCUMENT", 4), ("RETRIEVAL_QUERY", 1), ("RETRIEVAL_QUERY", 1)]
    retriever.search("parkir motor?", chunks()[:3])
    # A different knowledge base gets its own index, but known chunk vectors are reused.
    assert embedder.calls[-1] == ("RETRIEVAL_QUERY", 1)


@pytest.mark.parametrize("fail_mode", ["timeout", "quota_exhausted", "permission_denied", "provider_error"])
def test_embedding_failure_is_reported_not_raised(fail_mode: str) -> None:
    result = Retriever(FakeEmbedder(fail_mode=fail_mode), TEST_RETRIEVAL_CONFIG).search("parkir?", chunks())  # type: ignore[arg-type]
    assert result.hits == []
    assert result.failure == fail_mode


def test_wrong_vector_shape_is_an_index_error() -> None:
    class BadEmbedder(FakeEmbedder):
        def embed(self, texts: list[str], *, task: str) -> list[list[float]]:
            return [[1.0, 0.0]] if task == "RETRIEVAL_QUERY" else [[1.0, 0.0, 0.0] for _ in texts]

    result = Retriever(BadEmbedder(), TEST_RETRIEVAL_CONFIG).search("parkir?", chunks())
    assert result.hits == []
    assert result.failure == "index_error"


def test_load_retrieval_config_accepts_a_valid_file_and_rejects_bad_ones(tmp_path: Path) -> None:
    assert load_retrieval_config(tmp_path) is None
    path = tmp_path / RETRIEVAL_CONFIG_FILENAME
    good = {"embedding_model": "m", "output_dimensionality": 768, "top_k": 3, "min_similarity": 0.6}
    path.write_text(json.dumps(good), encoding="utf-8")
    assert load_retrieval_config(tmp_path) == RetrievalConfig("m", 768, 3, 0.6)
    for bad in [
        {**good, "top_k": 0},
        {**good, "min_similarity": 1.5},
        {**good, "embedding_model": " "},
        {**good, "output_dimensionality": "x"},
        {key: value for key, value in good.items() if key != "top_k"},
    ]:
        path.write_text(json.dumps(bad), encoding="utf-8")
        assert load_retrieval_config(tmp_path) is None
    path.write_text("{not json", encoding="utf-8")
    assert load_retrieval_config(tmp_path) is None


def test_the_committed_retrieval_config_is_valid_when_present() -> None:
    from app.services.classifier import DEFAULT_ARTIFACTS_DIR

    if not (DEFAULT_ARTIFACTS_DIR / RETRIEVAL_CONFIG_FILENAME).is_file():
        pytest.skip("rag-retrieval-config.json belum dibuat oleh pipelines.rag_evaluation.")
    config = load_retrieval_config(DEFAULT_ARTIFACTS_DIR)
    assert config is not None
    assert config.embedding_model == "gemini-embedding-001"
    assert config.output_dimensionality == 768


def test_disabled_reason_names_the_first_missing_piece() -> None:
    config = RetrievalConfig("m", 768, 3, 0.6)
    assert disabled_reason(embedding_model=None, config=config, project="p", location="l") == "embedding_model_unset"
    assert disabled_reason(embedding_model="m", config=None, project="p", location="l") == "retrieval_config_missing"
    assert disabled_reason(embedding_model="n", config=config, project="p", location="l") == "embedding_model_mismatch"
    assert disabled_reason(embedding_model="m", config=config, project="p", location=None) == "embedding_location_unset"
    assert disabled_reason(embedding_model="m", config=config, project=None, location="l") == "vertex_ai_not_configured"
    assert disabled_reason(embedding_model="m", config=config, project="p", location="l") is None


# --- VertexAIEmbedder with a stand-in client (no google call) -----------------------------


class FakeApiError(Exception):
    def __init__(self, code: int, status: str) -> None:
        super().__init__(f"{code} {status}")
        self.code = code
        self.status = status


class FakeModels:
    def __init__(self, *, batch_error: Exception | None = None, error: Exception | None = None) -> None:
        self.batch_error = batch_error
        self.error = error
        self.calls: list[int] = []

    def embed_content(self, *, model: str, contents: list[str], config: Any) -> Any:
        self.calls.append(len(contents))
        if self.error is not None:
            raise self.error
        if self.batch_error is not None and len(contents) > 1:
            raise self.batch_error
        return SimpleNamespace(embeddings=[SimpleNamespace(values=[0.5, 0.5, 0.0]) for _ in contents])


def vertex_embedder(monkeypatch: pytest.MonkeyPatch, models: FakeModels) -> VertexAIEmbedder:
    embedder = VertexAIEmbedder(model="m", dimensionality=3, project="p", location="global")
    errors = SimpleNamespace(APIError=FakeApiError)
    monkeypatch.setattr(
        embedder, "_client_and_config", lambda task: (SimpleNamespace(models=models), object(), errors)
    )
    return embedder


def test_vertex_embedder_sends_one_batch_when_the_model_accepts_it(monkeypatch: pytest.MonkeyPatch) -> None:
    models = FakeModels()
    embedder = vertex_embedder(monkeypatch, models)
    assert len(embedder.embed(["a", "b", "c"], task="RETRIEVAL_DOCUMENT")) == 3
    assert models.calls == [3]
    assert embedder.request_count == 1


def test_vertex_embedder_switches_to_single_inputs_after_a_batch_refusal(monkeypatch: pytest.MonkeyPatch) -> None:
    models = FakeModels(batch_error=FakeApiError(400, "INVALID_ARGUMENT"))
    embedder = vertex_embedder(monkeypatch, models)
    assert len(embedder.embed(["a", "b", "c"], task="RETRIEVAL_DOCUMENT")) == 3
    assert embedder.single_input_only is True
    assert sorted(models.calls) == [1, 1, 1, 3]
    embedder.embed(["d", "e"], task="RETRIEVAL_DOCUMENT")
    assert sorted(models.calls) == [1, 1, 1, 1, 1, 3]
    assert embedder.request_count == 6


@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (FakeApiError(429, "RESOURCE_EXHAUSTED"), EmbeddingQuotaError),
        (FakeApiError(403, "PERMISSION_DENIED"), EmbeddingPermissionError),
        (FakeApiError(504, "DEADLINE_EXCEEDED"), EmbeddingTimeoutError),
        (FakeApiError(500, "INTERNAL"), EmbeddingProviderError),
        (TimeoutError("slow"), EmbeddingTimeoutError),
        (ConnectionError("down"), EmbeddingProviderError),
    ],
)
def test_vertex_embedder_maps_errors_without_echoing_text(
    monkeypatch: pytest.MonkeyPatch, error: Exception, expected: type[Exception]
) -> None:
    embedder = vertex_embedder(monkeypatch, FakeModels(error=error))
    for texts in (["PENANDA-TEKS-77"], ["PENANDA-TEKS-77", "lain"]):
        with pytest.raises(expected) as caught:
            embedder.embed(texts, task="RETRIEVAL_QUERY")
        assert "PENANDA-TEKS-77" not in str(caught.value)


def test_vertex_embedder_needs_project_and_location() -> None:
    with pytest.raises(EmbeddingProviderError):
        VertexAIEmbedder(model="m", dimensionality=3, project=None, location="global").embed(["a"], task="RETRIEVAL_QUERY")
    assert VertexAIEmbedder(model="m", dimensionality=3, project=None, location=None).embed([], task="RETRIEVAL_QUERY") == []


def test_vertex_embedder_rejects_vectors_of_the_wrong_size(monkeypatch: pytest.MonkeyPatch) -> None:
    embedder = vertex_embedder(monkeypatch, FakeModels())
    embedder.dimensionality = 4
    with pytest.raises(EmbeddingProviderError):
        embedder.embed(["a"], task="RETRIEVAL_QUERY")
    assert embeddings_module.MAX_PARALLEL_SINGLE_REQUESTS == 8
