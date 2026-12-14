"""Q4A. Synthetic maintenance costs and an independent inspection calendar."""
from pathlib import Path

from pipelines.simulation import LABEL, ROOT, SEED, write_results, write_rows
from .data import aggregate, generate, schedule, validate
from .forecast import evaluate

NAME = "maintenance-budget-forecast"


def money(value):
    return f"Rp{value:,.0f}".replace(",", ".")


def percent(value):
    return "—" if value is None else f"{100 * value:.2f}%".replace(".", ",")


def report(pareto, calendar, forecast):
    lines = [
        "# Biaya perawatan dan jadwal pemeriksaan", "", f"**Data simulasi. {LABEL}.**", "",
        "Gunakan contoh ini untuk berlatih memisahkan pekerjaan terjadwal dari kebutuhan dana. "
        "Nominal tidak mewakili tarif teknisi. Konfirmasikan kebutuhan dan interval dengan teknisi "
        "atau panduan perangkat sebelum membuat jadwal sebenarnya.", "",
        "## Pengeluaran simulasi menurut kategori", "",
        "**[asumsi]** Desember 2023 hingga November 2026, 20 aset termasuk empat AC, 240 kejadian. "
        "Biaya dihitung sekali saat pekerjaan selesai. Biaya terjadwal sudah termasuk dalam total.", "",
        "| Kategori | Biaya | Porsi | Kumulatif |", "| --- | ---: | ---: | ---: |",
    ]
    for row in pareto:
        lines.append(f"| {row['category']} | {money(row['amount'])} | {percent(row['share'])} | "
                     f"{percent(row['cumulative'])} |")
    total = sum(r["amount"] for r in pareto)
    lines += ["", f"Total {money(total)}. " + (
        f"Mulai pemeriksaan rincian biaya dari {pareto[0]['category']} yang porsinya paling besar."
        if total else "Porsi tidak dapat dihitung karena total nol."
    ), "", "## Jadwal pemeriksaan", "",
        "Tanggal dihitung dari servis terakhir. Untuk Desember 2026 hingga Mei 2027, pekerjaan yang "
        "sudah jatuh tempo dihitung sekali di awal, lalu interval dihitung dari pemeriksaan tersebut. "
        "Jangan menjumlahkan dua skenario alternatif dengan jadwal aset.", "",
        "| Aset AC | Jadwal aset | Interval 3 bulan | Interval 6 bulan |",
        "| --- | --- | --- | --- |",
    ]
    for code in sorted({r["room_code"] for r in calendar if r["scenario"] != "aset"}):
        dates = {r["scenario"]: r["next_due"] + (" (lewat)" if r["overdue"] else "")
                 for r in calendar if r["room_code"] == code}
        lines.append(f"| {code} | {dates['aset']} | {dates['AC 3 bulan']} | {dates['AC 6 bulan']} |")
    for scenario in ("AC 3 bulan", "AC 6 bulan"):
        checks = sum(r["checks_six_months"] for r in calendar if r["scenario"] == scenario)
        lines += ["", f"Skenario {scenario} menghasilkan {checks} pemeriksaan AC dalam enam bulan."]
    lines += ["", "[Jadwal seluruh aset dan skenario](../../data/simulated/maintenance-budget-forecast/schedule.csv).",
              "", "## Proyeksi satu bulan", ""]
    if forecast["reason"]:
        lines.append(forecast["reason"])
    else:
        lines += [
            f"**[asumsi]** Latih mulai 24 bulan dan perluas satu bulan tiap putaran. "
            f"Ada {len(forecast['folds'])} bulan uji, {forecast['folds'][0]['target']} sampai "
            f"{forecast['folds'][-1]['target']}. Setiap pembanding melihat riwayat yang sama. "
            "Ridge (α 1) memakai lag 1, 2, 3 dan 12 bulan, dibakukan hanya pada data latih. "
            "Nilai negatif dibatasi ke nol.", "",
            f"| Metode | MAE | RMSE | WAPE | Estimasi {forecast['month']} |",
            "| --- | ---: | ---: | ---: | ---: |",
        ]
        for name, score in forecast["scores"].items():
            lines.append(f"| {name} | {money(score['mae'])} | {money(score['rmse'])} | "
                         f"{percent(score['wape'])} | {money(forecast['next'][name])} |")
        best = forecast["choice"]
        if forecast["scores"][best]["note"]:
            lines += ["", forecast["scores"][best]["note"]]
        lines += [
            "", f"Pilihan ilustrasi menurut MAE terendah adalah **{best}**. Bila seri, dahulukan RMSE lebih kecil. "
            "MAE adalah rata-rata besar kesalahan, RMSE memberi bobot lebih pada galat besar. "
            "WAPE membagi jumlah galat absolut dengan total aktual. Dibulatkan ke rupiah terdekat.", "",
            "Metode dipilih dari periode evaluasi yang sama. Galat tersebut tidak menjamin akurasi pada "
            "bulan mendatang. Jadwal di atas terpisah dari estimasi total. Jangan menambahkan biayanya lagi.",
        ]
    lines += [
        "", "Jalankan `python -m pipelines.maintenance_budget` dari `ml/`, seed 42. "
        "[Hasil per bulan](../../data/simulated/maintenance-budget-forecast/results.json) dan "
        "[kamus data](../../data/data-dictionary.md).", "",
    ]
    return "\n".join(lines)


def run(root: Path = ROOT):
    assets, events = generate()
    validate(assets, events)
    months, pareto = aggregate(events)
    calendar = schedule(assets)
    forecast = evaluate(months)
    folder = root / "data/simulated" / NAME
    for name, rows in [("assets", assets), ("events", events), ("monthly", months), ("schedule", calendar)]:
        write_rows(folder / f"{name}.csv", rows)
    write_results(folder / "results.json", {"seed": SEED, "pareto": pareto, "forecast": forecast})
    path = root / "docs/analysis" / f"{NAME}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(report(pareto, calendar, forecast), encoding="utf-8", newline="\n")
    return path
