"""Generate two complete four-week periods for a local promotion demo."""

import json
from datetime import date, timedelta
from random import Random

from pipelines.simulation import LABEL, SEED, SIMULATED

TARGET = SIMULATED / "channel-demo.json"
START = date(2026, 10, 6)


def generate() -> dict:
    rng = Random(SEED)
    records = []
    for offset in range(56):
        recent = offset >= 28
        visits = {
            "poster": 0 if recent else rng.randint(0, 2),
            "bagikan": rng.randint(1, 5),
            "tautan": rng.randint(1, 4 if recent else 2),
            "langsung": rng.randint(0, 3),
        }
        clicks = {
            source: 0 if recent and source == "bagikan" else sum(rng.random() < 0.2 for _ in range(total))
            for source, total in visits.items()
        }
        records.append({
            "day": (START + timedelta(days=offset)).isoformat(),
            "visits": visits, "clicks": clicks, "is_simulated": True,
        })
    return {"is_simulated": True, "label": LABEL, "seed": SEED, "records": records}


if __name__ == "__main__":
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(json.dumps(generate(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(LABEL, TARGET.name)
