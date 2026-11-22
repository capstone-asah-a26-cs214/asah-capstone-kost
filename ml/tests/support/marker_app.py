"""An app with the test-only routes, for a real uvicorn process.

Run as `uvicorn tests.support.marker_app:app` from the ml folder. It does not
import app.main, so it needs no environment variables.
"""

from __future__ import annotations

from app.application import create_app
from tests.support.echo_routes import with_echo_routes
from tests.support.fakes import TEST_SETTINGS, FakeGemini

app = with_echo_routes(create_app(TEST_SETTINGS, FakeGemini()))
