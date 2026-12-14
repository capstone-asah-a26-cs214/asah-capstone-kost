"""Offline, fixed-horizon demonstration of two randomized messages (Q5A)."""

import csv
import json
from datetime import date, timedelta
from math import ceil, erfc, sqrt
from pathlib import Path
from random import Random
from statistics import NormalDist

from pipelines.simulation import LABEL, ROOT, SEED

BASE, TARGET = 0.10, 0.15
ALPHA, POWER, PER_ARM = 0.05, 0.80, 800
CHANNELS = ("grup", "poster", "tautan")
SCENARIOS = ("effect", "null")
FIELDS = ("exposure_id", "variant", "channel", "day", "clicked", "scenario", "is_simulated", "label")
NORMAL = NormalDist()
NAME = "promotion-experiment-lab"
FIRST_DAY = date(2026, 11, 1)


def plan(a=BASE, b=TARGET, alpha=ALPHA, power=POWER):
    if not (0 < a < 1 and 0 < b < 1 and a != b and 0 < alpha < 1 and 0.5 < power < 1):
        raise ValueError("Periksa peluang, efek minimum, taraf dan daya rancangan.")
    mean = (a + b) / 2
    null_sd = sqrt(2 * mean * (1 - mean))
    effect_sd = sqrt(a * (1 - a) + b * (1 - b))
    cutoff = NORMAL.inv_cdf(1 - alpha / 2) * null_sd
    minimum = ceil(((cutoff + NORMAL.inv_cdf(power) * effect_sd) / (b - a)) ** 2)
    shift = sqrt(PER_ARM) * abs(b - a)
    # Both tails of the normal approximation under the design alternative.
    achieved = NORMAL.cdf((shift - cutoff) / effect_sd) + NORMAL.cdf((-cutoff - shift) / effect_sd)
    return {
        "p_a": a, "p_b": b, "alpha": alpha, "power": power,
        "minimum_per_arm": minimum, "minimum_total": 2 * minimum,
        "planned_per_arm": PER_ARM, "planned_power": achieved,
    }


def generate(scenario):
    if scenario not in SCENARIOS:
        raise ValueError("Skenario tidak dikenal.")
    rng = Random(f"{SEED}-{scenario}")
    variants = list("AB") * PER_ARM
    rng.shuffle(variants)
    for index, variant in enumerate(variants, 1):
        probability = TARGET if scenario == "effect" and variant == "B" else BASE
        yield {
            "exposure_id": f"{scenario}-{index:04d}", "variant": variant,
            "channel": rng.choice(CHANNELS), "day": (FIRST_DAY + timedelta(days=rng.randrange(28))).isoformat(),
            "clicked": int(rng.random() < probability), "scenario": scenario,
            "is_simulated": True, "label": LABEL,
        }


def counts(rows, scenario):
    totals = {arm: {"n": 0, "clicks": 0} for arm in "AB"}
    seen = set()
    for row in rows:
        if (set(row) != set(FIELDS) or row["is_simulated"] is not True or row["label"] != LABEL
                or row["scenario"] != scenario or scenario not in SCENARIOS or row["variant"] not in totals
                or row["channel"] not in CHANNELS or type(row["clicked"]) is not int or row["clicked"] not in (0, 1)):
            raise ValueError("Baris simulasi tidak sah.")
        key = row["exposure_id"]
        if not isinstance(key, str) or not key.startswith(scenario + "-") or key in seen:
            raise ValueError("ID paparan tidak sah atau berulang.")
        if not 0 <= (date.fromisoformat(row["day"]) - FIRST_DAY).days < 28:
            raise ValueError("Tanggal di luar rancangan.")
        seen.add(key)
        arm = totals[row["variant"]]
        arm["n"] += 1
        arm["clicks"] += row["clicked"]
    return totals


def evaluate(rows, scenario):
    totals = counts(rows, scenario)
    for arm in totals.values():
        arm["proportion"] = arm["clicks"] / arm["n"] if arm["n"] else None
    a, b = totals["A"], totals["B"]
    result = {
        "scenario": scenario, "is_simulated": True, "arms": totals,
        "difference": None, "relative": None, "interval": None, "z": None, "p_value": None,
        "reject": None, "reason": None, "relative_note": None,
    }
    if min(a["n"], b["n"]) == 0:
        result["reason"] = "Paparan belum cukup. Setidaknya satu kelompok kosong."
        return result
    pa, pb = a["proportion"], b["proportion"]
    diff = pb - pa
    result["difference"] = diff
    if pa:
        result["relative"] = diff / pa
    else:
        result["relative_note"] = "Perubahan relatif tidak dapat dihitung karena proporsi A nol."
    if min(a["n"], b["n"]) < plan()["minimum_per_arm"]:
        result["reason"] = "Paparan belum cukup untuk membandingkan varian."
    elif a["n"] != PER_ARM or b["n"] != PER_ARM:
        result["reason"] = "Ukuran belum sesuai rencana akhir. Tidak ada keputusan sementara."
    elif any(min(arm["clicks"], arm["n"] - arm["clicks"]) < 5 for arm in totals.values()):
        result["reason"] = "Jumlah klik atau tanpa klik kurang dari lima. Pendekatan normal ditahan."
    else:
        pooled = (a["clicks"] + b["clicks"]) / (a["n"] + b["n"])
        z = diff / sqrt(pooled * (1 - pooled) * (1 / a["n"] + 1 / b["n"]))
        margin = NORMAL.inv_cdf(1 - ALPHA / 2) * sqrt(pa * (1 - pa) / a["n"] + pb * (1 - pb) / b["n"])
        p_value = erfc(abs(z) / sqrt(2))
        result.update(z=z, p_value=p_value, interval=[diff - margin, diff + margin], reject=p_value < ALPHA)
    return result


