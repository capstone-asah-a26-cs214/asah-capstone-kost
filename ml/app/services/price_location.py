"""Leakage-safe spatial location transformer shared by offline training and runtime serving (PP9, PP21).

Lives inside ml/app/services so the kost-ml container image (which copies only
app, artifacts, and requirements.txt without pipelines) can unpickle and run
price-model.joblib cleanly.
"""

from __future__ import annotations

import math
import re
from typing import Any

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.utils.validation import check_is_fitted

EARTH_RADIUS_KM = 6371.0088
DEFAULT_RADIUS_KM = 1.0
DEFAULT_CELL_SIZE_DEG = 0.0025
_WHITESPACE_RE = re.compile(r"\s+")


def _normalize_subdistrict_key(value: Any) -> str:
    if value is None or (isinstance(value, float) and np.isnan(value)) or pd.isna(value):
        return ""
    text = str(value).strip()
    if not text or text.lower() == "nan":
        return ""
    return _WHITESPACE_RE.sub(" ", text).casefold()


def _build_group_ids_inline(df: pd.DataFrame) -> np.ndarray:
    subdistricts = [_normalize_subdistrict_key(v) for v in df["subdistrict"].tolist()]
    lats = pd.to_numeric(df["latitude"], errors="coerce").to_numpy(dtype=np.float64)
    lons = pd.to_numeric(df["longitude"], errors="coerce").to_numpy(dtype=np.float64)
    groups = [
        f"{sub}|{lat:.4f}|{lon:.4f}"
        for sub, lat, lon in zip(subdistricts, lats, lons, strict=True)
    ]
    return np.asarray(groups, dtype=object)


def haversine_km(
    lat1: np.ndarray | float,
    lon1: np.ndarray | float,
    lat2: np.ndarray | float,
    lon2: np.ndarray | float,
) -> np.ndarray:
    """Vectorized haversine distance in kilometers using WGS84 mean earth radius."""
    lat1_rad = np.radians(np.asarray(lat1, dtype=np.float64))
    lon1_rad = np.radians(np.asarray(lon1, dtype=np.float64))
    lat2_rad = np.radians(np.asarray(lat2, dtype=np.float64))
    lon2_rad = np.radians(np.asarray(lon2, dtype=np.float64))

    dlat = lat2_rad - lat1_rad
    dlon = lon2_rad - lon1_rad
    sin_dlat = np.sin(dlat * 0.5)
    sin_dlon = np.sin(dlon * 0.5)
    a = sin_dlat * sin_dlat + np.cos(lat1_rad) * np.cos(lat2_rad) * sin_dlon * sin_dlon
    a_clipped = np.clip(a, 0.0, 1.0)
    return 2.0 * EARTH_RADIUS_KM * np.arcsin(np.sqrt(a_clipped))


