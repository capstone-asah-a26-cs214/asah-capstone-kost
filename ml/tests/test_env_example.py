"""ml/.env.example lists every kost-ml variable with local values only (requirements.md 2.1)."""

from __future__ import annotations

from app.config import OPTIONAL_VARIABLES, REQUIRED_VARIABLES
from tests.support.server import ML_ROOT

EXPECTED = [
    "GEMINI_MODEL",
    "PORT",
    "GOOGLE_CLOUD_PROJECT",
    "GOOGLE_CLOUD_LOCATION",
    "GEMINI_TIMEOUT_SECONDS",
    "GEMINI_THINKING_LEVEL",
    # chatbot-rag (3 December 2026): optional; empty turns retrieval off.
    "EMBEDDING_MODEL",
    # chatbot-rag (owner decision, 3 December 2026): embedding location, separate from Gemini's.
    "EMBEDDING_LOCATION",
]


def entries() -> list[tuple[str, str]]:
    text = (ML_ROOT / ".env.example").read_text("utf-8")
    result = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, _, value = line.partition("=")
        result.append((name, value))
    return result


def test_lists_the_variables_of_requirement_2() -> None:
    assert sorted(name for name, _ in entries()) == sorted(EXPECTED)
    assert sorted([*REQUIRED_VARIABLES, *OPTIONAL_VARIABLES]) == sorted(EXPECTED)


def test_holds_only_example_values() -> None:
    # Owner, 22 November 2026: an example model name, which is not a secret;
    # every other variable stays empty, so the defaults apply.
    assert dict(entries()) == {
        "GEMINI_MODEL": "gemini-2.5-flash",
        "PORT": "",
        "GOOGLE_CLOUD_PROJECT": "",
        "GOOGLE_CLOUD_LOCATION": "",
        "GEMINI_TIMEOUT_SECONDS": "",
        "GEMINI_THINKING_LEVEL": "",
        "EMBEDDING_MODEL": "",
        "EMBEDDING_LOCATION": "",
    }