def number(value, digits=2):
    return f"{value:.{digits}f}".replace(".", ",")


def report(results):
    design = results["design"]
    lines = [
        "# Laboratorium A/B pesan promosi", "", f"**Data simulasi. {LABEL}.**", "",
        "Demonstrasi ini hanya menguji metode. Dampak pesan terhadap calon penghuni belum diketahui. "
        "Jangan memilih pesan usaha berdasarkan angka di sini.", "",
        "## Rancangan sebelum pengamatan", "",
        "A menonjolkan harga dan ketersediaan. B menonjolkan fasilitas dan keterangan biaya "
        "terverifikasi. Satu unit adalah satu paparan sintetis independen dengan hasil klik biner.", "",
        "**[asumsi]** Peluang acuan 10%, target 15%, selisih minimum 5 poin persentase, "
        "α 5%, daya 80%, dua sisi, alokasi seimbang. Pada skenario pembanding kedua peluang 10%. "
        "Kanal dan hari diacak, tanpa pelacakan orang atau pesan yang dikirim.", "",
        "Ambil m sebagai rata-rata peluang. Jumlah per kelompok dibulatkan ke atas dari "
        "[(z₀,₉₇₅√(2m(1−m)) + z₀,₈√(pA(1−pA)+pB(1−pB))) / (pB−pA)]².", "",
        f"Kebutuhan minimum **{design['minimum_per_arm']} paparan per kelompok** "
        f"({design['minimum_total']} total). Rencana tetap {PER_ARM} per kelompok "
        f"({2 * PER_ARM} per skenario), daya pendekatan {number(design['planned_power'] * 100)}% "
        "untuk efek rancangan. Tidak ada penghentian dini.", "",
        "## Hasil simulasi", "",
        "H0 menyatakan peluang sama. H1 menyatakan peluang berbeda. Uji z dua sisi memakai proporsi "
        "gabungan di bawah H0. Interval Wald 95% untuk selisih B − A memakai galat baku terpisah. "
        "Perubahan relatif membagi selisih dengan proporsi A.", "",
    ]
    for item in results["scenarios"]:
        title = "Selisih rancangan" if item["scenario"] == "effect" else "Tanpa efek yang ditanamkan"
        lines += [f"### {title}", "", "| Pesan | Paparan | Klik | Proporsi |", "| --- | ---: | ---: | ---: |"]
        for name, arm in item["arms"].items():
            rate = "—" if arm["proportion"] is None else number(100 * arm["proportion"], 3) + "%"
            lines.append(f"| {name} | {arm['n']} | {arm['clicks']} | {rate} |")
        lines.append("")
        if item["relative_note"]:
            lines += [item["relative_note"], ""]
        if item["reason"]:
            lines += [item["reason"], ""]
            continue
        low, high = item["interval"]
        lines += [
            f"Selisih {number(100 * item['difference'], 3)} poin persentase "
            f"(IK 95% {number(100 * low)} hingga {number(100 * high)} poin), "
            f"perubahan relatif {number(100 * item['relative'])}%. "
            f"Statistik z {number(item['z'], 4)}, nilai p {number(item['p_value'], 6)}.", "",
            "H0 ditolak pada taraf 5% dalam simulasi ini." if item["reject"] else
            "Bukti belum cukup untuk menolak H0 pada taraf 5%. Hal ini tidak membuktikan kedua pesan setara.", "",
        ]
    lines += [
        "## Batas dan pengulangan", "",
        "Perbedaan dipengaruhi peluang yang ditetapkan dan pengacakan. Satu realisasi tanpa efek tidak "
        "mengukur tingkat kesalahan jangka panjang. **[asumsi]** Uji ditahan bila ada sel di bawah lima, "
        "jumlah paparan kurang atau alokasi akhir menyimpang.", "",
        "Dua puluh kamar tidak mencukupi bila kamar dijadikan unit. Agregat kunjungan dan klik usaha "
        "belum memasangkan paparan acak dengan respons independen. Pengguna dapat mengklik berulang. "
        "Percobaan langsung memerlukan persetujuan dan rancangan pencatatan tersendiri.", "",
        "Dari `ml/` jalankan `python -m pipelines.promotion_experiment`. "
        f"Seed {SEED}. [Hasil terstruktur](../../data/simulated/{NAME}/results.json) dan "
        "[notebook](../../ml/notebooks/eksperimen-promosi.ipynb).",
    ]
    return "\n".join(lines) + "\n"


def run(root: Path = ROOT):
    design = plan()
    datasets = {key: list(generate(key)) for key in SCENARIOS}
    result = {
        "label": LABEL, "is_simulated": True, "seed": SEED, "design": design,
        "scenarios": [evaluate(rows, key) for key, rows in datasets.items()],
    }
    target = root / "data/simulated" / NAME
    target.mkdir(parents=True, exist_ok=True)
    for key, rows in datasets.items():
        with (target / f"{key}.csv").open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=FIELDS, lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
    (target / "results.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8", newline="\n",
    )
    analysis = root / "docs/analysis" / f"{NAME}.md"
    analysis.parent.mkdir(parents=True, exist_ok=True)
    analysis.write_text(report(result), encoding="utf-8", newline="\n")
    return analysis


if __name__ == "__main__":
    print(LABEL, run())
