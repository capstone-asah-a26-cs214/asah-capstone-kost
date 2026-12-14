"""Grouped synthetic evaluation of filtering rules. No visitor input or model tuning."""

from __future__ import annotations

from collections import Counter
from pathlib import Path
from random import Random

from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support

from app.services.catalog_search import parse_catalog_search
from pipelines.simulation import LABEL, MARK, ROOT, SEED, SIMULATED, write_results, write_rows

NAME = "natural-language-room-search"
CLASSES = ["parsed", "ambiguous", "out_of_scope"]
CRITERIA = ["ac", "bathroom", "price_limit", "operator", "availability"]
# Each tuple is a distinct underlying request, labelled before realisation.
VALID = [
    (True, None, None, None, False), (False, None, None, None, False),
    (None, "inside", None, None, False), (None, "outside", None, None, False),
    (None, None, None, None, True), (True, "inside", None, None, True),
    (False, "outside", None, None, True), (None, "inside", 1_000_000, "lt", False),
    (True, None, 1_250_000, "lte", True), (False, None, 850_000, "lt", False),
    (None, None, 925_000, "lte", False), (True, "inside", 1_500_000, "lt", True),
    (False, "inside", 900_000, "lte", False), (False, "outside", 750_000, "lt", True),
    (None, "outside", 975_000, "lte", True), (True, "outside", 1_100_000, "lt", False),
    (False, None, 800_000, "lte", True), (True, "inside", 1_300_000, "lte", False),
    (None, None, 1_200_000, "lt", True), (None, "inside", 875_000, "lte", True),
]
UNCLEAR = ["AC atau non-AC", "KM dalam atau KM luar", "harga sekitar 900 ribu", "maksimal", "yang murah"]
UNRELATED = ["cuaca besok", "hotel lain", "aturan hewan", "jadwal bus", "cara masak nasi"]


def _money(price: int, variant: int) -> str:
    if variant == 0:
        return f"{price / 1_000_000:g} juta".replace(".", ",")
    if variant == 1:
        return f"Rp{price:,}".replace(",", ".")
    return f"{price // 1000}{['k', ' rb', ' ribu'][variant - 2]}"


def _valid_text(criteria: tuple, i: int) -> str:
    ac, bath, price, operator, available = criteria
    parts = [["kamar", "cari kmr", "butuh kost", "mau kamar", "tolong carikan kos"][i]]
    if available:
        parts.append(["tersedia", "masih kosong", "ready", "kosong", "yang bisa disewa"][i])
    if ac is not None:
        parts.append((["AC", "ber-AC", "pakai AC", "dengan AC", "berAC"] if ac else
                      ["non-AC", "tanpa AC", "gak pake AC", "tidak ada AC", "nonac"])[i])
    if bath:
        parts.append((["toilet dalam", "KM dalam", "kamar mandi dalam", "KMD", "km dalem"] if bath == "inside" else
                      ["toilet luar", "KM luar", "kamar mandi di luar", "kamar mandi luar", "km di luar"])[i])
    if price:
        parts.append((["di bawah", "kurang dari", "dibawah", "under", "di bawah"] if operator == "lt" else
                      ["maksimal", "maks", "budget", "sampai", "max"])[i])
        parts.append(_money(price, i))
    return " ".join(parts)


