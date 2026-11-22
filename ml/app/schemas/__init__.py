"""Request and response models of kost-ml."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class ContractModel(BaseModel):
    """Base for request bodies: fields that are not in the model are refused (contract 1.2)."""

    model_config = ConfigDict(extra="forbid")
