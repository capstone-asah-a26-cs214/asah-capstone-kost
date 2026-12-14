import json

import pytest

from pipelines.occupancy_cycles import DAYS, NAME, generate, run, summarize


def test_deterministic_provenance_cases_and_totals(tmp_path):
    daily, logs = generate()
    assert (daily, logs) == generate()
    assert len(daily) == 7300 and len(logs) == 80
    rooms = summarize(daily, logs)
    assert len(rooms) == 20
    assert sum(r["reports"] for r in rooms) == 80
    assert sum(r["unconfirmed"] for r in rooms) == 20
    assert rooms[0]["review_days"] == [DAYS[14]]
    assert rooms[0]["repeated"]["water"] >= 4
    assert all(r["is_simulated"] and r["observed"] == 365 for r in rooms)
    report = run(tmp_path)
    assert "SIMULASI" in report.read_text(encoding="utf-8")
    out = tmp_path / "data/simulated" / NAME / "cycles.json"
    assert json.loads(out.read_text(encoding="utf-8"))["rooms"] == rooms


def test_left_censoring_unknown_breaks_and_open_run_are_excluded_from_median():
    daily, logs = generate()
    for i, row in enumerate(daily[:365]):
        row["status"] = "occupied"
        if i in {0, 2, 3, 5, 7, 9, 362, 363, 364}:
            row["status"] = "available"
        if i == 6:
            row["status"] = "unconfirmed"
    first = summarize(daily, logs)[0]
    assert first["cycles"] == 2
    assert first["median_days"] == 1.5
    assert first["ongoing"] == 3
    assert first["available"] == 9


def test_empty_duplicate_unlabelled_and_missing_days_are_refused():
    daily, logs = generate()
    for rows in ([], daily[1:], daily + daily[:1], [daily[0] | {"is_simulated": False}] + daily[1:]):
        with pytest.raises(ValueError):
            summarize(rows, logs)
    with pytest.raises(ValueError):
        summarize(daily, logs + [logs[0] | {"room_code": "missing"}])
