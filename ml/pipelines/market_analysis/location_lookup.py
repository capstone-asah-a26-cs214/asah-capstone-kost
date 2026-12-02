"""Privacy-safe subdistrict resolution from local KOST_MAP_LAT/LNG env (RA3).

Reads KOST_MAP_LAT and KOST_MAP_LNG strictly in memory to identify the nearest
subdistrict median centroid, then selects the N nearest neighbor subdistricts
relative to that home subdistrict's median centroid. No coordinates, addresses,
or env values are ever returned, logged, or included in error messages.
"""

from __future__ import annotations

import math
import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

from pipelines.market_analysis.schema import (
    DEFAULT_NEIGHBOR_COUNT,
    ENV_KOST_ENV_FILE,
    ENV_KOST_LAT,
    ENV_KOST_LNG,
    MarketAnalysisError,
)
from pipelines.price_prediction.location import haversine_km

_ENV_LINE_RE = re.compile(r"^\s*([A-Z][A-Z0-9_]*)\s*[:=]\s*(.+?)\s*$")


@dataclass(frozen=True)
class FocusArea:
    """Subdistrict names only (zero coordinates or addresses)."""

    home_subdistrict: str
    neighbor_subdistricts: tuple[str, ...]
    resolution_method: str

    @property
    def all_subdistricts(self) -> tuple[str, ...]:
        return (self.home_subdistrict, *self.neighbor_subdistricts)


def _read_coords_from_env_file(env_path: Path) -> tuple[float, float]:
    if not env_path.exists() or not env_path.is_file():
        raise MarketAnalysisError(
            "Berkas env lokal untuk penentuan kecamatan tidak ditemukan. "
            "Periksa argumen --kost-env atau variabel KOST_ENV_FILE."
        )
    try:
        content = env_path.read_text(encoding="utf-8")
    except Exception as exc:  # noqa: BLE001
        raise MarketAnalysisError(
            f"Berkas env lokal tidak dapat dibaca sebagai UTF-8 ({exc.__class__.__name__})."
        ) from exc

    values: dict[str, str] = {}
    for raw_line in content.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        match = _ENV_LINE_RE.match(stripped)
        if not match:
            continue
        key = match.group(1)
        if key in (ENV_KOST_LAT, ENV_KOST_LNG):
            val = match.group(2).strip().strip("\"'")
            values[key] = val

    return _parse_coord_pair(values.get(ENV_KOST_LAT), values.get(ENV_KOST_LNG), source_label="--kost-env")


def _parse_coord_pair(raw_lat: str | None, raw_lng: str | None, *, source_label: str) -> tuple[float, float]:
    if not raw_lat or not raw_lng:
        raise MarketAnalysisError(
            f"Variabel {ENV_KOST_LAT} dan {ENV_KOST_LNG} wajib terisi di {source_label} "
            "(nilai koordinat tidak pernah dicetak)."
        )
    try:
        lat = float(raw_lat)
        lng = float(raw_lng)
    except ValueError as exc:
        raise MarketAnalysisError(
            f"Nilai {ENV_KOST_LAT}/{ENV_KOST_LNG} pada {source_label} bukan angka desimal yang valid."
        ) from exc

    if not (math.isfinite(lat) and math.isfinite(lng)):
        raise MarketAnalysisError(
            f"Nilai {ENV_KOST_LAT}/{ENV_KOST_LNG} pada {source_label} tidak finite."
        )
    if not (-90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0):
        raise MarketAnalysisError(
            f"Nilai {ENV_KOST_LAT}/{ENV_KOST_LNG} pada {source_label} di luar rentang koordinat bumi."
        )
    return lat, lng


