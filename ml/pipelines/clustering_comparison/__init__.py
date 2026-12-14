"""Spec 9. Run from ml with python -m pipelines.clustering_comparison."""

import csv
import json
from pathlib import Path

from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure

from pipelines.simulation import LABEL, ROOT
from .data import features, generate, validate
from .evaluation import compare

NAME = "clustering-comparison"


def chart(result, path):
    figure = Figure(figsize=(10, 4.6), layout="constrained")
    FigureCanvasAgg(figure)
    figure.suptitle(f"Keterlambatan per kelompok • {LABEL}", weight="bold")
    for ax, (name, metrics) in zip(figure.subplots(1, 2), result["methods"].items(), strict=True):
        groups = metrics["profiles"]
        for shift, key, color, title in [
            (-0.18, "on_time_share", "#195481", "Januari–Mei"),
            (0.18, "later_late_share", "#af530e", "Juni"),
        ]:
            values = [(1 - row[key] if key == "on_time_share" else row[key]) * 100 for row in groups]
            bars = ax.bar([g["cluster"] + shift for g in groups], values, width=0.36, color=color, label=title)
            ax.bar_label(bars, fmt="%.1f", padding=2, fontsize=9)
        ax.set(ylim=(0, 116), ylabel="Tagihan terlambat (%)", title=name)
        ax.set_xticks(range(len(groups)), [f"G{g['cluster']} (n={g['size']})" for g in groups])
        ax.spines[["top", "right"]].set_visible(False)
        ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.10), ncols=2, frameon=False)
    figure.savefig(path, dpi=140)


def fmt(value, digits=3):
    return f"{value:.{digits}f}".replace(".", ",")


def report(result):
    lines = [
        "# Spec 9 — Pola pembayaran sintetis", "", f"**Data simulasi. {LABEL}.**", "",
        "Tujuan latihan ini adalah membantu pengelola memahami cara memeriksa catatan jatuh tempo secara manual. "
        "Tidak ada penilaian terhadap orang atau perkiraan tunggakan usaha.", "",
        "## Data dan waktu pengamatan", "",
        "**[asumsi]** 200 kode kontrak buatan, enam tagihan per kontrak, Januari–Juni 2026. "
        "Empat skenario sama besar mencakup tepat waktu, kadang terlambat, sering terlambat dan belum lunas. "
        "Nominal diacak terpisah dari skenario. Tidak ada demografi. Validasi memeriksa label, tanggal, "
        "nominal dan satu tagihan per kontrak per bulan sebelum pelatihan.", "",
        "Per 31 Mei, R mengukur hari sejak jatuh tempo terakhir yang terlewat (152 jika selalu tepat waktu), "
        "F menghitung tagihan terlambat dan M adalah sisa tagihan dibagi total yang sudah ditagihkan. "
        "Rasio mengurangi pengaruh perbedaan harga. Median hari terlambat dihitung dari keterlambatan positif "
        "atau nol jika tidak ada. Lama tunggakan terbuka berhenti pada tanggal acuan. Proporsi tepat waktu "
        "hanya untuk deskripsi agar frekuensi tidak digunakan dua kali.", "",
        "## Perbandingan", "",
        "**[asumsi]** StandardScaler satu kali pada empat fitur yang sama. K-Means (20 inisialisasi) dan "
        "Agglomerative (Ward) masing-masing tiga kelompok, jarak Euclidean. Seed 42. "
        "Stabilitas membandingkan label penuh terhadap pelatihan ulang pada 20 subsampel identik "
        "berisi 80% kontrak tanpa pengembalian menggunakan Adjusted Rand Index (ARI).", "",
    ]
    if result["reason"]:
        return "\n".join(lines + ["Perbandingan ditahan. " + result["reason"], ""])
    lines += [
        "| Metode | Silhouette ↑ | Davies-Bouldin ↓ | Calinski-Harabasz ↑ | ARI rata-rata | ARI terendah |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for name, stats in result["methods"].items():
        keys = ("silhouette", "davies_bouldin", "calinski_harabasz", "ari_mean", "ari_min")
        lines.append(f"| {name} | " + " | ".join(fmt(stats[k]) for k in keys) + " |")
    lines += [
        "", f"**{result['choice']}** dipilih untuk ilustrasi menurut Silhouette tertinggi. "
        "Jika seri, urutkan menurut Davies-Bouldin terendah lalu Calinski-Harabasz tertinggi. "
        "Panah menunjukkan arah yang lebih baik. ARI mendekati satu menunjukkan kelompok lebih konsisten "
        "ketika sebagian sampel dikeluarkan.", "",
        "## Profil dan pemeriksaan periode berikutnya", "",
        "Nilai berikut adalah rata-rata per kelompok. R dan median keterlambatan dalam hari, F dalam jumlah "
        "tagihan, M dalam persen. Juni baru dibuka setelah pengelompokan. Kode G hanya berlaku dalam satu metode.", "",
        "| Metode | Grup | n | R | F | M (%) | Median hari | Tepat waktu Jan–Mei (%) | Terlambat Juni (%) |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for name, stats in result["methods"].items():
        for g in stats["profiles"]:
            values = (g["recency"], g["frequency"], g["unpaid_share"] * 100, g["median_late"],
                      g["on_time_share"] * 100, g["later_late_share"] * 100)
            lines.append(f"| {name} | G{g['cluster']} | {g['size']} | " + " | ".join(fmt(v, 2) for v in values) + " |")
    example = max(result["methods"][result["choice"]]["profiles"], key=lambda g: g["unpaid_share"])
    lines += [
        "", "![Keterlambatan simulasi selama pembentukan kelompok dan pada Juni](figures/clustering-comparison.png)", "",
        f"Pada {result['choice']}, G{example['cluster']} memiliki rata-rata porsi belum lunas tertinggi "
        f"({fmt(example['unpaid_share'] * 100, 2)}%). Dalam latihan, mulai dengan mencocokkan bukti "
        "pembayaran dengan tanggal serta sisa nominal di buku sebelum melakukan tindak lanjut manual.", "",
        "Pola ini dipengaruhi pembangkit dan jendela pengamatan pendek. Empat skenario pembangkit tidak harus "
        "bertepatan dengan tiga kelompok. Data Juni hanya pemeriksaan deskriptif satu bulan. Hasil ini tidak "
        "membuktikan kemampuan memprediksi keterlambatan atau kelayakan seorang penghuni.", "",
        "Jalankan `python -m pipelines.clustering_comparison` dari `ml/`. "
        "[Metrik dan sidik matriks](../../data/simulated/clustering-comparison/results.json) • "
        "[Kamus data](../../data/data-dictionary.md).",
    ]
    return "\n".join(lines) + "\n"


def run(root: Path = ROOT):
    contracts, bills = generate()
    validate(contracts, bills)
    rows = features(contracts, bills)
    result = compare(rows, bills)
    folder = root / "data/simulated" / NAME
    folder.mkdir(parents=True, exist_ok=True)
    for name, records in [("contracts", contracts), ("bills", bills), ("features", rows)]:
        with (folder / f"{name}.csv").open("w", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=list(records[0]), lineterminator="\n")
            writer.writeheader()
            writer.writerows(records)
    (folder / "results.json").write_text(
        json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2) + "\n", encoding="utf-8", newline="\n",
    )
    analysis = root / "docs/analysis"
    (analysis / "figures").mkdir(parents=True, exist_ok=True)
    if result["choice"]:
        chart(result, analysis / "figures" / f"{NAME}.png")
    output = analysis / f"{NAME}.md"
    output.write_text(report(result), encoding="utf-8", newline="\n")
    return output
