"""What goes into the kost-ml image holds no key, token, credential, or
Secret Manager reference (task 57; requirement 2.9).

Docker is not installed, so the image itself is not built here. The files
checked are those of the ml folder that ml/.dockerignore lets into the build
context, which bounds what the Dockerfile can copy. The image built by Cloud
Build is checked in spec 12 [belum terverifikasi].

The patterns are those of web/tests/helpers/secret-scan.ts, written again in
Python and built from pieces so this file does not match itself. A finding
is a file and a kind, never the text found.
"""

from __future__ import annotations

import os
import re
from pathlib import Path

from tests.support.dockerfile import ignored
from tests.support.server import ML_ROOT

DASHES = "-----"
TEXT_PATTERNS = [
    (
        "pem-private-key",
        re.compile(DASHES + r"BEGIN (?:[A-Z]+ )?" + "PRIVATE" + " KEY" + DASHES + r"(?:[A-Za-z0-9+/=]|\\n|\r?\n){64,}"),
    ),
    (
        "service-account-json",
        re.compile(r'"type"\s*:\s*"' + "service" + r'_account"|"' + "private" + r'_key"\s*:\s*"' + DASHES + "BEGIN"),
    ),
    ("google-api-key", re.compile("AI" + r"za[0-9A-Za-z_\-]{35}")),
    ("oauth-token", re.compile("ya" + r"29\.[0-9A-Za-z_\-]{20,}")),
    ("oauth-client-secret", re.compile("GOC" + r"SPX-[0-9A-Za-z_\-]{20,}")),
    (
        "secret-manager",
        re.compile(
            "|".join(
                [
                    "secret" + r"manager\.googleapis\.com",
                    "@google-cloud/" + "secret-manager",
                    r"google\.cloud\." + "secretmanager",
                    "google-cloud-" + "secret-manager",
                    "--set-" + "secrets",
                    "--update-" + "secrets",
                    r"projects/[^/\s\"']+/" + "secrets/",
                ]
            ),
            re.I,
        ),
    ),
]
KEY_FILE_NAME = re.compile(
    "|".join(
        [
            r"\.pem$",
            r"\.key$",
            r"-key\.json$",
            "^service" + r"-account.*\.json$",
            "^credent" + r"ials.*\.json$",
            "^application_default_" + r"credentials\.json$",
        ]
    ),
    re.I,
)


def scan_text(name: str, text: str) -> list[tuple[str, str]]:
    return [(name, kind) for kind, pattern in TEXT_PATTERNS if pattern.search(text)]


def scan_file_name(name: str) -> list[tuple[str, str]]:
    return [(name, "key-file-name")] if KEY_FILE_NAME.search(name.rsplit("/", 1)[-1]) else []


def image_context_files() -> list[str]:
    """Files of ml that .dockerignore lets into the build context."""
    found = []
    for directory, _, names in os.walk(ML_ROOT):
        for name in names:
            relative = (Path(directory) / name).relative_to(ML_ROOT).as_posix()
            if not ignored(relative):
                found.append(relative)
    return sorted(found)


def test_the_scanner_finds_made_up_values() -> None:
    pem = DASHES + "BEGIN " + "PRIVATE" + " KEY" + DASHES + "\n" + "QUJD" * 20 + "\n"
    assert scan_text("a", pem) == [("a", "pem-private-key")]
    assert scan_text("a", "AI" + "za" + "x" * 35) == [("a", "google-api-key")]
    assert scan_text("a", "https://" + "secret" + "manager.googleapis.com/v1") == [("a", "secret-manager")]
    assert scan_text("a", "const header = '" + DASHES + "BEGIN " + "PRIVATE" + " KEY" + DASHES + "'") == []
    assert scan_text("a", "GEMINI_MODEL=\n") == []
    assert scan_file_name("app/" + "service" + "-account-uji.json") == [("app/" + "service" + "-account-uji.json", "key-file-name")]
    assert scan_file_name("app/uvicorn_log.json") == []


def test_reads_the_build_context() -> None:
    files = image_context_files()
    assert "app/main.py" in files
    assert "app/uvicorn_log.json" in files
    assert "requirements.txt" in files
    assert not any(name.startswith((".venv/", "tests/")) for name in files)


def test_the_image_files_hold_no_secret() -> None:
    findings = []
    for name in image_context_files():
        findings.extend(scan_file_name(name))
        findings.extend(scan_text(name, (ML_ROOT / name).read_bytes().decode("latin-1")))
    assert findings == []
