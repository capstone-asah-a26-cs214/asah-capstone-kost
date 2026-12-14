"""Expanding-window backtest. Each origin sees only earlier months."""

from datetime import date
from math import sqrt
from statistics import mean

import numpy as np
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from pipelines.simulation import LABEL
from .data import shift

HISTORY = 24
LAGS = [1, 2, 3, 12]
METHODS = ("Bulan terakhir", "Rata-rata 3 bulan", "Ridge")


def predict(history):
    def inputs(i):
        return [history[i - lag] for lag in LAGS]

    first = max(LAGS)
    model = make_pipeline(StandardScaler(), Ridge(alpha=1.0))
    model.fit([inputs(i) for i in range(first, len(history))], history[first:])
    regression = float(model.predict([inputs(len(history))])[0])
    return dict(zip(METHODS, [history[-1], mean(history[-3:]), max(0, regression)], strict=True))


def errors(actual, predicted):
    delta = np.asarray(predicted) - np.asarray(actual)
    total = sum(actual)
    return {
        "mae": float(np.abs(delta).mean()), "rmse": sqrt(float((delta**2).mean())),
        "wape": float(np.abs(delta).sum() / total) if total else None,
        "note": None if total else "WAPE tidak tersedia karena jumlah aktual nol.",
    }


def evaluate(months):
    if not months:
        raise ValueError("Rekap bulanan kosong.")
    if any(set(row) != {"month", "maintenance_cost", "event_count", "scheduled_cost", "is_simulated", "label"}
           for row in months):
        raise ValueError("Kolom rekap simulasi tidak sesuai.")
    start = date.fromisoformat(months[0]["month"] + "-01")
    for i, row in enumerate(months):
        if (row["month"] != shift(start, i).isoformat()[:7] or row["is_simulated"] is not True
                or row["label"] != LABEL or row["scheduled_cost"] > row["maintenance_cost"]
                or any(type(row[k]) is not int or row[k] < 0 for k in ("maintenance_cost", "scheduled_cost", "event_count"))):
            raise ValueError("Urutan bulan, biaya atau penanda simulasi tidak sah.")
    if len(months) <= HISTORY:
        return {"reason": "Perlu 24 bulan latih dan sedikitnya satu bulan uji. Hanya rekap deskriptif."}
    costs = [m["maintenance_cost"] for m in months]
    folds = [
        {"target": months[i]["month"], "through": months[i-1]["month"],
         "actual": costs[i], "predicted": predict(costs[:i])}
        for i in range(HISTORY, len(months))
    ]
    scores = {name: errors(costs[HISTORY:], [f["predicted"][name] for f in folds]) for name in METHODS}
    choice = min(METHODS, key=lambda name: (scores[name]["mae"], scores[name]["rmse"]))
    return {"reason": None, "folds": folds, "scores": scores, "choice": choice,
            "month": shift(start, len(months)).isoformat()[:7], "next": predict(costs)}
