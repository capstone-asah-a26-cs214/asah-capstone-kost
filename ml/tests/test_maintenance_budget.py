from datetime import date
from statistics import mean

import pytest

from pipelines.maintenance_budget import report, run
from pipelines.maintenance_budget.data import aggregate, generate, schedule, shift, validate
from pipelines.maintenance_budget.forecast import METHODS, errors, evaluate
from pipelines.simulation import LABEL, ROOT


def test_counts_dates_categories_and_reconciliation():
    assets, events = generate()
    validate(assets, events)
    assert len(assets) == 20 and sum(a["has_ac"] for a in assets) == 4
    assert len(events) == 240
    monthly, pareto = aggregate(events)
    assert len(monthly) == 36
    assert sum(row["amount"] for row in pareto) == sum(e["cost"] for e in events)
    assert pareto[-1]["cumulative"] == 1
    assert pareto == sorted(pareto, key=lambda r: -r["amount"])
    for month in monthly:
        completed = [e for e in events if e["done_day"][:7] == month["month"]]
        assert month["event_count"] == len(completed)
        assert month["maintenance_cost"] == sum(e["cost"] for e in completed)
        assert month["scheduled_cost"] == sum(e["cost"] for e in completed if e["maintenance_type"] == "scheduled")


def test_missing_duplicates_bad_labels_and_negative_costs():
    assets, events = generate()
    for a, e in [([], events), (assets, []), (assets * 2, events), (assets, events * 2), (assets[1:], events)]:
        with pytest.raises(ValueError):
            validate(a, e)
    for patch in ({"done_day": "2026-11-31"}, {"is_simulated": False}, {"category": ""},
                  {"room_code": "x"}, {"event_id": ""}, {"cost": -1}, {"extra": 1}):
        with pytest.raises(ValueError):
            validate(assets, [{**events[0], **patch}, *events[1:]])
    months, _ = aggregate(events)
    for bad in ([], months * 2, months[:1] + months[2:], [{**months[0], "maintenance_cost": -1}]):
        with pytest.raises(ValueError):
            evaluate(bad)


def test_calendar_is_independent_of_cost_and_handles_overdue_and_year_boundary():
    assets, _ = generate()
    calendar = schedule(assets)
    assert len(calendar) == 28 and sum(r["scenario"] == "aset" for r in calendar) == 20
    for interval in (3, 6):
        scenario = [r for r in calendar if r["scenario"] == f"AC {interval} bulan"]
        assert len(scenario) == 4 and all(r["interval"] == interval for r in scenario)
        assert sum(r["checks_six_months"] for r in scenario) == 4 * (6 // interval)
    assert any(row["overdue"] for row in calendar)
    assert shift(date(2023, 11, 30), 3) == date(2024, 2, 29)


def test_short_history_and_zero_totals_withhold_unsupported_results():
    assets, events = generate()
    monthly, pareto = aggregate([{**row, "cost": 0} for row in events])
    assert all(row["share"] is None for row in pareto)
    short = evaluate(monthly[:24])
    assert short["reason"] and "scores" not in short and "next" not in short
    assert "Hanya rekap" in report(pareto, schedule(assets), short)
    for score in evaluate(monthly)["scores"].values():
        assert score["wape"] is None and score["note"]
    score = errors([100, 200], [50, 300])
    assert score["mae"] == 75 and score["rmse"] == pytest.approx(6250**0.5) and score["wape"] == 0.5


def test_walk_forward_never_uses_target_or_future_values():
    monthly, _ = aggregate(generate()[1])
    result = evaluate(monthly)
    folds = result["folds"]
    assert len(folds) == 12 and result["month"] == "2026-12"
    for i, fold in enumerate(folds, 24):
        assert fold["through"] == monthly[i-1]["month"] < fold["target"] == monthly[i]["month"]
        assert fold["predicted"][METHODS[0]] == monthly[i-1]["maintenance_cost"]
        assert fold["predicted"][METHODS[1]] == mean(row["maintenance_cost"] for row in monthly[i-3:i])
    changed = monthly[:28] + [{**row, "maintenance_cost": row["maintenance_cost"] * 7} for row in monthly[28:]]
    other = evaluate(changed)
    assert [r["predicted"] for r in other["folds"][:5]] == [r["predicted"] for r in folds[:5]]
    assert result["next"] != other["next"]


def test_repeatable_files(tmp_path):
    path = run(tmp_path)
    files = {p: p.read_bytes() for p in tmp_path.rglob("*") if p.is_file()}
    assert len(files) == 6 and LABEL in path.read_text(encoding="utf-8")
    run(tmp_path)
    for file, original in files.items():
        assert file.read_bytes() == original
        assert file.read_text(encoding="utf-8") == (ROOT / file.relative_to(tmp_path)).read_text(encoding="utf-8")
    with pytest.raises(OSError):
        run(path)
