"""Entry point for uvicorn: `uvicorn app.main:app`.

The environment is checked when this module is imported, before the server
accepts any request. A missing GEMINI_MODEL stops the process with exit code 1
and a message that names the variable only (requirements.md 2.3).
"""

from __future__ import annotations

import os
import sys

from fastapi import FastAPI

from app.application import create_app
from app.config import ConfigError, load_settings


def _app_from_environment() -> FastAPI:
    try:
        settings = load_settings(os.environ)
    except ConfigError as error:
        print(str(error), file=sys.stderr, flush=True)
        raise SystemExit(1) from None
    return create_app(settings)


app = _app_from_environment()