class LocationFeatureTransformer(BaseEstimator, TransformerMixin):
    """Add leakage-safe subdistrict-center distance and aggregate 1 km listing density."""

    def __init__(
        self,
        subdistrict_col: str = "subdistrict",
        lat_col: str = "latitude",
        lon_col: str = "longitude",
        radius_km: float = DEFAULT_RADIUS_KM,
        cell_size_deg: float = DEFAULT_CELL_SIZE_DEG,
        dist_col: str = "dist_to_subdistrict_center_km",
        density_col: str = "listing_density_1km",
    ) -> None:
        self.subdistrict_col = subdistrict_col
        self.lat_col = lat_col
        self.lon_col = lon_col
        self.radius_km = radius_km
        self.cell_size_deg = cell_size_deg
        self.dist_col = dist_col
        self.density_col = density_col

    def _validate_dataframe(self, X: Any) -> pd.DataFrame:
        if not isinstance(X, pd.DataFrame):
            raise TypeError("LocationFeatureTransformer membutuhkan masukan pandas.DataFrame.")
        missing = [
            col
            for col in (self.subdistrict_col, self.lat_col, self.lon_col)
            if col not in X.columns
        ]
        if missing:
            raise ValueError(f"Kolom lokasi wajib tidak ditemukan: {missing}")
        return X

    def fit(self, X: pd.DataFrame, y: Any = None) -> LocationFeatureTransformer:  # noqa: ARG002
        df = self._validate_dataframe(X)
        if self.radius_km <= 0.0:
            raise ValueError("radius_km harus > 0.")
        if self.cell_size_deg <= 0.0:
            raise ValueError("cell_size_deg harus > 0.")

        lats = pd.to_numeric(df[self.lat_col], errors="coerce").to_numpy(dtype=np.float64)
        lons = pd.to_numeric(df[self.lon_col], errors="coerce").to_numpy(dtype=np.float64)
        valid_mask = np.isfinite(lats) & np.isfinite(lons)

        if not np.any(valid_mask):
            raise ValueError("Tidak ada koordinat finite pada data fit untuk LocationFeatureTransformer.")

        valid_lats = lats[valid_mask]
        valid_lons = lons[valid_mask]
        sub_keys = [_normalize_subdistrict_key(v) for v in df[self.subdistrict_col].tolist()]

        self.global_centroid_: tuple[float, float] = (
            float(np.median(valid_lats)),
            float(np.median(valid_lons)),
        )
        sub_coords: dict[str, tuple[list[float], list[float]]] = {}
        for key, lat, lon, is_valid in zip(sub_keys, lats.tolist(), lons.tolist(), valid_mask.tolist(), strict=True):
            if not is_valid or not key:
                continue
            lat_list, lon_list = sub_coords.setdefault(key, ([], []))
            lat_list.append(lat)
            lon_list.append(lon)

        self.subdistrict_centroids_: dict[str, tuple[float, float]] = {
            key: (float(np.median(lat_vals)), float(np.median(lon_vals)))
            for key, (lat_vals, lon_vals) in sorted(sub_coords.items())
        }

        step = float(self.cell_size_deg)
        origin_lat = math.floor(float(np.min(valid_lats)) / step) * step
        origin_lon = math.floor(float(np.min(valid_lons)) / step) * step
        row_idx = np.floor((valid_lats - origin_lat) / step).astype(np.int64)
        col_idx = np.floor((valid_lons - origin_lon) / step).astype(np.int64)

        n_rows = int(np.max(row_idx)) + 1
        n_cols = int(np.max(col_idx)) + 1
        grid_counts = np.zeros((n_rows, n_cols), dtype=np.int32)
        np.add.at(grid_counts, (row_idx, col_idx), 1)

        self.grid_origin_lat_: float = round(origin_lat, 8)
        self.grid_origin_lon_: float = round(origin_lon, 8)
        self.grid_counts_: np.ndarray = grid_counts
        return self

    def _compute_features(self, X: pd.DataFrame, *, exclude_same_group: bool) -> pd.DataFrame:
        check_is_fitted(
            self,
            (
                "subdistrict_centroids_",
                "global_centroid_",
                "grid_origin_lat_",
                "grid_origin_lon_",
                "grid_counts_",
            ),
        )
        df = self._validate_dataframe(X)
        n_samples = len(df)

        lats = pd.to_numeric(df[self.lat_col], errors="coerce").to_numpy(dtype=np.float64)
        lons = pd.to_numeric(df[self.lon_col], errors="coerce").to_numpy(dtype=np.float64)
        valid_mask = np.isfinite(lats) & np.isfinite(lons)

        sub_keys = [_normalize_subdistrict_key(v) for v in df[self.subdistrict_col].tolist()]
        centroid_lats = np.empty(n_samples, dtype=np.float64)
        centroid_lons = np.empty(n_samples, dtype=np.float64)
        g_lat, g_lon = self.global_centroid_
        for idx, key in enumerate(sub_keys):
            c_lat, c_lon = self.subdistrict_centroids_.get(key, (g_lat, g_lon))
            centroid_lats[idx] = c_lat
            centroid_lons[idx] = c_lon

        distances = np.full(n_samples, np.nan, dtype=np.float64)
        if np.any(valid_mask):
            distances[valid_mask] = haversine_km(
                lats[valid_mask],
                lons[valid_mask],
                centroid_lats[valid_mask],
                centroid_lons[valid_mask],
            )

        densities = np.full(n_samples, np.nan, dtype=np.float64)
        valid_indices = np.flatnonzero(valid_mask)
        if len(valid_indices) > 0:
            nz_rows, nz_cols = np.nonzero(self.grid_counts_)
            nz_counts = self.grid_counts_[nz_rows, nz_cols].astype(np.float64)
            step = float(self.cell_size_deg)
            cell_lats = self.grid_origin_lat_ + (nz_rows.astype(np.float64) + 0.5) * step
            cell_lons = self.grid_origin_lon_ + (nz_cols.astype(np.float64) + 0.5) * step

            radius = float(self.radius_km)
            valid_densities = np.zeros(len(valid_indices), dtype=np.float64)
            batch_size = 512
            for start in range(0, len(valid_indices), batch_size):
                end = min(start + batch_size, len(valid_indices))
                batch_pos = valid_indices[start:end]
                b_lats = lats[batch_pos, None]
                b_lons = lons[batch_pos, None]
                dist_matrix = haversine_km(b_lats, b_lons, cell_lats[None, :], cell_lons[None, :])
                within_radius = dist_matrix <= radius
                valid_densities[start:end] = within_radius @ nz_counts

            if exclude_same_group:
                groups = _build_group_ids_inline(df)
                row_cell_lats = np.full(n_samples, np.nan, dtype=np.float64)
                row_cell_lons = np.full(n_samples, np.nan, dtype=np.float64)
                r_idx = np.floor((lats[valid_indices] - self.grid_origin_lat_) / step).astype(np.int64)
                c_idx = np.floor((lons[valid_indices] - self.grid_origin_lon_) / step).astype(np.int64)
                row_cell_lats[valid_indices] = self.grid_origin_lat_ + (r_idx.astype(np.float64) + 0.5) * step
                row_cell_lons[valid_indices] = self.grid_origin_lon_ + (c_idx.astype(np.float64) + 0.5) * step

                members_by_group: dict[str, list[int]] = {}
                for pos in valid_indices.tolist():
                    members_by_group.setdefault(str(groups[pos]), []).append(pos)

                same_group_counts = np.zeros(len(valid_indices), dtype=np.float64)
                for local_i, row_pos in enumerate(valid_indices.tolist()):
                    member_positions = members_by_group[str(groups[row_pos])]
                    m_lats = row_cell_lats[member_positions]
                    m_lons = row_cell_lons[member_positions]
                    m_dists = haversine_km(lats[row_pos], lons[row_pos], m_lats, m_lons)
                    same_group_counts[local_i] = float(np.sum(m_dists <= radius))

                valid_densities = np.maximum(0.0, valid_densities - same_group_counts)

            densities[valid_indices] = valid_densities

        result = df.copy()
        result[self.dist_col] = distances
        result[self.density_col] = densities
        return result

    def fit_transform(self, X: pd.DataFrame, y: Any = None, **fit_params: Any) -> pd.DataFrame:  # noqa: ARG002
        self.fit(X, y)
        return self._compute_features(X, exclude_same_group=True)

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        return self._compute_features(X, exclude_same_group=False)

    def aggregate_metadata(self) -> dict[str, Any]:
        """Return safe aggregate-only metadata (zero individual coordinates)."""
        check_is_fitted(self, ("subdistrict_centroids_", "grid_counts_"))
        return {
            "radius_km": float(self.radius_km),
            "cell_size_deg": float(self.cell_size_deg),
            "subdistrict_centroids_count": int(len(self.subdistrict_centroids_)),
            "grid_shape": [int(self.grid_counts_.shape[0]), int(self.grid_counts_.shape[1])],
            "nonzero_grid_cells": int(np.count_nonzero(self.grid_counts_)),
            "total_fit_rows_counted": int(np.sum(self.grid_counts_)),
            "stores_individual_coordinates": False,
            "stores_group_ids": False,
        }
