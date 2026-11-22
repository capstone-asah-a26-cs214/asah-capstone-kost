"""Body of GET /health, for the OpenAPI schema only (docs/api-contract.md 4.2).

The route builds its answer itself (app/routers/health.py) and is not changed
by this model. The model is attached in app/application.py, so
docs/openapi.json shows the four fields instead of an empty schema.
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.schemas import ContractModel


class HealthBody(ContractModel):
    status: Literal["ok"]
    service: Literal["kost-ml"]
    version: str = Field(description="Versi layanan, sama dengan versi kost-web.")
    time: str = Field(description="Waktu server dalam UTC, ISO 8601 dengan milidetik dan akhiran Z.")
