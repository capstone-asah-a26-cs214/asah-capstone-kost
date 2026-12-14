"""Seeded, anonymous room status and maintenance examples for a closed year."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path
from random import Random
from statistics import median

from pipelines.simulation import LABEL, MARK, ROOT, SEED, SIMULATED, write_results, write_rows

NAME = "room-occupancy-cycles"
START = date(2025, 1, 1)
DAYS = [(START + timedelta(days=i)).isoformat() for i in range(365)]
CATEGORIES = ("water", "electricity", "bathroom", "door_lock", "internet", "furniture")
CODES = [f"SIM-{n:02}" for n in range(1, 21)]


def generate() -> tuple[list[dict], list[dict]]:
    rng = Random(SEED)
    daily = []
    for i, code in enumerate(CODES):
        states: list[str] = []
        while len(states) < len(DAYS):
            states.extend(["occupied"] * rng.randint(30, 180))
            states.extend(["available"] * rng.randint(1, 30))
        if i % 4 == 0:
            states[75:79] = ["unconfirmed"] * 4
        for index, day in enumerate(DAYS):
            changed = int(index > 0 and states[index - 1] != states[index])
            # Two edits restoring the prior status, without a vacancy at midnight.
            if i % 3 == 0 and index == 14:
                changed = 2
            daily.append({
                **MARK, "room_code": code, "date": day, "status": states[index],
                "has_ac": i % 5 == 0, "house": "front" if i < 10 else "back",
                "same_day_changes": changed,
            })

    logs = []
    for i in range(80):
        code, category = ((CODES[i % 3], "water") if i < 12 else (rng.choice(CODES), rng.choice(CATEGORIES)))
        start = rng.randrange(len(DAYS))
        end = start + rng.randint(1, 14)
        done = DAYS[end] if end < len(DAYS) else None
        logs.append({
            **MARK, "room_code": code, "category": category, "reported_day": DAYS[start],
            "done_day": done, "status": "done" if done else "in_progress",
        })
    return daily, logs


def summarize(daily: list[dict], logs: list[dict]) -> list[dict]:
    if not daily or not logs or any(row.get("label") != LABEL or row.get("is_simulated") is not True
                                   for row in daily + logs):
        raise ValueError("Semua baris wajib berlabel simulasi.")
    by_room = defaultdict(dict)
    for row in daily:
        key, day = row["room_code"], row["date"]
        if (key not in CODES or day not in DAYS or day in by_room[key]
                or row["status"] not in ("occupied", "available", "unconfirmed")):
            raise ValueError("Kamar, hari atau status tidak sah atau berulang.")
        by_room[key][day] = row
    if any(len(by_room[key]) != len(DAYS) for key in CODES):
        raise ValueError("Cakupan hari tidak lengkap.")
    categories = defaultdict(Counter)
    for log in logs:
        if (log["room_code"] not in by_room or log["reported_day"] not in DAYS
                or log["category"] not in CATEGORIES):
            raise ValueError("Laporan di luar kumpulan simulasi.")
        categories[log["room_code"]][log["category"]] += 1

    summaries = []
    for key in CODES:
        counts = Counter()
        ongoing, completed, flagged = 0, [], []
        started = False
        for day in DAYS:
            row = by_room[key][day]
            status = row["status"]
            counts[status] += 1
            if row["same_day_changes"] > 1:
                flagged.append(day)
            if status == "available":
                ongoing += 1
            else:
                if started and ongoing and status == "occupied":
                    completed.append(ongoing)
                ongoing = 0
                started = status == "occupied"
        summaries.append({
            **MARK, "room_code": key, "observed": counts.total(),
            "available": counts["available"], "unconfirmed": counts["unconfirmed"],
            "cycles": len(completed), "median_days": median(completed) if completed else None,
            "ongoing": ongoing, "review_days": flagged, "reports": categories[key].total(),
            "repeated": {k: v for k, v in sorted(categories[key].items()) if v >= 2},
        })
    return summaries


def run(root: Path = ROOT) -> Path:
    daily, logs = generate()
    summaries = summarize(daily, logs)
    out = root / SIMULATED.relative_to(ROOT) / NAME
    write_rows(out / "daily.csv", daily)
    write_rows(out / "maintenance.csv", logs)
    write_results(out / "cycles.json", {"seed": SEED, "rooms": summaries})
    lines = [
        "# Siklus pengisian ulang dan perawatan", "", f"**{LABEL}**", "",
        "Jalankan dari `ml` dengan `python -m pipelines.occupancy_cycles`. Seed 42. "
        "Contoh mencakup 20 kamar buatan pada 365 hari tahun 2025. Durasi hunian diacak antara 30–180 hari, "
        "kekosongan 1–30 hari. Batas tahun memotong periode. Disisipkan status belum terkonfirmasi "
        "dan koreksi yang pulih sebelum akhir hari. Dua belas laporan air pertama sengaja dipusatkan pada tiga kode.", "",
        f"{len(daily):,} hari-kamar menghasilkan {sum(s['cycles'] for s in summaries)} siklus teramati. "
        f"Ada {len(logs)} laporan dan {sum(bool(s['repeated']) for s in summaries)} kamar dengan kategori berulang."
        .replace(",", "."), "",
        "Satu siklus memerlukan status terisi di kedua sisi hari tersedia. Hari belum pasti memutus pengamatan. "
        "Median memakai durasi yang selesai saja. Kolom masih kosong memuat jumlah hari tersedia berturut-turut "
        "sampai akhir tahun. Koreksi dihitung sebagai hari yang perlu ditinjau. "
        "Kategori berulang memiliki sedikitnya dua laporan.", "",
        "| Kode | Siklus | Hari tersedia | Median hari kosong | Masih kosong | Belum pasti | Hari koreksi | Laporan | Kategori berulang |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
    ]
    for s in summaries:
        repeated = ", ".join(f"{k} ({v})" for k, v in s["repeated"].items()) or "—"
        med = str(s["median_days"]).replace(".", ",") if s["median_days"] is not None else "—"
        lines.append(f"| {s['room_code']} | {s['cycles']} | {s['available']} | {med} | {s['ongoing']} | "
                     f"{s['unconfirmed']} | {len(s['review_days'])} | {s['reports']} | {repeated} |")
    lines += ["", "Gunakan contoh ini untuk memeriksa rumus dan urutan peninjauan. "
              "Status tidak mengidentifikasi orang yang pindah. Laporan berulang tidak membuktikan penyebab kekosongan."]
    target = root / "docs" / "analysis" / f"{NAME}.md"
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    return target


if __name__ == "__main__":
    print(run())
