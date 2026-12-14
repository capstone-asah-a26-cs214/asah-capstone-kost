"""Compare two partitions of one standardized matrix. June is never a feature."""

from hashlib import sha256
from statistics import mean

import numpy as np
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.metrics import adjusted_rand_score, calinski_harabasz_score, davies_bouldin_score, silhouette_score
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

from pipelines.simulation import LABEL, SEED
from .data import FEATURES, ID, MONTHS

K = 3
METHODS = ("K-Means", "Agglomerative")
REPEATS = 20


def check_matrix(x):
    if x.ndim != 2 or len(x) <= K or x.shape[1] == 0 or not np.isfinite(x).all():
        raise ValueError("Perlu lebih dari tiga observasi dengan nilai hingga.")
    if len(np.unique(x, axis=0)) < K or np.any(np.ptp(x, axis=0) == 0):
        raise ValueError("Variasi fitur atau jumlah profil unik tidak memadai.")


def check_groups(x, labels):
    check_matrix(x)
    if labels.shape != (len(x),) or set(labels) != set(range(K)):
        raise ValueError("Perlu tepat tiga kelompok terisi dan satu label per observasi.")
    centers = [x[labels == i].mean(axis=0) for i in range(K)]
    if len(np.unique(centers, axis=0)) != K:
        raise ValueError("Pusat kelompok berimpit.")
    if not any(np.any(np.ptp(x[labels == i], axis=0)) for i in range(K)):
        raise ValueError("Tidak ada variasi di dalam kelompok untuk Calinski-Harabasz.")


def partition(x, name):
    check_matrix(x)
    model = (KMeans(n_clusters=K, random_state=SEED, n_init=20)
             if name == "K-Means" else AgglomerativeClustering(n_clusters=K, linkage="ward"))
    labels = model.fit_predict(x)
    check_groups(x, labels)
    return labels


def scores(x, labels):
    check_groups(x, labels)
    result = {
        "silhouette": float(silhouette_score(x, labels)),
        "davies_bouldin": float(davies_bouldin_score(x, labels)),
        "calinski_harabasz": float(calinski_harabasz_score(x, labels)),
    }
    if not all(np.isfinite(value) for value in result.values()):
        raise ValueError("Metrik tidak hingga.")
    return result


def profiles(rows, labels, later):
    groups = []
    for index in range(K):
        members = [row for row, label in zip(rows, labels, strict=True) if label == index]
        groups.append({
            "cluster": index, "size": len(members),
            **{key: mean(row[key] for row in members) for key in (*FEATURES, "unpaid", "on_time_share")},
            "later_late_share": mean(int(later[row[ID]]) for row in members),
        })
    return groups


def compare(rows, bills):
    raw = np.array([[row[f] for f in FEATURES] for row in rows], dtype=float)
    result = {
        "label": LABEL, "is_simulated": True, "seed": SEED, "features": list(FEATURES), "n": len(rows),
        "k": K, "repeats": REPEATS, "fraction": 0.8, "methods": {}, "choice": None, "reason": None,
        "parameters": {"scaler": "StandardScaler", "n_init": 20, "linkage": "ward", "metric": "euclidean"},
    }
    try:
        check_matrix(raw)
        x = StandardScaler().fit_transform(raw)
        check_matrix(x)
        fingerprint = sha256(x.astype("<f8").tobytes()).hexdigest()
        rng = np.random.default_rng(SEED)
        subsets = [np.sort(rng.choice(len(x), size=int(0.8 * len(x)), replace=False)) for _ in range(REPEATS)]
        # Both methods use the very same object and subsample indices.
        partitions = {}
        with threadpool_limits(limits=1):
            for name in METHODS:
                labels = partition(x, name)
                metrics = scores(x, labels)
                stability = []
                for subset in subsets:
                    sample = x[subset]
                    check_groups(sample, labels[subset])
                    stability.append(float(adjusted_rand_score(labels[subset], partition(sample, name))))
                partitions[name] = labels
                result["methods"][name] = {
                    "matrix_sha256": fingerprint, **metrics,
                    "ari_mean": mean(stability), "ari_min": min(stability),
                }
        # Only join the holdout period after both fits and all quality checks.
        later = {b[ID]: b["days_late"] > 0 for b in bills if b["billing_month"] == MONTHS[-1]}
        for name, labels in partitions.items():
            result["methods"][name]["profiles"] = profiles(rows, labels, later)
        result["choice"] = min(METHODS, key=lambda name: (
            -result["methods"][name]["silhouette"], result["methods"][name]["davies_bouldin"],
            -result["methods"][name]["calinski_harabasz"],
        ))
    except ValueError as error:
        result["reason"] = str(error)
        result["methods"] = {}
    return result
