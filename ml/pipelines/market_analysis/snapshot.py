"""Read-only snapshot of Kost Umik Susi rooms and kost profile (Spec 7 Revisi 2, RA13-RA15).

The snapshot files are written once by ``web/scripts/export-rooms-snapshot.ts``.
This module only reads them through the path arguments of the pipeline; it never
touches Firestore. The files hold public catalogue data only (no resident data,
address, coordinates, or WhatsApp number).
"""

from __future__ import annotations

import csv
import re
from dataclasses import dataclass
from pathlib import Path

from pipelines.market_analysis.schema import (
    ROOM_SNAPSHOT_COLUMNS,
    PROFILE_SNAPSHOT_COLUMNS,
    MarketAnalysisError,
)

_SNAPSHOT_NAME = re.compile(r"rooms-snapshot-(\d{4}-\d{2}-\d{2})\.csv$")


@dataclass(frozen=True)
class SnapshotRoom:
    """One public, non-simulated room of Kost Umik Susi on the snapshot date."""

    code: str
    is_ac: bool
    is_kmd: bool
    area_m2: float | None
    monthly_price: int | None
    status: str
    status_simulated: bool
    facilities: tuple[str, ...]


@dataclass(frozen=True)
class KostSnapshot:
    """Rooms (ordered by code), profile values, and the snapshot date."""

    snapshot_date: str
    rooms: tuple[SnapshotRoom, ...]
    profile: dict[str, str]


def _read_rows(path: Path, required: tuple[str, ...], label: str) -> list[dict[str, str]]:
    if not path.exists() or not path.is_file():
        raise MarketAnalysisError(f"Berkas {label} tidak ditemukan: {path.name}.")
    try:
        with path.open("r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            header = tuple(reader.fieldnames or ())
            rows = list(reader)
    except Exception as exc:  # noqa: BLE001
        raise MarketAnalysisError(f"Gagal membaca berkas {label} ({path.name}): {exc.__class__.__name__}.") from exc
    missing = [column for column in required if column not in header]
    if missing:
        raise MarketAnalysisError(f"Berkas {label} ({path.name}) kehilangan kolom wajib: {', '.join(missing)}.")
    return rows


def _optional_float(text: str) -> float | None:
    text = (text or "").strip()
    if not text:
        return None
    try:
        value = float(text)
    except ValueError as exc:
        raise MarketAnalysisError(f"Nilai angka tidak sah pada potret kamar: {text!r}.") from exc
    return value if value > 0 else None


def snapshot_date_from_name(path: Path) -> str:
    match = _SNAPSHOT_NAME.search(path.name)
    if not match:
        raise MarketAnalysisError(
            f"Nama berkas potret kamar harus berbentuk rooms-snapshot-YYYY-MM-DD.csv: {path.name}."
        )
    return match.group(1)


def load_kost_snapshot(rooms_path: Path | str, profile_path: Path | str | None) -> KostSnapshot:
    """Load and validate the room snapshot and (optionally) the kost profile snapshot."""
    rooms_path = Path(rooms_path)
    snapshot_date = snapshot_date_from_name(rooms_path)
    room_rows = _read_rows(rooms_path, ROOM_SNAPSHOT_COLUMNS, "potret kamar")
    if not room_rows:
        raise MarketAnalysisError(f"Berkas potret kamar ({rooms_path.name}) tidak memuat satu kamar pun.")

    rooms: list[SnapshotRoom] = []
    for row in room_rows:
        price = _optional_float(row["harga_bulanan"])
        rooms.append(
            SnapshotRoom(
                code=row["kode"].strip(),
                is_ac=row["ac"].strip() == "ya",
                is_kmd=row["kamar_mandi"].strip() == "dalam",
                area_m2=_optional_float(row["luas_m2"]),
                monthly_price=None if price is None else int(round(price)),
                status=row["status"].strip(),
                status_simulated=row["status_simulasi"].strip() == "ya",
                facilities=tuple(item.strip() for item in row["fasilitas_kamar"].split(";") if item.strip()),
            )
        )
    rooms.sort(key=lambda room: room.code)

    profile: dict[str, str] = {}
    if profile_path is not None:
        profile_path = Path(profile_path)
        for row in _read_rows(profile_path, PROFILE_SNAPSHOT_COLUMNS, "potret profil kost"):
            profile[row["butir"].strip()] = row["nilai"].strip()

    return KostSnapshot(snapshot_date=snapshot_date, rooms=tuple(rooms), profile=profile)
