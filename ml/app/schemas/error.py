"""Contract 1.3 error body schema for OpenAPI documentation (no FastAPI default 422)."""

from __future__ import annotations

from pydantic import Field

from app.schemas import ContractModel


class ErrorDetail(ContractModel):
    field: str = Field(description="Nama kolom yang gagal validasi.")
    message: str = Field(description="Pesan perbaikan berbahasa Indonesia untuk kolom tersebut.")


class ErrorObject(ContractModel):
    code: str = Field(description="Kode error tetap dari docs/api-contract.md bagian 1.3.")
    message: str = Field(description="Pesan error berbahasa Indonesia tanpa isi masukan pengguna.")
    details: list[ErrorDetail] | None = Field(
        default=None,
        description="Hanya disertakan pada VALIDATION_ERROR (422).",
    )


class ErrorBody(ContractModel):
    error: ErrorObject
