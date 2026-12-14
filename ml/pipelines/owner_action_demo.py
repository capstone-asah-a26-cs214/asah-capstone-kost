"""Build the optional monthly action example without reading operational data."""

import json
from pathlib import Path
from random import Random

TARGET = Path(__file__).resolve().parents[2] / "data/simulated/owner-action-demo.json"
SEED = 42
LABEL = "SIMULASI — bukan data usaha Kost Umik Susi"


def generate() -> dict:
    rng = Random(SEED)
    return {
        "is_simulated": True,
        "label": LABEL,
        "seed": SEED,
        "start": "2026-11-01",
        "end": "2026-11-30",
        "pending": rng.randint(1, 3),
        "available": rng.randint(2, 5),
        "unanswered": rng.randint(3, 9),
    }


def write_demo(target: Path = TARGET) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(generate(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    write_demo()
    print(LABEL, TARGET.name)
