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
from app.routers import chat, classify, health, predict_price
from app.schemas.health import HealthBody
from app.services.classifier import (
    DEFAULT_ARTIFACTS_DIR,
    DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    ArtifactQuestionClassifier,
    QuestionClassifier,
)
from app.services.gemini import Gemini, GeminiNotConnected, VertexAIGemini
from app.services.price_predictor import (
    DEFAULT_PREDICT_PRICE_TIMEOUT_SECONDS,
    ArtifactPricePredictor,
    PricePredictor,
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


def create_app(
    settings: Settings,
    gemini: Gemini | None = None,
    *,
    classifier: QuestionClassifier | None = None,
    price_predictor: PricePredictor | None = None,
    artifacts_dir: Path | None = None,
    classify_timeout_seconds: float = DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    predict_price_timeout_seconds: float = DEFAULT_PREDICT_PRICE_TIMEOUT_SECONDS,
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
    _install_contract_openapi(app)
    return app
