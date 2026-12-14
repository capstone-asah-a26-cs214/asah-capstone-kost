import json
from datetime import date, timedelta

from pipelines.channel_demo import TARGET, generate
from pipelines.simulation import LABEL


def test_two_complete_periods_without_personal_fields():
    demo = generate()
    assert demo == generate() == json.loads(TARGET.read_text(encoding="utf-8"))
    assert demo["is_simulated"] is True and demo["seed"] == 42 and demo["label"] == LABEL
    days = demo["records"]
    assert len(days) == 56
    for offset, row in enumerate(days):
        assert set(row) == {"day", "is_simulated", "visits", "clicks"}
        assert row["is_simulated"] is True
        assert date.fromisoformat(row["day"]) == date(2026, 10, 6) + timedelta(days=offset)
        assert row["visits"].keys() == row["clicks"].keys() == {"poster", "bagikan", "tautan", "langsung"}
        for source, visits in row["visits"].items():
            assert 0 <= row["clicks"][source] <= visits
    for window in (days[:28], days[28:]):
        assert sum(day["clicks"]["tautan"] for day in window) > 0
    assert sum(day["visits"]["poster"] for day in days[28:]) == 0
    assert sum(day["clicks"]["bagikan"] for day in days[28:]) == 0
