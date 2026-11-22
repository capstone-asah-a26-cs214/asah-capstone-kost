"""Logging of kost-ml: lines go to stdout (requirements.md 2.11).

A line holds a fixed text and an error code or kind only. It never holds a
request body, a user's message, a pydantic `input`, or an exception message.
"""

from __future__ import annotations

import logging
import sys

LOGGER_NAME = "kost_ml"
# The same format is used for uvicorn's own lines in the image (app/uvicorn_log.json).
LOG_FORMAT = "%(levelname)s: %(name)s: %(message)s"


class _StdoutHandler(logging.StreamHandler):  # type: ignore[type-arg]
    """Writes to whatever sys.stdout is at the time of the record."""

    def __init__(self) -> None:
        super().__init__(sys.stdout)

    @property  # type: ignore[override]
    def stream(self):  # noqa: ANN201
        return sys.stdout

    @stream.setter
    def stream(self, value) -> None:  # noqa: ANN001
        pass


def get_logger() -> logging.Logger:
    logger = logging.getLogger(LOGGER_NAME)
    if not any(isinstance(handler, _StdoutHandler) for handler in logger.handlers):
        handler = _StdoutHandler()
        handler.setFormatter(logging.Formatter(LOG_FORMAT))
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
        logger.propagate = False
    return logger