def generate() -> list[dict]:
    rows = []
    rng = Random(SEED)
    for label, groups in zip(CLASSES, (VALID, UNCLEAR, UNRELATED), strict=True):
        held = rng.sample(range(len(groups)), len(groups) // 5)
        for group, example in enumerate(groups):
            expected = example if label == "parsed" else (None, None, None, None, False)
            for i in range(5):
                if label == "parsed":
                    text = _valid_text(example, i)
                else:
                    text = ["{}", "cari {}", "tolong {}", "saya mau {}", "{} dong kak"][i].format(example)
                rows.append({
                    **MARK, "query": text, "expected_status": label,
                    **{f"expected_{k}": v for k, v in zip(CRITERIA, expected, strict=True)},
                    "paraphrase_group": f"{label}-{group:02}", "split": "test" if group in held else "dev",
                })
    return rows


def _measure(rows: list[dict]) -> dict:
    expected = [r["expected_status"] for r in rows]
    if set(expected) != set(CLASSES):
        raise ValueError("Kelas tidak lengkap.")
    parsed = [parse_catalog_search(r["query"]) for r in rows]
    got = [r.status for r in parsed]
    precision, recall, f1, _ = precision_recall_fscore_support(expected, got, labels=CLASSES, zero_division=0)
    expected_fields = [tuple(r["expected_" + key] for key in CRITERIA) for r in rows]
    fields = [(r.ac, r.bathroom, r.price_limit, r.operator, r.available_only) for r in parsed]
    per_field = {}
    for j, key in enumerate(CRITERIA):
        absent = False if key == "availability" else None
        labels = [values[j] for values in expected_fields]
        predictions = [values[j] for values in fields]
        match = sum(a == b and a is not absent for a, b in zip(labels, predictions, strict=True))
        count = sum(a is not absent for a in labels)
        applied = sum(b is not absent for b in predictions)
        per_field[key] = {
            "support": count, "predicted": applied, "precision": match / applied if applied else None,
            "recall": match / count if count else None,
        }
    budgets = [i for i, values in enumerate(expected_fields) if values[2] is not None]
    mismatches = [i for i in range(len(rows)) if expected[i] != got[i] or expected_fields[i] != fields[i]]
    return {
        "n": len(rows), "support": dict(Counter(expected)), "criteria": per_field,
        "accuracy": accuracy_score(expected, got), "precision": precision.tolist(),
        "recall": recall.tolist(), "macro_f1": float(f1.mean()),
        "confusion": confusion_matrix(expected, got, labels=CLASSES).tolist(),
        "exact_match": 1 - len(mismatches) / len(rows), "budget_cases": len(budgets),
        "budget_accuracy": (sum(expected_fields[i][2:4] == fields[i][2:4] for i in budgets) / len(budgets)
                            if budgets else None),
        "mismatches": [rows[i]["query"] for i in mismatches],
    }


def evaluate(rows: list[dict]) -> dict:
    parts = {name: [r for r in rows if r["split"] == name] for name in ("dev", "test")}
    if not rows or sum(map(len, parts.values())) != len(rows) or any(
        r.get("is_simulated") is not True or r.get("label") != LABEL for r in rows
    ):
        raise ValueError("Data simulasi tidak lengkap.")
    for key in ("paraphrase_group", "query"):
        if {r[key] for r in parts["dev"]} & {r[key] for r in parts["test"]}:
            raise ValueError("Pembagian grup tumpang tindih.")
    return {"seed": SEED, "classes": CLASSES, **{part: _measure(data) for part, data in parts.items()}}


def _score(value: float | None) -> str:
    return f"{value:.3f}" if value is not None else "Tidak ada penyebut"


def report(result: dict) -> str:
    lines = [
        "# Evaluasi pencarian kamar dengan kalimat", "", f"**{LABEL}**", "",
        "Dari `ml`, jalankan `python -m pipelines.catalog_search` dengan seed 42. "
        "Acuan berasal dari 20 kombinasi kriteria, lima maksud ambigu dan lima topik di luar cakupan, "
        "masing-masing dalam lima variasi. Sebanyak 20% grup per kelas disisihkan untuk uji. "
        "Parser memakai aturan tetap tanpa pelatihan. Tidak ada riwayat pengguna.", "",
        "Kecocokan penuh memerlukan jenis hasil dan kelima nilai sama dengan acuan. "
        "Akurasi batas mensyaratkan nominal serta operator benar pada pencarian dengan harga. "
        "Precision per kriteria membagi kecocokan nilai aktif dengan banyaknya nilai yang diterapkan. "
        "Recall membaginya dengan banyaknya nilai yang diminta. Non-AC dihitung sebagai nilai aktif. "
        "Matriks memakai baris acuan dan kolom prediksi, berurutan parsed, ambiguous, out_of_scope.",
    ]
    for part, title in (("dev", "Pengembangan"), ("test", "Uji")):
        s = result[part]
        lines += ["", f"## {title}", "",
                  f"{s['n']} kalimat. Kecocokan penuh {_score(s['exact_match'])}. Akurasi batas "
                  f"{_score(s['budget_accuracy'])} dari {s['budget_cases']} kasus harga. "
                  f"Akurasi kelas {_score(s['accuracy'])}, macro-F1 {_score(s['macro_f1'])}.", "",
                  "| Kelas | Jumlah | Precision | Recall | Matriks kebingungan |", "| --- | ---: | ---: | ---: | --- |"]
        for i, name in enumerate(CLASSES):
            lines.append(f"| {name} | {s['support'][name]} | {_score(s['precision'][i])} | "
                         f"{_score(s['recall'][i])} | {s['confusion'][i]} |")
        lines += ["", "| Kriteria | Diminta | Diterapkan | Precision | Recall |", "| --- | ---: | ---: | ---: | ---: |"]
        for name, values in s["criteria"].items():
            lines.append(f"| {name} | {values['support']} | {values['predicted']} | "
                         f"{_score(values['precision'])} | {_score(values['recall'])} |")
    lines += ["", "## Batas penggunaan", "",
              "Kata-kata templat beririsan dengan aturan. Lihat `metrics.json` untuk setiap ketidakcocokan. "
              "Saringan biasa tetap dibutuhkan untuk syarat lain. Pengujian keberhasilan pengguna belum dijalankan. "
              "Ukur proporsi peserta yang menemukan kamar sesuai syarat menggunakan contoh yang disepakati, "
              "tanpa menyimpan teks pencarian pribadi."]
    return "\n".join(lines) + "\n"


def run(root: Path = ROOT) -> Path:
    rows = generate()
    scores = evaluate(rows)
    out = root / SIMULATED.relative_to(ROOT) / NAME
    write_rows(out / "queries.csv", rows)
    write_results(out / "metrics.json", scores)
    target = root / "docs" / "analysis" / f"{NAME}.md"
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text(report(scores), encoding="utf-8", newline="\n")
    return target


if __name__ == "__main__":
    print(run())
