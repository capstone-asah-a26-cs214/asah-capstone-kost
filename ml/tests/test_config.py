"""Configuration rules of kost-ml (requirements.md 2.3, 2.4, 14.16)."""

from __future__ import annotations

import pytest

from app.config import (
    DEFAULT_GEMINI_THINKING_LEVEL,
    DEFAULT_GEMINI_TIMEOUT_SECONDS,
    ConfigError,
    load_settings,
)

MARKERS = {
    "GOOGLE_CLOUD_PROJECT": "penanda-proyek-7f3a",
    "GOOGLE_CLOUD_LOCATION": "penanda-lokasi-7f3a",
    "PORT": "47123",
}


def test_reads_all_variables() -> None:
    settings = load_settings(
        {
            "GEMINI_MODEL": " gemini-test ",
            "GEMINI_TIMEOUT_SECONDS": "7.5",
            "GOOGLE_CLOUD_PROJECT": "proyek",
            "GOOGLE_CLOUD_LOCATION": "asia-southeast2",
            "GEMINI_THINKING_LEVEL": " low ",
        }
    )
    assert settings.gemini_model == "gemini-test"
    assert settings.gemini_timeout_seconds == 7.5
    assert settings.google_cloud_project == "proyek"
    assert settings.google_cloud_location == "asia-southeast2"
    assert settings.gemini_thinking_level == "LOW"


def test_accepts_gemini_35_flash_lite_with_low_thinking_on_global() -> None:
    settings = load_settings(
        {
            "GEMINI_MODEL": "gemini-3.5-flash-lite",
            "GEMINI_THINKING_LEVEL": "low",
            "GOOGLE_CLOUD_LOCATION": "global",
            "GEMINI_TIMEOUT_SECONDS": "15",
        }
    )
    assert settings.gemini_model == "gemini-3.5-flash-lite"
    assert settings.gemini_thinking_level == "LOW"
    assert settings.google_cloud_location == "global"
    assert settings.gemini_timeout_seconds == 15.0


def test_optional_variables_may_be_empty() -> None:
    settings = load_settings(
        {
            "GEMINI_MODEL": "gemini-test",
            "GOOGLE_CLOUD_PROJECT": "",
            "GEMINI_TIMEOUT_SECONDS": "  ",
            "GEMINI_THINKING_LEVEL": "",
        }
    )
    assert settings.google_cloud_project is None
    assert settings.google_cloud_location is None
    assert settings.gemini_timeout_seconds == DEFAULT_GEMINI_TIMEOUT_SECONDS
    assert settings.gemini_thinking_level == DEFAULT_GEMINI_THINKING_LEVEL
    assert settings.embedding_model is None
    assert settings.embedding_location is None


def test_reads_embedding_model_and_its_own_location() -> None:
    """chatbot-rag R2.1: embeddings keep their own location; Gemini keeps GOOGLE_CLOUD_LOCATION."""
    settings = load_settings(
        {
            "GEMINI_MODEL": "gemini-test",
            "GOOGLE_CLOUD_LOCATION": "global",
            "EMBEDDING_MODEL": " gemini-embedding-001 ",
            "EMBEDDING_LOCATION": " asia-southeast1 ",
        }
    )
    assert settings.google_cloud_location == "global"
    assert settings.embedding_model == "gemini-embedding-001"
    assert settings.embedding_location == "asia-southeast1"


def test_invalid_thinking_level_is_rejected_without_echoing_value() -> None:
    with pytest.raises(ConfigError) as caught:
        load_settings({"GEMINI_MODEL": "gemini-test", "GEMINI_THINKING_LEVEL": "penanda-level-7f3a"})
    assert caught.value.variables == ("GEMINI_THINKING_LEVEL",)
    assert "GEMINI_THINKING_LEVEL" in str(caught.value)
    assert "penanda-level-7f3a" not in str(caught.value)


def test_default_gemini_timeout_is_10_seconds() -> None:
    assert DEFAULT_GEMINI_TIMEOUT_SECONDS == 10
    assert load_settings({"GEMINI_MODEL": "gemini-test"}).gemini_timeout_seconds == 10


@pytest.mark.parametrize("env", [{}, {"GEMINI_MODEL": ""}, {"GEMINI_MODEL": "   "}, {"GEMINI_MODEL": "\t\n"}])
def test_gemini_model_is_required(env: dict[str, str]) -> None:
    with pytest.raises(ConfigError) as caught:
        load_settings({**env, **MARKERS, "GEMINI_TIMEOUT_SECONDS": "9"})
    assert caught.value.variables == ("GEMINI_MODEL",)
    message = str(caught.value)
    assert "GEMINI_MODEL" in message
    for value in [*MARKERS.values(), "9"]:
        assert value not in message


@pytest.mark.parametrize("value", ["0", "-1", "abc", "3601", "1e3", "10s", "nan"])
def test_gemini_timeout_must_be_a_positive_number(value: str) -> None:
    with pytest.raises(ConfigError) as caught:
        load_settings({"GEMINI_MODEL": "gemini-test", "GEMINI_TIMEOUT_SECONDS": value})
    assert caught.value.variables == ("GEMINI_TIMEOUT_SECONDS",)
    assert "GEMINI_TIMEOUT_SECONDS" in str(caught.value)


def test_an_invalid_timeout_value_is_not_shown() -> None:
    with pytest.raises(ConfigError) as caught:
        load_settings({"GEMINI_MODEL": "gemini-test", "GEMINI_TIMEOUT_SECONDS": "penanda-waktu-7f3a"})
    assert "penanda-waktu-7f3a" not in str(caught.value)


def test_both_problems_are_named_together() -> None:
    with pytest.raises(ConfigError) as caught:
        load_settings({"GEMINI_TIMEOUT_SECONDS": "abc"})
    assert caught.value.variables == ("GEMINI_MODEL", "GEMINI_TIMEOUT_SECONDS")


def test_the_model_name_is_not_in_any_message() -> None:
    with pytest.raises(ConfigError) as caught:
        load_settings({"GEMINI_MODEL": "penanda-model-7f3a", "GEMINI_TIMEOUT_SECONDS": "abc"})
    assert "penanda-model-7f3a" not in str(caught.value)
