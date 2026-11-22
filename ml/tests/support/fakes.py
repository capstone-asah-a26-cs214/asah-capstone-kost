"""Home-made stand-ins used by tests. No Google package is involved."""

from __future__ import annotations

from app.config import Settings
from app.services.gemini import GeminiUnavailable

TEST_SETTINGS = Settings(
    gemini_model="gemini-test",
    gemini_timeout_seconds=10.0,
    google_cloud_project=None,
    google_cloud_location=None,
)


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
