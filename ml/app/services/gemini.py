"""The interface kost-ml uses to reach Gemini.

Only kost-ml talks to Gemini. The real client arrives with spec
model-service-chatbot, once its package is approved. Until then the service
uses GeminiNotConnected, which needs no Google package and no credentials.
Tests pass their own stand-in that follows the same interface.
"""

from __future__ import annotations

from typing import Protocol


class GeminiUnavailable(Exception):
    """Gemini cannot answer: not connected, timed out, out of quota, or failed."""


class Gemini(Protocol):
    def generate(self, prompt: str, *, timeout_seconds: float) -> str: ...


class GeminiNotConnected:
    """Used until a real client exists. Every call fails with GeminiUnavailable."""

    def generate(self, prompt: str, *, timeout_seconds: float) -> str:
        raise GeminiUnavailable("Gemini is not connected.")
