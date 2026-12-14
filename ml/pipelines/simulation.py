"""Shared provenance for the local demonstrations, never a production data source."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SIMULATED = ROOT / "data/simulated"
SEED = 42
LABEL = "SIMULASI — bukan data usaha Kost Umik Susi"
MARK = {"is_simulated": True, "label": LABEL}


def write_rows(path: Path, rows: list[dict]):
    """Allow only labelled simulation records in the generated tables."""
    if not rows or any(r.get("is_simulated") is not True or r.get("label") != LABEL for r in rows):
        raise ValueError("Baris simulasi kosong atau tidak berlabel.")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def write_results(path: Path, values: dict):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps({**values, **MARK}, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8", newline="\n",
    )
