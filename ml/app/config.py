"""Configuration of kost-ml, read from environment variables at start.

Variables follow requirements.md 2 and ml/.env.example. Error messages name
variables only and never contain a variable's value.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass

REQUIRED_VARIABLES = ("GEMINI_MODEL",)
OPTIONAL_VARIABLES = (
    "PORT",
    "GOOGLE_CLOUD_PROJECT",
    "GOOGLE_CLOUD_LOCATION",
    "GEMINI_TIMEOUT_SECONDS",
    "GEMINI_THINKING_LEVEL",
    # chatbot-rag R2.1: Vertex AI embedding model. Empty turns retrieval off.
    "EMBEDDING_MODEL",
    # chatbot-rag R2.1 (owner decision, 3 December 2026): Vertex AI location for embeddings,
    # separate from GOOGLE_CLOUD_LOCATION because the global endpoint refused the model (404).
    "EMBEDDING_LOCATION",
)

# design.md "Dasar deploy" (T14): 10 seconds, not yet measured.
DEFAULT_GEMINI_TIMEOUT_SECONDS = 10.0
MAX_GEMINI_TIMEOUT_SECONDS = 3600.0

# Lowest supported thinking level for Gemini 4 Hydrogen (MINIMAL returns HTTP 400 on Gemini 4).
VALID_GEMINI_THINKING_LEVELS = ("MINIMAL", "LOW", "MEDIUM", "HIGH", "XHIGH")
DEFAULT_GEMINI_THINKING_LEVEL = "LOW"

_NUMBER = re.compile(r"^-?\d+(\.\d+)?$")


class ConfigError(Exception):
    """A required variable is empty, or a variable has a value that is not valid."""

    def __init__(self, message: str, variables: tuple[str, ...]) -> None:
        super().__init__(message)
        self.variables = variables


@dataclass(frozen=True)
class Settings:
    gemini_model: str
    gemini_timeout_seconds: float
    google_cloud_project: str | None
    google_cloud_location: str | None
    gemini_thinking_level: str | None = DEFAULT_GEMINI_THINKING_LEVEL
    embedding_model: str | None = None
    embedding_location: str | None = None


def _read(env: Mapping[str, str], name: str) -> str | None:
    value = (env.get(name) or "").strip()
    return value or None


def _parse_timeout(value: str) -> float | None:
    if not _NUMBER.match(value):
        return None
    parsed = float(value)
    return parsed if 0 < parsed <= MAX_GEMINI_TIMEOUT_SECONDS else None


def _parse_thinking_level(value: str) -> str | None:
    upper = value.upper()
    return upper if upper in VALID_GEMINI_THINKING_LEVELS else None


def load_settings(env: Mapping[str, str]) -> Settings:
    missing = [name for name in REQUIRED_VARIABLES if _read(env, name) is None]

    invalid: list[tuple[str, str]] = []
    timeout_raw = _read(env, "GEMINI_TIMEOUT_SECONDS")
    timeout = None if timeout_raw is None else _parse_timeout(timeout_raw)
    if timeout_raw is not None and timeout is None:
        invalid.append(("GEMINI_TIMEOUT_SECONDS", "harus angka lebih dari 0 dan paling besar 3600"))

    thinking_raw = _read(env, "GEMINI_THINKING_LEVEL")
    thinking_level = None if thinking_raw is None else _parse_thinking_level(thinking_raw)
    if thinking_raw is not None and thinking_level is None:
        invalid.append(("GEMINI_THINKING_LEVEL", "harus salah satu dari minimal, low, medium, high, atau xhigh"))

    if missing or invalid:
        parts: list[str] = []
        if missing:
            parts.append(f"Variabel wajib belum diisi: {', '.join(missing)}.")
        if invalid:
            described = "; ".join(f"{name} ({rule})" for name, rule in invalid)
            parts.append(f"Nilai variabel tidak sah: {described}.")
        parts.append("Lihat ml/.env.example untuk daftar variabel.")
        raise ConfigError(" ".join(parts), (*missing, *(name for name, _ in invalid)))

    return Settings(
        gemini_model=_read(env, "GEMINI_MODEL") or "",
        gemini_timeout_seconds=timeout if timeout is not None else DEFAULT_GEMINI_TIMEOUT_SECONDS,
        google_cloud_project=_read(env, "GOOGLE_CLOUD_PROJECT"),
        google_cloud_location=_read(env, "GOOGLE_CLOUD_LOCATION"),
        gemini_thinking_level=thinking_level if thinking_level is not None else DEFAULT_GEMINI_THINKING_LEVEL,
        embedding_model=_read(env, "EMBEDDING_MODEL"),
        embedding_location=_read(env, "EMBEDDING_LOCATION"),
    )
