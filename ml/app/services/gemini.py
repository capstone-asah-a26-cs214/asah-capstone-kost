"""The interface kost-ml uses to reach Gemini in Vertex AI (spec 11, R3).

Only kost-ml talks to Gemini. VertexAIGemini uses the official google-genai
package in Vertex AI mode with Application Default Credentials (Cloud Run
service account, no API key). Imports of google.genai stay lazy inside
generate() so startup, GET /health, POST /classify, and export_openapi never
load Google libraries or touch credentials/network. Tests pass a FakeGemini
stand-in following the same Protocol.
"""

from __future__ import annotations

from typing import Any, Protocol

from app.log import get_logger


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
        response_schema: dict[str, Any] | None = None,
    ) -> str: ...


class GeminiNotConnected:
    """Used when Vertex AI project/location is unset. Every call fails with GeminiProviderError."""

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
        response_schema: dict[str, Any] | None = None,
    ) -> str:
        raise GeminiProviderError("Gemini is not connected.")


def build_generate_content_config(
    types_module: Any,
    *,
    system_instruction: str | None,
    thinking_level: str | None,
    response_schema: dict[str, Any] | None = None,
) -> Any:
    """Build GenerateContentConfig, attaching thinking_config only if supported by the installed SDK.

    With `response_schema` the reply is JSON that follows the schema (chatbot-conversation R11.1).
    """
    structured: dict[str, Any] = {}
    if response_schema is not None:
        structured = {"response_mime_type": "application/json", "response_schema": response_schema}
    thinking_config: Any = None
    if thinking_level:
        thinking_config_cls = getattr(types_module, "ThinkingConfig", None)
        gcc_fields = getattr(types_module.GenerateContentConfig, "model_fields", {})
        tc_fields = getattr(thinking_config_cls, "model_fields", {}) if thinking_config_cls is not None else {}
        if (
            thinking_config_cls is not None
            and "thinking_config" in gcc_fields
            and "thinking_level" in tc_fields
        ):
            level_value: Any = thinking_level
            thinking_level_enum = getattr(types_module, "ThinkingLevel", None)
            if thinking_level_enum is not None and hasattr(thinking_level_enum, thinking_level):
                level_value = getattr(thinking_level_enum, thinking_level)
            thinking_config = thinking_config_cls(thinking_level=level_value)
        else:
            get_logger().warning("Installed google-genai SDK does not support thinking_level; using model default.")
    if thinking_config is not None:
        return types_module.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.2,
            max_output_tokens=2048,
            thinking_config=thinking_config,
            **structured,
        )
    return types_module.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=0.2,
        max_output_tokens=2048,
        **structured,
    )


def _log_usage_metadata(response: Any) -> None:
    """Log integer usage counts only (never message/reply text or PII)."""
    usage = getattr(response, "usage_metadata", None)
    if usage is None:
        return
    try:
        in_count = usage.prompt_token_count
    except AttributeError:
        in_count = None
    try:
        out_count = usage.candidates_token_count
    except AttributeError:
        out_count = None
    try:
        think_count = usage.thoughts_token_count
    except AttributeError:
        think_count = None
    get_logger().info("Gemini usage (in=%s, out=%s, think=%s).", in_count, out_count, think_count)


class VertexAIGemini:
    """Official google-genai client in Vertex AI mode using ADC / service account (no API key)."""

    def __init__(
        self,
        *,
        model: str,
        project: str | None,
        location: str | None,
        thinking_level: str | None = None,
    ) -> None:
        self.model = model
        self.project = (project or "").strip() or None
        self.location = (location or "").strip() or None
        self.thinking_level = (thinking_level or "").strip().upper() or None

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
        response_schema: dict[str, Any] | None = None,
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
            config = build_generate_content_config(
                types,
                system_instruction=system_instruction,
                thinking_level=self.thinking_level,
                response_schema=response_schema,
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

        _log_usage_metadata(response)
        text = getattr(response, "text", None)
        if not isinstance(text, str) or not text.strip():
            raise GeminiProviderError("Gemini returned empty output.")
        return text.strip()
