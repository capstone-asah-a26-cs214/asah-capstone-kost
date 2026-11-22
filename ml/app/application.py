"""Builds the kost-ml application.

Tests and tools call create_app with their own settings and Gemini stand-in.
The uvicorn entry point is app.main, which reads the environment first.
"""

from __future__ import annotations

from fastapi import FastAPI

from app.config import Settings
from app.errors import install_error_handlers
from app.log import get_logger
from app.routers import health
from app.services.gemini import Gemini, GeminiNotConnected
from app.version import VERSION


def create_app(settings: Settings, gemini: Gemini | None = None) -> FastAPI:
    app = FastAPI(title="kost-ml", version=VERSION)
    app.state.settings = settings
    app.state.gemini = gemini if gemini is not None else GeminiNotConnected()
    get_logger()
    install_error_handlers(app)
    app.include_router(health.router)
    return app
