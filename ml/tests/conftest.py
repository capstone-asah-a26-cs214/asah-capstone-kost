"""Shared fixtures. No test needs Google credentials: Gemini is a stand-in."""

from __future__ import annotations

import pytest

from app.config import Settings
from app.services.gemini import GeminiUnavailable


class FakeGemini:
    """Stand-in for Gemini that counts calls and answers or fails on request."""

    def __init__(self, reply: str = "jawaban tiruan", fail: bool = False) -> None:
        self.reply = reply
        self.fail = fail
        self.calls: list[str] = []

    def generate(self, prompt: str, *, timeout_seconds: float) -> str:
        self.calls.append(prompt)
        if self.fail:
            raise GeminiUnavailable("stand-in failure")
        return self.reply


@pytest.fixture
def settings() -> Settings:
    return Settings(
        gemini_model="gemini-test",
        gemini_timeout_seconds=10.0,
        google_cloud_project=None,
        google_cloud_location=None,
    )


@pytest.fixture
def fake_gemini() -> FakeGemini:
    return FakeGemini()
