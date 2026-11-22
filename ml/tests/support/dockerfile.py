"""Reads ml/Dockerfile and ml/.dockerignore for the task 54 tests.

Docker is not installed on the PC, so these helpers stand in for what the
build would read: instructions with line continuations joined, the CMD
script, and a small matcher with Docker's .dockerignore rules.
"""

from __future__ import annotations

import json
import re
import shlex
from functools import lru_cache

from tests.support.server import ML_ROOT

DOCKERFILE = ML_ROOT / "Dockerfile"
DOCKERIGNORE = ML_ROOT / ".dockerignore"


def instructions() -> list[str]:
    """Dockerfile instructions, with `\\` continuations joined and comments dropped."""
    text = DOCKERFILE.read_text("utf-8")
    joined = re.sub(r"\\\r?\n\s*", " ", text)
    return [line.strip() for line in joined.splitlines() if line.strip() and not line.strip().startswith("#")]


def keyword(instruction: str) -> str:
    return instruction.split(None, 1)[0].upper()


def argument(instruction: str) -> str:
    return instruction.split(None, 1)[1]


def cmd_array() -> list[str]:
    commands = [line for line in instructions() if keyword(line) == "CMD"]
    assert len(commands) == 1, commands
    value = json.loads(argument(commands[0]))
    assert isinstance(value, list) and all(isinstance(item, str) for item in value)
    return value


def cmd_script() -> str:
    """The script that `sh -c` runs in the image."""
    array = cmd_array()
    assert array[:2] == ["sh", "-c"] and len(array) == 3, array
    return array[2]


def cmd_words() -> list[str]:
    """The script split the way sh splits it; "$PORT" stays as the word $PORT."""
    return shlex.split(cmd_script())


def ignore_patterns() -> list[str]:
    lines = DOCKERIGNORE.read_text("utf-8").splitlines()
    return [line.strip() for line in lines if line.strip() and not line.strip().startswith("#")]


@lru_cache(maxsize=None)
def _pattern_regex(pattern: str) -> re.Pattern[str]:
    pattern = pattern.strip("/")
    out = ""
    i = 0
    while i < len(pattern):
        if pattern.startswith("**/", i):
            out += "(?:.*/)?"
            i += 3
        elif pattern.startswith("**", i):
            out += ".*"
            i += 2
        elif pattern[i] == "*":
            out += "[^/]*"
            i += 1
        elif pattern[i] == "?":
            out += "[^/]"
            i += 1
        else:
            out += re.escape(pattern[i])
            i += 1
    return re.compile(out)


def _matches(pattern: str, path: str) -> bool:
    # A pattern that matches a folder also leaves out everything inside it.
    parts = path.split("/")
    regex = _pattern_regex(pattern)
    return any(regex.fullmatch("/".join(parts[:n])) for n in range(1, len(parts) + 1))


def ignored(path: str) -> bool:
    """Whether the build context leaves out path (relative to ml, with /)."""
    result = False
    for pattern in ignore_patterns():
        if pattern.startswith("!"):
            if _matches(pattern[1:], path):
                result = False
        elif _matches(pattern, path):
            result = True
    return result