def _compute_subdistrict_centroids(clean_df: pd.DataFrame) -> dict[str, tuple[float, float]]:
    if clean_df.empty:
        raise MarketAnalysisError("Data bersih kosong; tidak dapat menghitung titik tengah kecamatan.")

    grouped: dict[str, tuple[list[float], list[float]]] = {}
    subs = clean_df["subdistrict"].astype(str).tolist()
    lats = pd.to_numeric(clean_df["latitude"], errors="coerce").to_numpy(dtype=np.float64)
    lons = pd.to_numeric(clean_df["longitude"], errors="coerce").to_numpy(dtype=np.float64)

    for sub, lat, lon in zip(subs, lats.tolist(), lons.tolist(), strict=True):
        clean_sub = sub.strip()
        if not clean_sub or not (math.isfinite(lat) and math.isfinite(lon)):
            continue
        lat_list, lon_list = grouped.setdefault(clean_sub, ([], []))
        lat_list.append(lat)
        lon_list.append(lon)

    if not grouped:
        raise MarketAnalysisError("Tidak ada kecamatan valid dengan koordinat finite di data bersih.")

    return {
        sub: (float(np.median(lat_vals)), float(np.median(lon_vals)))
        for sub, (lat_vals, lon_vals) in sorted(grouped.items())
    }


def resolve_focus_subdistricts(
    clean_df: pd.DataFrame,
    *,
    kost_env_path: Path | str | None = None,
    home_subdistrict: str | None = None,
    neighbor_count: int = DEFAULT_NEIGHBOR_COUNT,
    environ: Mapping[str, str] | None = None,
) -> FocusArea:
    """Resolve home subdistrict and nearest neighbors (names only, zero coordinates returned)."""
    if neighbor_count < 1:
        raise MarketAnalysisError("neighbor_count harus >= 1.")

    centroids = _compute_subdistrict_centroids(clean_df)
    env = os.environ if environ is None else environ

    resolved_home: str | None = None
    method = ""

    if home_subdistrict is not None and home_subdistrict.strip():
        target_cf = home_subdistrict.strip().casefold()
        matches = [sub for sub in centroids if sub.casefold() == target_cf]
        if not matches:
            raise MarketAnalysisError(
                f"Kecamatan --home-subdistrict '{home_subdistrict.strip()}' tidak ditemukan di data bersih."
            )
        resolved_home = matches[0]
        method = "home_subdistrict_explicit"
    else:
        env_file_raw: str | None = None
        if kost_env_path is not None and str(kost_env_path).strip():
            env_file_raw = str(kost_env_path).strip()
            method = "kost_env_file_haversine"
        elif env.get(ENV_KOST_ENV_FILE, "").strip():
            env_file_raw = env.get(ENV_KOST_ENV_FILE, "").strip()
            method = "env_var_file_haversine"

        if env_file_raw is not None:
            lat_k, lng_k = _read_coords_from_env_file(Path(env_file_raw))
        elif env.get(ENV_KOST_LAT, "").strip() or env.get(ENV_KOST_LNG, "").strip():
            lat_k, lng_k = _parse_coord_pair(
                env.get(ENV_KOST_LAT, "").strip(),
                env.get(ENV_KOST_LNG, "").strip(),
                source_label=f"variabel lingkungan {ENV_KOST_LAT}/{ENV_KOST_LNG}",
            )
            method = "env_coords_haversine"
        else:
            raise MarketAnalysisError(
                "Penentu kecamatan Kost Umik Susi belum diberikan. Berikan --kost-env <berkas-env-lokal>, "
                f"isi {ENV_KOST_ENV_FILE}, isi {ENV_KOST_LAT}/{ENV_KOST_LNG}, atau berikan --home-subdistrict <nama>."
            )

        ranked_home = sorted(
            (float(haversine_km(lat_k, lng_k, c_lat, c_lon)), sub)
            for sub, (c_lat, c_lon) in centroids.items()
        )
        resolved_home = ranked_home[0][1]

    # Select neighbors strictly relative to home subdistrict median centroid (RA3),
    # so even the neighbor ordering reveals zero precision about exact Kost Umik Susi coords.
    h_lat, h_lon = centroids[resolved_home]
    ranked_neighbors = sorted(
        (float(haversine_km(h_lat, h_lon, c_lat, c_lon)), sub)
        for sub, (c_lat, c_lon) in centroids.items()
        if sub != resolved_home
    )
    chosen_neighbors = tuple(sub for _, sub in ranked_neighbors[:neighbor_count])
    return FocusArea(
        home_subdistrict=resolved_home,
        neighbor_subdistricts=chosen_neighbors,
        resolution_method=method,
    )
