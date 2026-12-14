"""Synthetic invoices and a reconstruction using only information known at cutoff."""

from datetime import date, timedelta
from random import Random
from statistics import median

from pipelines.simulation import LABEL, SEED

CUTOFF = date(2026, 5, 31)
END = date(2026, 6, 30)
MONTHS = tuple(f"2026-{i:02d}" for i in range(1, 7))
MARK = {"is_simulated": True, "label": LABEL}
FEATURES = ("recency", "frequency", "unpaid_share", "median_late")
ID = "synthetic_contract_id"
BILL_FIELDS = {ID, "billing_month", "due_day", "paid_day", "amount_due", "amount_paid", "days_late", *MARK}


def generate():
    rng = Random(SEED)
    # Late probability, then probability of remaining unpaid conditional on lateness.
    patterns = [(0, 0), (0.25, 0), (0.8, 0.05), (0.85, 0.55)] * 50
    rng.shuffle(patterns)
    contracts, bills = [], []
    for i, (late, unpaid) in enumerate(patterns, 1):
        code = f"SIM-{i:04d}"
        contracts.append({ID: code, "start_month": MONTHS[0], **MARK})
        amount = rng.choice([750_000, 900_000, 1_100_000])
        for month in MONTHS:
            due = date.fromisoformat(month + "-05")
            if rng.random() < late:
                paid = None if rng.random() < unpaid else due + timedelta(days=rng.randint(1, 25))
            else:
                paid = due - timedelta(days=rng.randint(0, 4))
            bills.append({
                ID: code, "billing_month": month, "due_day": due.isoformat(),
                "paid_day": paid.isoformat() if paid else None, "amount_due": amount,
                "amount_paid": amount if paid else 0, "days_late": max(0, ((paid or END) - due).days), **MARK,
            })
    return contracts, bills


def validate(contracts, bills):
    if not contracts or not bills:
        raise ValueError("Data simulasi kosong.")
    ids = set()
    for row in contracts:
        code = row.get(ID)
        if (set(row) != {ID, "start_month", *MARK} or row["is_simulated"] is not True or row["label"] != LABEL
                or row["start_month"] != MONTHS[0] or code in ids or not isinstance(code, str)
                or len(code) != 8 or not code.startswith("SIM-") or not code[4:].isdigit()):
            raise ValueError("Kontrak simulasi tidak sah atau ganda.")
        ids.add(code)
    seen = set()
    for bill in bills:
        pair = bill.get(ID), bill.get("billing_month")
        if (set(bill) != BILL_FIELDS or bill["is_simulated"] is not True or bill["label"] != LABEL
                or pair in seen or pair[0] not in ids or pair[1] not in MONTHS):
            raise ValueError("Tagihan simulasi ganda, tidak berlabel atau kontrak tidak cocok.")
        seen.add(pair)
        due = date.fromisoformat(bill["due_day"])
        paid = date.fromisoformat(bill["paid_day"]) if bill["paid_day"] is not None else None
        if due.isoformat() != pair[1] + "-05" or (paid and not due.replace(day=1) <= paid <= END):
            raise ValueError("Tanggal tagihan tidak sah.")
        if (any(type(bill[key]) is not int for key in ("amount_due", "amount_paid", "days_late"))
                or bill["amount_due"] <= 0 or bill["amount_paid"] != (bill["amount_due"] if paid else 0)
                or bill["days_late"] != max(0, ((paid or END) - due).days)):
            raise ValueError("Nominal atau lama keterlambatan tidak konsisten.")
    if len(seen) != len(ids) * len(MONTHS):
        raise ValueError("Ada bulan yang tidak lengkap.")


def features(contracts, bills):
    # Do not trust the June ledger's final days_late or amount_paid for May.
    history = {row[ID]: [] for row in contracts}
    for bill in bills:
        due = date.fromisoformat(bill["due_day"])
        if due > CUTOFF:
            continue
        paid = date.fromisoformat(bill["paid_day"]) if bill["paid_day"] else None
        settled = paid is not None and paid <= CUTOFF
        days = max(0, ((paid if settled else CUTOFF) - due).days)
        history[bill[ID]].append((due, days, bill["amount_due"], settled))

    rows = []
    for code, items in sorted(history.items()):
        delayed = [(due, days) for due, days, _, _ in items if days]
        unpaid = sum(total for _, _, total, settled in items if not settled)
        last = max((due for due, _ in delayed), default=None)
        window = (CUTOFF - date.fromisoformat(MONTHS[0] + "-01")).days + 1
        rows.append({
            ID: code, "recency": (CUTOFF - last).days if last else window + 1, "frequency": len(delayed),
            "unpaid": unpaid, "unpaid_share": unpaid / sum(total for _, _, total, _ in items),
            "median_late": median(days for _, days in delayed) if delayed else 0,
            "on_time_share": 1 - len(delayed) / len(items), **MARK,
        })
    return rows
