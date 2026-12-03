"""Pinned dependencies of kost-ml (owner's rules of 22 November 2026;
scikit-learn approved 1 December 2026 for spec 10; google-genai and its
transitive runtime dependencies approved 1 December 2026 for spec 11;
pandas and its transitive dependencies approved 2 December 2026 in
requirements.txt for POST /predict-price inference in price-prediction Phase 2).
"""

from __future__ import annotations

import re

from tests.support.server import ML_ROOT

PIN = re.compile(r"^(?P<name>[A-Za-z0-9][A-Za-z0-9._-]*)==(?P<version>[0-9][0-9A-Za-z.]*)(\s*;\s*(?P<marker>[^#]+?))?\s*(#.*)?$")
# Approved Google runtime packages (spec 11, owner approval 1 December 2026):
# google-genai (Vertex AI mode via ADC) and its transitive dependency google-auth.
# Approved runtime data package (price-prediction Phase 2, owner approval 2 December 2026):
# pandas (with python-dateutil and tzdata) for POST /predict-price DataFrame inference.
# All other Google Cloud / legacy Gemini / Firestore / Storage / OTel exporter
# packages remain blocked.
ALLOWED_GOOGLE_PACKAGES = {"google-genai", "google-auth"}
ALLOWED_RUNTIME_DATA_PACKAGES = {"pandas"}
FORBIDDEN = re.compile(
    r"^(google|vertexai|firebase-admin|pandas|opentelemetry-sdk|opentelemetry-exporter)",
    re.I,
)


def lines(name: str) -> list[str]:
    text = (ML_ROOT / name).read_text("utf-8")
    return [line.strip() for line in text.splitlines() if line.strip() and not line.strip().startswith("#")]


def packages(name: str) -> dict[str, str]:
    found: dict[str, str] = {}
    for line in lines(name):
        if line.startswith("-r "):
            continue
        match = PIN.match(line)
        assert match, f"{name}: not pinned with ==: {line}"
        found[match["name"].lower().replace("_", "-")] = match["version"]
    return found


def test_runtime_file_pins_every_package() -> None:
    runtime = packages("requirements.txt")
    assert {
        "fastapi",
        "uvicorn",
        "pydantic",
        "opentelemetry-api",
        "scikit-learn",
        "numpy",
        "scipy",
        "joblib",
        "pandas",
        "python-dateutil",
        "tzdata",
        "cloudpickle",
        "narwhals",
        "threadpoolctl",
        "google-genai",
        "google-auth",
        "httpx2",
        "httpcore2",
        "requests",
        "tenacity",
        "websockets",
        "distro",
        "sniffio",
        "certifi",
        # chatbot-rag (owner approval 3 December 2026): in-process FAISS index.
        "faiss-cpu",
        "packaging",
    } <= runtime.keys()
    assert not [line for line in lines("requirements.txt") if line.startswith("-")]


def test_dev_file_starts_from_the_runtime_file() -> None:
    dev_lines = lines("requirements-dev.txt")
    assert dev_lines[0] == "-r requirements.txt"
    assert [line for line in dev_lines if line.startswith("-")] == ["-r requirements.txt"]
    dev = packages("requirements-dev.txt")
    assert {"pytest", "httpx"} <= dev.keys()
    assert not dev.keys() & packages("requirements.txt").keys()


def test_test_tools_are_not_runtime_packages() -> None:
    runtime = packages("requirements.txt")
    for name in [
        "pytest",
        "httpx",
        "httpcore",
        "iniconfig",
        "pluggy",
        "pygments",
        "colorama",
        "matplotlib",
    ]:
        assert name not in runtime


def test_colorama_only_on_windows() -> None:
    [line] = [line for line in lines("requirements-dev.txt") if line.lower().startswith("colorama")]
    match = PIN.match(line)
    assert match and match["marker"] == 'sys_platform == "win32"'


def test_no_forbidden_packages() -> None:
    for name in ["requirements.txt", "requirements-dev.txt"]:
        for package in packages(name):
            if package in ALLOWED_GOOGLE_PACKAGES:
                continue
            if name == "requirements.txt" and package in ALLOWED_RUNTIME_DATA_PACKAGES:
                continue
            assert not FORBIDDEN.match(package), f"{name}: {package} needs the owner's approval"
    assert "pandas" in packages("requirements.txt")
    assert "pandas" not in packages("requirements-dev.txt")
