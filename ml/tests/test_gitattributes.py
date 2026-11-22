"""The files that must keep LF line endings in every clone (tasks 53 and 54;
owner's decision, 22 November 2026).

git itself evaluates .gitattributes here (git check-attr), so a rule that is
written but does not apply, for example because of a typo in the path, fails
the test as well.
"""

from __future__ import annotations

import subprocess

from tests.support.server import ML_ROOT

REPO_ROOT = ML_ROOT.parent

LF_FILES = [
    "docs/openapi.json",
    "web/Dockerfile",
    "ml/Dockerfile",
    "web/.dockerignore",
    "ml/.dockerignore",
    "web/.gcloudignore",
    "ml/.gcloudignore",
]


def attributes(paths: list[str]) -> dict[str, dict[str, str]]:
    result = subprocess.run(
        ["git", "check-attr", "text", "eol", "--", *paths],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    found: dict[str, dict[str, str]] = {}
    for line in result.stdout.splitlines():
        path, name, value = (part.strip() for part in line.rsplit(":", 2))
        found.setdefault(path, {})[name] = value
    return found


def test_each_file_is_text_with_lf() -> None:
    found = attributes(LF_FILES)
    assert found == {path: {"text": "set", "eol": "lf"} for path in LF_FILES}


def test_other_files_get_no_rule() -> None:
    # The repo was not renormalised as a whole: an ordinary file has no rule.
    found = attributes(["ml/app/main.py", "web/package.json"])
    assert found == {
        "ml/app/main.py": {"text": "unspecified", "eol": "unspecified"},
        "web/package.json": {"text": "unspecified", "eol": "unspecified"},
    }


def test_each_file_exists() -> None:
    for path in LF_FILES:
        assert (REPO_ROOT / path).is_file(), path
