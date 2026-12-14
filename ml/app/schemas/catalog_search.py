"""Private room search parser, contract 4.8."""

from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app.schemas import ContractModel


class CatalogSearchRequest(ContractModel):
    query: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class CatalogCriteria(ContractModel):
    status: Literal["parsed", "ambiguous", "out_of_scope"]
    ac: bool | None
    bathroom: Literal["inside", "outside"] | None
    price_limit: Annotated[int, Field(ge=1, le=99_999_999)] | None
    operator: Literal["lt", "lte"] | None
    available_only: bool
