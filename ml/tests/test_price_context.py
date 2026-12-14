"""Checks for the internal spec 7 export, using only existing aggregates."""

import csv
from pathlib import Path

import pytest

from pipelines.market_analysis import DEFAULT_OUT_DIR
from pipelines.market_analysis.price_context import summarize
from pipelines.market_analysis.schema import CSV_BQ1_PRICES, CSV_PRICE_POSITION, MarketAnalysisError


def test_only_market_quartiles_of_four_distinct_segments():
    summary = summarize()
    assert summary == {"district": "Rungkut", "marketDate": "2026-11-12", "segments": summary["segments"]}
    rows = summary["segments"]
    assert [(s["hasAc"], s["privateBathroom"]) for s in rows] == [
        (False, False), (False, True), (True, False), (True, True)
    ]
    assert sum(s["count"] for s in rows) == 887
    for s in rows:
        assert set(s) == {"hasAc", "privateBathroom", "count", "sized", "monthly", "area", "perM2"}
        assert s["count"] >= s["sized"] >= 10
        for name in ("monthly", "area", "perM2"):
            assert set(s[name]) == {"p25", "median", "p75"}
    assert rows[0]["perM2"]["median"] == 75_000
    assert rows[1]["area"]["p75"] == 12.2


def working_copy(root: Path, *, duplicate=False, **fields):
    (root / CSV_BQ1_PRICES).write_bytes((DEFAULT_OUT_DIR / CSV_BQ1_PRICES).read_bytes())
    with (DEFAULT_OUT_DIR / CSV_PRICE_POSITION).open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    rows[0].update(fields)
    if duplicate:
        rows.append(rows[0])
    with (root / CSV_PRICE_POSITION).open("w", encoding="utf-8", newline="") as stream:
        out = csv.DictWriter(stream, fieldnames=list(rows[0]))
        out.writeheader()
        out.writerows(rows)


def test_omit_small_sized_sample_even_with_high_total(tmp_path):
    working_copy(tmp_path, n_iklan_pasar_berukuran="9", median_luas_pasar_m2="")
    assert len(summarize(tmp_path)["segments"]) == 3
    working_copy(tmp_path, n_iklan_pasar_berukuran="10")
    assert len(summarize(tmp_path)["segments"]) == 4


@pytest.mark.parametrize("change", [
    {"duplicate": True}, {"n_iklan_pasar": "316"}, {"median_pasar_rp": "1490000"},
    {"p75_luas_pasar_m2": "1"}, {"wilayah_pasar": "Lain"}, {"status_ac": "Lain"},
])
def test_reject_inconsistent_sources(tmp_path, change):
    working_copy(tmp_path, **change)
    with pytest.raises(MarketAnalysisError):
        summarize(tmp_path)
