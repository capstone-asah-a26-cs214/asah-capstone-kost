import csv
import json

import pytest
from scipy.stats import norm

from pipelines.promotion_experiment import LABEL, NAME, PER_ARM, ROOT, evaluate, generate, plan, run


def test_two_sided_power_and_stopping_rule():
    size = plan()
    assert size["minimum_per_arm"] == 686 and size["minimum_total"] == 1372
    assert size["planned_per_arm"] == 800 and 0.85 < size["planned_power"] < 0.86
    assert plan(0.15, 0.1) == {**size, "p_a": 0.15, "p_b": 0.10}
    for params in ((0, 0.1), (0.1, 1), (0.2, 0.2), (0.3, 0.4, 0), (0.1, 0.3, 0.05, 0.2)):
        with pytest.raises(ValueError, match="rancangan"):
            plan(*params)
    rows = list(generate("effect"))
    for short in [[], rows[:1], rows[:900], rows[:-1]]:
        result = evaluate(short, "effect")
        assert result["reason"] and result["p_value"] is None and result["reject"] is None


def test_counts_and_inference_agree_with_two_sided_normal_reference():
    rows = list(generate("effect"))
    result = evaluate(rows, "effect")
    a, b = (sum(r["clicked"] for r in rows if r["variant"] == v) for v in "AB")
    p = (a + b) / (2 * PER_ARM)
    diff = (b - a) / PER_ARM
    assert result["difference"] == pytest.approx(diff)
    assert result["relative"] == pytest.approx((b - a) / a)
    assert result["p_value"] == pytest.approx(2 * norm.sf(abs(diff) / (p * (1 - p) * 2 / PER_ARM) ** 0.5))
    sd = ((a * (PER_ARM - a) + b * (PER_ARM - b)) / PER_ARM**3) ** 0.5
    assert result["interval"] == pytest.approx(norm.interval(0.95, loc=diff, scale=sd))
    swapped = evaluate([{**r, "variant": "A" if r["variant"] == "B" else "B"} for r in rows], "effect")
    assert swapped["z"] == -result["z"] and swapped["p_value"] == result["p_value"]


def test_equal_rates_and_undefined_relative_change():
    rows = sorted(generate("null"), key=lambda row: row["variant"])
    equal = evaluate([{**row, "clicked": i % 2} for i, row in enumerate(rows)], "null")
    assert equal["p_value"] == 1 and equal["reject"] is False
    zero = evaluate([{**row, "clicked": 0} for row in rows], "null")
    assert zero["relative_note"] and zero["reason"]
    assert all(zero[k] is None for k in ("relative", "p_value", "interval", "z", "reject"))


def test_rejects_invalid_data():
    rows = list(generate("effect"))
    for patch in ({"label": ""}, {"is_simulated": False}, {"scenario": "null"}, {"variant": "C"},
                  {"clicked": 2}, {"other": 3}, {"exposure_id": rows[1]["exposure_id"]}, {"day": "2026-12-30"}):
        with pytest.raises(ValueError):
            evaluate([{**rows[0], **patch}, *rows[1:]], "effect")


def test_reproducible_files_and_thin_notebook(tmp_path):
    path = run(tmp_path)
    files = {p: p.read_bytes() for p in tmp_path.rglob("*") if p.is_file()}
    assert len(files) == 4
    run(tmp_path)
    assert all(p.read_bytes() == data for p, data in files.items())
    for p in files:
        published = ROOT / p.relative_to(tmp_path)
        assert p.read_text(encoding="utf-8") == published.read_text(encoding="utf-8")
    folder = tmp_path / "data/simulated" / NAME
    results = json.loads((folder / "results.json").read_text(encoding="utf-8"))
    for scenario in results["scenarios"]:
        with (folder / (scenario["scenario"] + ".csv")).open(encoding="utf-8") as stream:
            rows = list(csv.DictReader(stream))
        assert len({r["exposure_id"] for r in rows}) == 1600
        assert all(r["is_simulated"] == "True" and r["label"] == LABEL for r in rows)
        for arm in "AB":
            selected = [r for r in rows if r["variant"] == arm]
            assert len(selected) == 800
            assert scenario["arms"][arm]["clicks"] == sum(int(r["clicked"]) for r in selected)
    assert LABEL in path.read_text(encoding="utf-8")
    nb = json.loads((ROOT / "ml/notebooks/eksperimen-promosi.ipynb").read_text(encoding="utf-8"))
    code = "".join(nb["cells"][1]["source"])
    assert "from pipelines.promotion_experiment import run" in code and "run()" in code
    compile(code, "eksperimen-promosi", "exec")
    with pytest.raises(OSError):
        run(path)
