"""Synthetic maintenance events, monthly aggregation and rule-based schedule."""

from calendar import monthrange
from datetime import date, timedelta
from random import Random

from pipelines.simulation import LABEL, MARK, SEED

START = date(2023, 12, 1)
END = date(2026, 11, 30)
COSTS = {"Servis AC": (18, 30), "Inspeksi": (5, 10), "Air": (15, 55), "Listrik": (20, 70),
         "Pintu": (10, 40), "Atap": (30, 110)}


def shift(day, months):
    year, month = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(year, month + 1, min(day.day, monthrange(year, month + 1)[1]))


def generate():
    rng = Random(SEED)
    assets, events = [], []

    def add(code, category, done, kind):
        events.append({
            "event_id": f"JOB-{len(events) + 1:03d}", "room_code": code, "category": category,
            "reported_day": (done - timedelta(days=rng.randint(0, 4))).isoformat(),
            "done_day": done.isoformat(), "maintenance_type": kind,
            "cost": rng.randint(*COSTS[category]) * 5000, **MARK,
        })

    for i in range(20):
        code = f"SIM-{i + 1:02d}"
        interval = 3 if i in (0, 2) else 6
        service_day = rng.randint(5, 24)
        for month in range(i % interval, 36, interval):
            done = shift(START, month).replace(day=service_day)
            add(code, "Servis AC" if i < 4 else "Inspeksi", done, "scheduled")
        assets.append({"room_code": code, "has_ac": i < 4, "last_service": done.isoformat(),
                       "service_interval_months": interval, **MARK})
    while len(events) < 240:
        category = rng.choices(["Air", "Listrik", "Pintu", "Atap"], weights=[4, 3, 2, 1])[0]
        done = shift(START, rng.randrange(36)).replace(day=rng.randint(5, 28))
        add(rng.choice(assets)["room_code"], category, done, "repair")
    return assets, sorted(events, key=lambda event: (event["done_day"], event["event_id"]))


def validate(assets, events):
    if not assets or not events:
        raise ValueError("Data aset atau kegiatan kosong.")
    rooms, ids, latest = {}, set(), {}
    for row in [*assets, *events]:
        if row.get("is_simulated") is not True or row.get("label") != LABEL:
            raise ValueError("Label simulasi wajib ada.")
    for row in assets:
        if set(row) != {"room_code", "has_ac", "last_service", "service_interval_months", *MARK}:
            raise ValueError("Kolom aset simulasi tidak sesuai.")
        code = row["room_code"]
        if (not code or code in rooms or row["service_interval_months"] not in (3, 6)
                or type(row["has_ac"]) is not bool):
            raise ValueError("Aset ganda atau tidak sah.")
        rooms[code] = row
    for row in events:
        if set(row) != {"room_code", "event_id", "category", "reported_day", "done_day",
                        "maintenance_type", "cost", *MARK}:
            raise ValueError("Kolom kegiatan simulasi tidak sesuai.")
        code = row["room_code"]
        done = date.fromisoformat(row["done_day"])
        category, kind = row["category"], row["maintenance_type"]
        if (code not in rooms or not row["event_id"] or row["event_id"] in ids or category not in COSTS
                or type(row["cost"]) is not int or row["cost"] < 0 or kind not in ("scheduled", "repair")
                or not START <= date.fromisoformat(row["reported_day"]) <= done <= END):
            raise ValueError("Periksa kejadian, tanggal, kamar dan biaya.")
        ids.add(row["event_id"])
        if kind == "scheduled":
            if category != ("Servis AC" if rooms[code]["has_ac"] else "Inspeksi"):
                raise ValueError("Jenis servis tidak cocok.")
            latest[code] = max(latest.get(code, START), done)
        elif category in ("Servis AC", "Inspeksi"):
            raise ValueError("Jenis perbaikan tidak sesuai kategori.")
    if any(latest.get(code) != date.fromisoformat(row["last_service"]) for code, row in rooms.items()):
        raise ValueError("Servis terakhir tidak cocok dengan riwayat.")


def aggregate(events):
    months = {}
    for i in range(36):
        key = shift(START, i).isoformat()[:7]
        months[key] = {"month": key, "maintenance_cost": 0, "event_count": 0, "scheduled_cost": 0, **MARK}
    categories = {}
    for row in events:
        bucket = months[row["done_day"][:7]]
        bucket["event_count"] += 1
        bucket["maintenance_cost"] += row["cost"]
        if row["maintenance_type"] == "scheduled":
            bucket["scheduled_cost"] += row["cost"]
        category = row["category"]
        categories[category] = categories.get(category, 0) + row["cost"]
    total = sum(categories.values())
    cumulative = 0
    pareto = []
    for category, amount in sorted(categories.items(), key=lambda item: (-item[1], item[0])):
        cumulative += amount
        pareto.append({"category": category, "amount": amount,
                       "share": amount / total if total else None, "cumulative": cumulative / total if total else None})
    return list(months.values()), pareto


def schedule(assets):
    rows = []
    horizon = shift(END + timedelta(days=1), 6)
    for asset in assets:
        last = date.fromisoformat(asset["last_service"])
        plans = [("aset", asset["service_interval_months"])]
        if asset["has_ac"]:
            plans += [("AC 3 bulan", 3), ("AC 6 bulan", 6)]
        for scenario, interval in plans:
            due = shift(last, interval)
            count = 0
            # An overdue inspection is still a single open job at the start.
            current = max(due, END + timedelta(days=1))
            while current < horizon:
                count += 1
                current = shift(current, interval)
            rows.append({"room_code": asset["room_code"], "scenario": scenario, "interval": interval,
                         "next_due": due.isoformat(), "overdue": due <= END, "checks_six_months": count, **MARK})
    return sorted(rows, key=lambda row: (row["scenario"], row["next_due"], row["room_code"]))
