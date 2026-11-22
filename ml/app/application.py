"""Builds the kost-ml application.

Tests and tools call create_app with their own settings and Gemini stand-in.
The uvicorn entry point is app.main, which reads the environment first.
"""

from __future__ import annotations

from fastapi import FastAPI

from app.config import Settings
from app.services.gemini import Gemini, GeminiNotConnected


def create_app(settings: Settings, gemini: Gemini | None = None) -> FastAPI:
    app = FastAPI(title="kost-ml")
    app.state.settings = settings
    app.state.gemini = gemini if gemini is not None else GeminiNotConnected()
    return app
