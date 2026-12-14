"""Shared provenance for the local demonstrations, never a production data source."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SIMULATED = ROOT / "data/simulated"
SEED = 42
LABEL = "SIMULASI — bukan data usaha Kost Umik Susi"
