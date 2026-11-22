"""Shared fixtures. No test needs Google credentials: Gemini is a stand-in."""

from __future__ import annotations

import pytest

from app.config import Settings
from tests.support.fakes import TEST_SETTINGS, FakeGemini


@pytest.fixture
def settings() -> Settings:
    return TEST_SETTINGS


@pytest.fixture
def fake_gemini() -> FakeGemini:
    return FakeGemini()
