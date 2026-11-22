"""Writes the OpenAPI schema of kost-ml to docs/openapi.json.

Run from the ml folder: `python -m app.export_openapi`
(requirements.md 19.5, docs/api-contract.md 4.5).

The app is built with fixed settings, so the command reads no environment,
needs no Google credentials, and never calls Gemini: the schema does not
depend on settings. app.main is not imported, because it checks the
environment.

The output is the same bytes on every run and every system: JSON with an
indent of 2 and sorted keys, UTF-8 without escaping, LF line ends, and one
newline at the end. The file is written as bytes, so no line-end translation
happens. .gitattributes keeps it LF in every checkout.
"""

from __future__ import annotations

import argparse
import json
from collections.abc import Sequence
from pathlib import Path

from fastapi import FastAPI

from app.application import create_app
from app.config import DEFAULT_GEMINI_TIMEOUT_SECONDS, Settings

ML_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = ML_ROOT.parent / "docs" / "openapi.json"

EXPORT_SETTINGS = Settings(
    gemini_model="openapi-export",
    gemini_timeout_seconds=DEFAULT_GEMINI_TIMEOUT_SECONDS,
    google_cloud_project=None,
    google_cloud_location=None,
)


def build_export_app() -> FastAPI:
    return create_app(EXPORT_SETTINGS)


def render_openapi(app: FastAPI) -> bytes:
    text = json.dumps(app.openapi(), indent=2, ensure_ascii=False, sort_keys=True)
    return (text + "\n").encode("utf-8")


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.export_openapi", description=__doc__.splitlines()[0])
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="where to write (default: docs/openapi.json)")
    args = parser.parse_args(argv)
    output: Path = args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(render_openapi(build_export_app()))
    print(f"Wrote {output}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
