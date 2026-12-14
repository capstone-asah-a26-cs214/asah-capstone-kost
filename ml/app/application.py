"""Builds the kost-ml application.

Tests and tools call create_app with their own settings, Gemini stand-in, or
classifier stand-in. The uvicorn entry point is app.main, which reads the
environment first.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI
from fastapi.openapi.utils import get_openapi

from app.config import Settings
from app.errors import install_error_handlers
from app.log import get_logger
from app.routers import answer_audit, catalog_search, chat, classify, health, predict_price
from app.schemas.health import HealthBody
from app.services.classifier import (
    DEFAULT_ARTIFACTS_DIR,
    DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    ArtifactQuestionClassifier,
    QuestionClassifier,
)
from app.services.embeddings import Embedder, VertexAIEmbedder
from app.services.gemini import Gemini, GeminiNotConnected, VertexAIGemini
from app.services.price_predictor import (
    DEFAULT_PREDICT_PRICE_TIMEOUT_SECONDS,
    ArtifactPricePredictor,
    PricePredictor,
)
from app.services.retrieval import (
    RETRIEVAL_TIMEOUT_SECONDS,
    RetrievalConfig,
    Retriever,
    disabled_reason,
    load_retrieval_config,
)
from app.version import VERSION


def _install_contract_openapi(app: FastAPI) -> None:
    """Keep docs/openapi.json free of FastAPI's default HTTPValidationError schemas (QC5)."""

    def custom_openapi() -> dict[str, Any]:
        if app.openapi_schema is not None:
            return app.openapi_schema
        schema = get_openapi(
            title=app.title,
            version=app.version,
            routes=app.routes,
        )
        schemas = schema.get("components", {}).get("schemas", {})
        schemas.pop("HTTPValidationError", None)
        schemas.pop("ValidationError", None)
        app.openapi_schema = schema
        return schema

    app.openapi = custom_openapi  # type: ignore[method-assign]


def _install_retrieval(
    app: FastAPI,
    settings: Settings,
    *,
    embedder: Embedder | None,
    config: RetrievalConfig | None,
    timeout_seconds: float,
) -> None:
    """Turn chatbot retrieval on or off (chatbot-rag R2.1, R2.2).

    A given embedder (tests, offline pipelines) only needs a retrieval config. Otherwise
    retrieval needs EMBEDDING_MODEL equal to the config's model, a Vertex AI project, and
    EMBEDDING_LOCATION (Gemini keeps GOOGLE_CLOUD_LOCATION). When off, POST /chat uses the
    FAQ keyword path.
    """
    app.state.retrieval_timeout_seconds = timeout_seconds
    app.state.retriever = None
    app.state.retrieval_disabled_reason = None
    if embedder is not None:
        if config is None:
            app.state.retrieval_disabled_reason = "retrieval_config_missing"
        else:
            app.state.retriever = Retriever(embedder, config)
        return
    reason = disabled_reason(
        embedding_model=settings.embedding_model,
        config=config,
        project=settings.google_cloud_project,
        location=settings.embedding_location,
    )
    if reason is not None or config is None:
        app.state.retrieval_disabled_reason = reason or "retrieval_config_missing"
        get_logger().warning("Chat retrieval is off (%s).", app.state.retrieval_disabled_reason)
        return
    app.state.retriever = Retriever(
        VertexAIEmbedder(
            model=config.embedding_model,
            dimensionality=config.output_dimensionality,
            project=settings.google_cloud_project,
            location=settings.embedding_location,
        ),
        config,
    )


def create_app(
    settings: Settings,
    gemini: Gemini | None = None,
    *,
    classifier: QuestionClassifier | None = None,
    price_predictor: PricePredictor | None = None,
    artifacts_dir: Path | None = None,
    classify_timeout_seconds: float = DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    predict_price_timeout_seconds: float = DEFAULT_PREDICT_PRICE_TIMEOUT_SECONDS,
    embedder: Embedder | None = None,
    retrieval_config: RetrievalConfig | None = None,
    retrieval_timeout_seconds: float = RETRIEVAL_TIMEOUT_SECONDS,
) -> FastAPI:
    app = FastAPI(title="kost-ml", version=VERSION)
    app.state.settings = settings
    if gemini is not None:
        app.state.gemini = gemini
    elif settings.google_cloud_project and settings.google_cloud_location:
        app.state.gemini = VertexAIGemini(
            model=settings.gemini_model,
            project=settings.google_cloud_project,
            location=settings.google_cloud_location,
            thinking_level=settings.gemini_thinking_level,
        )
    else:
        app.state.gemini = GeminiNotConnected()
    resolved_artifacts = artifacts_dir or DEFAULT_ARTIFACTS_DIR
    app.state.classifier = (
        classifier
        if classifier is not None
        else ArtifactQuestionClassifier.from_dir(resolved_artifacts)
    )
    app.state.price_predictor = (
        price_predictor
        if price_predictor is not None
        else ArtifactPricePredictor.from_dir(resolved_artifacts)
    )
    app.state.classify_timeout_seconds = classify_timeout_seconds
    app.state.predict_price_timeout_seconds = predict_price_timeout_seconds
    _install_retrieval(
        app,
        settings,
        embedder=embedder,
        config=retrieval_config if retrieval_config is not None else load_retrieval_config(resolved_artifacts),
        timeout_seconds=retrieval_timeout_seconds,
    )
    get_logger()
    install_error_handlers(app)
    # The model only documents the body in the OpenAPI schema; the route still
    # sends its own response, byte for byte the same as without it.
    app.include_router(
        health.router,
        responses={200: {"model": HealthBody, "description": "Layanan hidup."}},
    )
    app.include_router(classify.router)
    app.include_router(chat.router)
    app.include_router(predict_price.router)
    app.include_router(answer_audit.router)
    app.include_router(catalog_search.router)
    _install_contract_openapi(app)
    return app
