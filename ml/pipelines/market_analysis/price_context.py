"""Export only the approved November 2026 market aggregates for internal display."""

from __future__ import annotations

import argparse
import csv
import json
import math
from pathlib import Path

from . import DEFAULT_OUT_DIR
from .schema import CSV_BQ1_PRICES, CSV_PRICE_POSITION, MIN_GROUP_N, MarketAnalysisError

DISTRICT = "Rungkut"
MARKET_DATE = "2026-11-12"  # Market study, not the primary room snapshot.
Row = dict[str, str]
Segment = tuple[bool, bool]


def _segments(path: Path, *, bq1: bool) -> dict[Segment, Row]:
    result: dict[Segment, Row] = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            if bq1:
                if row["cakupan"] != "kecamatan_fokus" or row["kecamatan"] != DISTRICT:
                    continue
            elif row["wilayah_pasar"] != DISTRICT:
                continue
            ac, bath = row["status_ac"], row["status_kamar_mandi"]
            if (ac, bath) == ("Semua", "Semua"):
                continue
            if ac not in {"AC", "Non-AC"} or bath not in {"KM Dalam", "KM Luar / lainnya"}:
                raise MarketAnalysisError("Segmen tidak dikenal.")
            key = (ac == "AC", bath == "KM Dalam")
            if key in result:
                raise MarketAnalysisError("Segmen berulang.")
            result[key] = row
    return result


def _quartiles(row: Row, suffix: str) -> dict[str, int | float]:
    cast = float if suffix.endswith("_m2") else int
    low, mid, high = (cast(row[f"{name}_{suffix}"]) for name in ("p25", "median", "p75"))
    if not 0 < low <= mid <= high or not math.isfinite(high):
        raise MarketAnalysisError("Kuartil tidak valid.")
    return {"p25": low, "median": mid, "p75": high}


def summarize(source: Path = DEFAULT_OUT_DIR) -> dict:
    prices = _segments(source / CSV_BQ1_PRICES, bq1=True)
    positions = _segments(source / CSV_PRICE_POSITION, bq1=False)
    if not prices or prices.keys() != positions.keys():
        raise MarketAnalysisError("Segmen pasar kosong atau tidak cocok.")
    segments = []
    for ac, bath in sorted(prices):
        price, row = prices[ac, bath], positions[ac, bath]
        count = int(row["n_iklan_pasar"])
        sized = int(row["n_iklan_pasar_berukuran"])
        if (count != int(price["n_iklan"]) or not 0 <= sized <= count
                or price["status_sampel"] != row["status_sampel"]):
            raise MarketAnalysisError("Sampel tidak cocok.")
        if sized < MIN_GROUP_N or row["status_sampel"] != "cukup":
            continue
        monthly = _quartiles(row, "pasar_rp")
        if monthly != _quartiles(price, "rp"):
            raise MarketAnalysisError("Harga bulanan tidak cocok.")
        segments.append({
            "hasAc": ac,
            "privateBathroom": bath,
            "count": count,
            "sized": sized,
            "monthly": monthly,
            "area": _quartiles(row, "luas_pasar_m2"),
            "perM2": _quartiles(row, "harga_per_m2_pasar_rp"),
        })
    return {"district": DISTRICT, "marketDate": MARKET_DATE, "segments": segments}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    summary = summarize()
    target = args.output_dir / "price-context.json"
    target.write_text(json.dumps(summary, indent=2, allow_nan=False) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(summary['segments'])} segmen pasar untuk {DISTRICT} pada {MARKET_DATE}.")


if __name__ == "__main__":
    main()
