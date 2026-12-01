"""The interface kost-ml uses to reach Gemini in Vertex AI (spec 11, R3).

Only kost-ml talks to Gemini. VertexAIGemini uses the official google-genai
package in Vertex AI mode with Application Default Credentials (Cloud Run
service account, no API key). Imports of google.genai stay lazy inside
generate() so startup, GET /health, POST /classify, and export_openapi never
load Google libraries or touch credentials/network. Tests pass a FakeGemini
stand-in following the same Protocol.
"""

from __future__ import annotations

from typing import Protocol


class GeminiUnavailable(Exception):
    """Gemini cannot answer: not connected, timed out, out of quota, or failed."""


class GeminiTimeoutError(GeminiUnavailable):
    """Gemini did not answer before GEMINI_TIMEOUT_SECONDS."""


class GeminiQuotaExhaustedError(GeminiUnavailable):
    """Gemini provider refused the call due to quota or rate limits (429 / RESOURCE_EXHAUSTED)."""


class GeminiProviderError(GeminiUnavailable):
    """Gemini provider failed or returned an unusable response."""


class Gemini(Protocol):
    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
    ) -> str: ...


class GeminiNotConnected:
    """Used when Vertex AI project/location is unset. Every call fails with GeminiProviderError."""

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
    ) -> str:
        raise GeminiProviderError("Gemini is not connected.")


class VertexAIGemini:
    """Official google-genai client in Vertex AI mode using ADC / service account (no API key)."""

    def __init__(
        self,
        *,
        model: str,
        project: str | None,
        location: str | None,
    ) -> None:
        self.model = model
        self.project = (project or "").strip() or None
        self.location = (location or "").strip() or None

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
    ) -> str:
        if not self.project or not self.location:
            raise GeminiProviderError("Vertex AI project or location is not configured.")

        # Lazy import keeps startup, /health, /classify, and OpenAPI export free of Google SDK calls.
        from google import genai
        from google.genai import errors, types

        timeout_ms = max(1_000, int(round(timeout_seconds * 1_000)))
        try:
            client = genai.Client(
                vertexai=True,
                project=self.project,
                location=self.location,
                http_options=types.HttpOptions(timeout=timeout_ms),
            )
            config = types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.2,
                max_output_tokens=300,
            )
            response = client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=config,
            )
        except TimeoutError as exc:
            raise GeminiTimeoutError("Gemini request timed out.") from exc
        except errors.APIError as exc:
            code = getattr(exc, "code", None)
            status = str(getattr(exc, "status", "") or "").upper()
            if code in (408, 504) or "DEADLINE" in status or "TIMEOUT" in status:
                raise GeminiTimeoutError("Gemini API deadline exceeded.") from exc
            if code == 429 or "RESOURCE_EXHAUSTED" in status:
                raise GeminiQuotaExhaustedError("Gemini quota exhausted.") from exc
            raise GeminiProviderError("Gemini API returned an error.") from exc
        except Exception as exc:  # noqa: BLE001 - map SDK/network/auth errors cleanly without leaking prompt
            name = type(exc).__name__.lower()
            if "timeout" in name:
                raise GeminiTimeoutError("Gemini transport timed out.") from exc
            raise GeminiProviderError("Gemini provider call failed.") from exc

        text = getattr(response, "text", None)
        if not isinstance(text, str) or not text.strip():
            raise GeminiProviderError("Gemini returned empty output.")
        return text.strip()
