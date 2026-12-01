"""Home-made stand-ins used by tests. No Google package is involved."""

from __future__ import annotations

import time
from typing import Literal

from app.config import Settings
from app.services.gemini import (
    GeminiProviderError,
    GeminiQuotaExhaustedError,
    GeminiTimeoutError,
    GeminiUnavailable,
)

TEST_SETTINGS = Settings(
    gemini_model="gemini-test",
    gemini_timeout_seconds=10.0,
    google_cloud_project=None,
    google_cloud_location=None,
)


class FakeGemini:
    """Stand-in for Gemini that counts calls and answers or fails on request."""

    def __init__(
        self,
        reply: str = "jawaban tiruan",
        fail: bool = False,
        *,
        fail_mode: Literal["none", "timeout", "quota_exhausted", "provider_error"] = "none",
        delay_seconds: float = 0.0,
    ) -> None:
        self.reply = reply
        self.fail = fail
        self.fail_mode = fail_mode
        self.delay_seconds = delay_seconds
        self.calls: list[str] = []
        self.system_instructions: list[str | None] = []

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
    ) -> str:
        self.calls.append(prompt)
        self.system_instructions.append(system_instruction)
        if self.delay_seconds > 0:
            time.sleep(self.delay_seconds)
        if self.fail_mode == "timeout":
            raise GeminiTimeoutError("stand-in timeout")
        if self.fail_mode == "quota_exhausted":
            raise GeminiQuotaExhaustedError("stand-in quota exhausted")
        if self.fail_mode == "provider_error":
            raise GeminiProviderError("stand-in provider error")
        if self.fail:
            raise GeminiUnavailable("stand-in failure")
        return self.reply
