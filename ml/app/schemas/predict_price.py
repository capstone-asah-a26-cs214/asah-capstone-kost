"""Request and response schemas for POST /predict-price (docs/api-contract.md 4.5)."""

from __future__ import annotations

import math
from typing import Literal

from pydantic import Field, field_validator

from app.schemas import ContractModel
from app.services.price_predictor import FORBIDDEN_FACILITY_KEYS, FORBIDDEN_FACILITY_PREFIXES

GenderOption = Literal["campur", "putra", "putri"]
ElectricityOption = Literal["termasuk", "tidak", "tidak_diketahui"]
CampusOption = Literal[
    "ITS",
    "UBAYA",
    "UINSA",
    "UK_Petra",
    "UNAIR_B",
    "UNAIR_C",
    "UNESA_Ketintang",
    "UPN_Veteran",
]


def _check_finite(value: float, label: str) -> float:
    if not math.isfinite(value):
        raise ValueError(f"{label} harus berupa angka finite.")
    return value


class PredictPriceRequest(ContractModel):
    size_m2: float = Field(gt=0.0, le=200.0, description="Luas kamar dalam meter persegi (0 < x <= 200).")
    gender: GenderOption = Field(description="Jenis penghuni kost: campur, putra, atau putri.")
    electricity_included: ElectricityOption = Field(
        description="Status listrik termasuk harga: termasuk, tidak, atau tidak_diketahui."
    )
    latitude: float = Field(ge=-90.0, le=90.0, description="Lintang kost dari konfigurasi server.")
    longitude: float = Field(ge=-180.0, le=180.0, description="Bujur kost dari konfigurasi server.")
    nearest_campus: CampusOption = Field(description="Kampus terdekat dari 8 kampus Surabaya pada model aktif.")
    dist_nearest_campus_km: float = Field(
        ge=0.0,
        le=20.0,
        description="Jarak garis lurus ke kampus terdekat dalam km (0 sampai 20).",
    )
    facilities: dict[str, Literal[0, 1]] = Field(
        default_factory=dict,
        description="Peta fitur biner fac_* yang diizinkan model aktif (0 atau 1).",
    )
    subdistrict: str | None = Field(
        default=None,
        min_length=1,
        max_length=80,
        description="Opsional: nama kecamatan. Bila kosong, ditentukan dari titik tengah kecamatan terdekat.",
    )
    facility_total: int | None = Field(
        default=None,
        ge=0,
        le=200,
        description="Opsional: jumlah fasilitas aktif. Bila kosong, dihitung dari jumlah nilai 1 pada facilities.",
    )

    @field_validator("size_m2")
    @classmethod
    def _finite_size(cls, value: float) -> float:
        return _check_finite(value, "Luas kamar")

    @field_validator("latitude")
    @classmethod
    def _finite_lat(cls, value: float) -> float:
        return _check_finite(value, "Lintang")

    @field_validator("longitude")
    @classmethod
    def _finite_lon(cls, value: float) -> float:
        return _check_finite(value, "Bujur")

    @field_validator("dist_nearest_campus_km")
    @classmethod
    def _finite_campus_dist(cls, value: float) -> float:
        return _check_finite(value, "Jarak ke kampus")

    @field_validator("facilities")
    @classmethod
    def _reject_forbidden_facility_keys(cls, value: dict[str, Literal[0, 1]]) -> dict[str, Literal[0, 1]]:
        for key in value:
            lowered = key.strip().lower()
            if (
                key in FORBIDDEN_FACILITY_KEYS
                or lowered in FORBIDDEN_FACILITY_KEYS
                or any(lowered.startswith(prefix) for prefix in FORBIDDEN_FACILITY_PREFIXES)
                or not key.startswith("fac_")
            ):
                raise ValueError(f"Kolom fasilitas '{key}' tidak diizinkan.")
        return value


class PredictPriceResponse(ContractModel):
    predicted_price: int = Field(ge=0, description="Perkiraan harga pasar per bulan dalam rupiah bulat.")
    lower_bound: int = Field(ge=0, description="Batas bawah kisaran: perkiraan * (1 - MAPE CV).")
    upper_bound: int = Field(ge=0, description="Batas atas kisaran: perkiraan * (1 + MAPE CV).")
    cv_mape_pct: float = Field(gt=0.0, lt=100.0, description="Rata-rata MAPE CV (%) model aktif.")
    model_version: str = Field(min_length=1, description="Versi artefak model aktif.")
    resolved_subdistrict: str = Field(min_length=1, description="Kecamatan yang dipakai model.")
    assumed_absent_features: list[str] = Field(
        description="Daftar kolom fasilitas model yang tidak dikirim sehingga dianggap 0."
    )
