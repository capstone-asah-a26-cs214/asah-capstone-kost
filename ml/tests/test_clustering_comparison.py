import json
from copy import deepcopy

import numpy as np
import pytest
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.metrics import calinski_harabasz_score, davies_bouldin_score, silhouette_score
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

from pipelines.clustering_comparison import NAME, report, run
from pipelines.clustering_comparison.data import FEATURES, ID, features, generate, validate
from pipelines.clustering_comparison.evaluation import check_groups, compare
from pipelines.simulation import LABEL, ROOT


def test_complete_anonymous_ledger_and_corruption():
    contracts, bills = generate()
    validate(contracts, bills)
    assert len(contracts) == 200 and len(bills) == 1200
    assert all(set(c) == {ID, "start_month", "is_simulated", "label"} for c in contracts)
    assert all(row["is_simulated"] is True and row["label"] == LABEL for row in contracts + bills)
    assert {b["days_late"] > 0 for b in bills} == {True, False}
    for c, b in [([], bills), (contracts, []), (contracts, bills[1:]), (contracts * 2, bills), (contracts, bills * 2)]:
        with pytest.raises(ValueError):
            validate(c, b)
    for patch in [{"is_simulated": False}, {"due_day": "2026-02-31"}, {"amount_due": -3}, {ID: "other"},
                  {"amount_paid": 1}, {"label": ""}, {"days_late": -1}, {"occupation_group": "x"}]:
        with pytest.raises(ValueError):
            validate(contracts, [{**bills[0], **patch}, *bills[1:]])


def test_late_payment_is_censored_and_june_cannot_change_features():
    contracts, bills = generate()
    due = next(b for b in bills if b["billing_month"] == "2026-05")
    due.update(paid_day="2026-06-01", days_late=27, amount_paid=due["amount_due"])
    validate(contracts, bills)
    original = features(contracts, bills)
    due.update(paid_day=None, days_late=56, amount_paid=0)
    validate(contracts, bills)
    assert original == features(contracts, bills)
    for bill in bills:
        if bill["billing_month"] == "2026-06":
            bill.update(paid_day="2026-06-05", days_late=0, amount_paid=bill["amount_due"])
    validate(contracts, bills)
    assert original == features(contracts, bills)
    assert any(row["recency"] == 152 and row["unpaid"] == row["frequency"] == 0 for row in original)
    result = compare(original, bills)
    assert all(g["later_late_share"] == 0 for m in result["methods"].values() for g in m["profiles"])


def test_estimators_use_identical_features_and_accurate_scores():
    contracts, bills = generate()
    rows = features(contracts, bills)
    before = deepcopy(rows)
    result = compare(rows, bills)
    assert result["choice"] and result["reason"] is None and rows == before
    methods = result["methods"]
    assert set(methods) == {"K-Means", "Agglomerative"}
    assert len({item["matrix_sha256"] for item in methods.values()}) == 1
    with threadpool_limits(limits=1):
        x = StandardScaler().fit_transform([[r[k] for k in FEATURES] for r in rows])
        for name, model in [("K-Means", KMeans(3, random_state=42, n_init=20)),
                            ("Agglomerative", AgglomerativeClustering(3, linkage="ward"))]:
            labels = model.fit_predict(x)
            values = methods[name]
            assert values["silhouette"] == pytest.approx(silhouette_score(x, labels))
            assert values["davies_bouldin"] == pytest.approx(davies_bouldin_score(x, labels))
            assert values["calinski_harabasz"] == pytest.approx(calinski_harabasz_score(x, labels))
            assert -1 <= values["ari_min"] <= values["ari_mean"] <= 1
            assert [g["size"] for g in values["profiles"]] == np.bincount(labels).tolist()


def test_invalid_matrices_and_empty_groups_do_not_get_scores():
    item = {k: 1 for k in FEATURES}
    for rows in ([], [item] * 3, [item] * 8, [dict(item, recency=np.nan)] * 6):
        result = compare(rows, [])
        assert result["choice"] is None and result["methods"] == {}
        assert result["reason"] in report(result)
    for labels in ([0, 0, 1, 1], [0, 1], [0, 1, 2, 3]):
        with pytest.raises(ValueError):
            check_groups(np.arange(4).reshape(4, 1), np.array(labels))
    with pytest.raises(ValueError, match="variasi"):
        check_groups(np.array([[1], [1], [2], [3]]), np.array([0, 0, 1, 2]))


def test_repeated_runs_agree_with_published_artifacts(tmp_path):
    path = run(tmp_path)
    files = {p: p.read_bytes() for p in tmp_path.rglob("*") if p.is_file()}
    assert len(files) == 6
    run(tmp_path)
    assert all(p.read_bytes() == data for p, data in files.items())
    for file in files:
        if file.suffix != ".png":
            assert file.read_text(encoding="utf-8") == (ROOT / file.relative_to(tmp_path)).read_text(encoding="utf-8")
    assert LABEL in path.read_text(encoding="utf-8")
    result = json.loads((tmp_path / "data/simulated" / NAME / "results.json").read_text(encoding="utf-8"))
    assert result["choice"] and result["repeats"] == 20
    with pytest.raises(OSError):
        run(path)
