"""ml/.env.example lists every kost-ml variable without values (requirements.md 2.1)."""

from __future__ import annotations

from app.config import OPTIONAL_VARIABLES, REQUIRED_VARIABLES
from tests.support.server import ML_ROOT

EXPECTED = ["GEMINI_MODEL", "PORT", "GOOGLE_CLOUD_PROJECT", "GOOGLE_CLOUD_LOCATION", "GEMINI_TIMEOUT_SECONDS"]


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


def test_has_no_values() -> None:
    assert [name for name, value in entries() if value.strip()] == []
