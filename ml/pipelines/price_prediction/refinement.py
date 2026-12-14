"""Summarise archived v4 price errors for the owner without loading the estimator."""

from __future__ import annotations

import json
import math
from hashlib import sha256
from pathlib import Path
from statistics import fmean

from .training import (
    DEFAULT_ARTIFACTS_DIR, DEFAULT_CV_SPLITS, DEFAULT_SEED, DEFAULT_SUBDISTRICT_MIN_SUPPORT,
    EVAL_FILENAME, META_FILENAME, ML_ROOT, MODEL_FILENAME, PRICE_BANDS, TARGET_R2_THRESHOLD,
)

REPORT = ML_ROOT.parent / "docs" / "analysis" / "price-model-refinement.md"
V4_SHA256 = "5042468c97eba62e8d23a23ab0e95ec4e6ad8fcfab38d08b18b3314ef75e5b30"
# Both inputs and reconstructed means may already be rounded by half a unit.
PRECISION = {"r2": 6, "mae": 2, "rmse": 2, "mape_pct": 4}


def check(valid: bool) -> None:
    if not valid:
        raise ValueError("Bukti agregat v4 tidak konsisten.")


def number(value: object) -> float:
    check(type(value) in (float, int) and math.isfinite(value))
    return float(value)


def count(value: int) -> int:
    check(type(value) is int and value > 0)
    return value


def verify(evaluation: dict, meta: dict) -> tuple[dict, dict, dict, list[dict]]:
    data = evaluation["dataset"]
    check(evaluation["artifact_version"] == meta["artifact_version"] == "4.0.0")
    check(evaluation["iteration"] == meta["iteration"] == 4)
    check(evaluation["seed"] == meta["seed"] == DEFAULT_SEED and data["cv_splits"] == DEFAULT_CV_SPLITS)
    check(evaluation["target_r2_threshold"] == TARGET_R2_THRESHOLD)
    for key in ("sha256", "group_counts", "row_counts", "scraped_at_min", "scraped_at_max"):
        check(data[key] == meta["dataset"][key])
    check(len(data["sha256"]) == 64 and data["grouping_rule"] == meta["grouping_rule"])
    check(data["scraped_at_min"][:10] == data["scraped_at_max"][:10] == "2026-11-12")
    groups, rows = data["group_counts"], data["row_counts"]
    check(count(groups["train_groups"]) + count(groups["test_groups"]) == groups["total_groups"])
    n = count(rows["test_rows"])
    check(count(rows["train_rows"]) + n == rows["valid_rows"])
    audit = data["leakage_check"]
    check(groups["overlapping_groups"] == audit["overlapping_groups"] == 0)
    check(audit["test_used_for_selection"] is False and audit["location_features_fit_inside_folds"] is True)
    check(audit["forbidden_columns_verified"] is meta["forbidden_columns_verified"] is True)
    check("electricity_included" in meta["feature_columns"]["categorical"])

    choice, saved = evaluation["selection"], meta["selected_model"]
    check(choice["selection_basis"] == saved["selection_basis"] == "train_group_kfold_cv_r2_rupiah")
    key = choice["selected_config"]
    check(key == saved["config_name"] == "hist_gradient_boosting_log")
    models = evaluation["models"]
    best = models[key]
    check(best["best_params"] == saved["best_params"] == choice["selected_best_params"])
    cv, test = best["cv"], best["test"]
    means = {}
    for metric, digits in PRECISION.items():
        folds = cv[metric]["folds"]
        check(len(folds) == DEFAULT_CV_SPLITS)
        means[metric] = number(cv[metric]["mean"])
        check(abs(fmean(map(number, folds)) - means[metric]) <= 10 ** -digits)
        check(number(test[metric]) == choice[f"selected_test_{metric}"])
    check(means["r2"] == saved["cv_r2_mean"] == choice["selected_cv_r2_mean"])
    check(means["r2"] == max(number(m["cv"]["r2"]["mean"]) for m in models.values()))
    check(test["r2"] == saved["test_r2"] and choice["target_r2_met"] is (test["r2"] > TARGET_R2_THRESHOLD))

    bands = evaluation["error_by_price_band"]
    check([b["band"] for b in bands] == [label for label, _, _ in PRICE_BANDS])
    check(sum(count(b["n"]) for b in bands) == n)
    for band in bands:
        check(abs(number(band["bias"])) <= band["mae"])
    for metric in ("mae", "rmse", "mape_pct"):
        power = 2 if metric == "rmse" else 1
        combined = sum(b["n"] * number(b[metric]) ** power for b in bands) / n
        check(abs(combined ** (1 / power) - test[metric]) <= 10 ** -PRECISION[metric])

    areas = evaluation["error_by_subdistrict"]
    districts = areas["subdistricts"]
    check(areas["min_support"] == DEFAULT_SUBDISTRICT_MIN_SUPPORT)
    check(len({d["subdistrict"] for d in districts}) == len(districts) == areas["included_subdistricts_count"])
    check(sum(count(d["n"]) for d in districts) + areas["excluded_below_min_support_rows"] == n)
    (local,) = [d for d in districts if d["subdistrict"] == "Rungkut"]
    check(local["n"] >= DEFAULT_SUBDISTRICT_MIN_SUPPORT)
    for row in [means, test, local, *bands]:
        check(0 <= number(row["mae"]) <= number(row["rmse"]) and number(row["mape_pct"]) >= 0)
        if "band" not in row:
            check(number(row["r2"]) <= 1)
    return means, test, local, bands


def rupiah(value: float) -> str:
    return f"Rp{value:,.0f}".replace(",", ".")


def metrics(name: str, n: int, row: dict) -> str:
    r2 = f'{row["r2"]:.4f}'.replace(".", ",")
    pct = f'{row["mape_pct"]:.2f}'.replace(".", ",")
    return f'| {name} | {n} | {r2} | {rupiah(row["mae"])} | {rupiah(row["rmse"])} | {pct}% |'


def render(evaluation: dict, meta: dict) -> str:
    cv, test, local, bands = verify(evaluation, meta)
    data = evaluation["dataset"]
    rows = data["row_counts"]
    direction = []
    for band in bands:
        bias = band["bias"]
        sign = "lebih tinggi" if bias > 0 else "lebih rendah" if bias < 0 else "sama"
        direction.append(
            f'| {band["band"]} | {band["n"]} | {rupiah(band["mae"])} | {rupiah(abs(bias))} {sign} |'
        )
    reached = "tercapai" if test["r2"] > TARGET_R2_THRESHOLD else "belum tercapai"
    return f"""# Membaca perkiraan harga v4 untuk Rungkut

**Q7A · Bahan internal pemilik.** Pada {local["n"]} iklan uji di Rungkut, selisih absolut perkiraan dengan harga iklan rata-rata **{rupiah(local["mae"])} sebulan**. Selisih satu kamar bisa jauh lebih besar. Angka ini tidak memberi batas aman untuk menaikkan atau menurunkan sewa.

Sebelum memutuskan harga, periksa ukuran, AC, kamar mandi, biaya listrik, kondisi fisik dan tanggal informasi. Bandingkan harga bulanan dan harga per m² pada segmen serupa di [panel pengelola](../panduan-pengelola.md). Harga resmi tetap keputusan pengelola.

## Bukti historis

| Sampel | Baris | R² | MAE | RMSE | MAPE |
| --- | ---: | ---: | ---: | ---: | ---: |
{metrics("Surabaya, validasi silang latih", rows["train_rows"], cv)}
{metrics("Surabaya, uji historis", rows["test_rows"], test)}
{metrics("Rungkut, bagian dari uji", local["n"], local)}

MAE merangkum besar galat dalam rupiah per bulan. RMSE memberi bobot lebih pada kesalahan besar. MAPE mengukur galat absolut relatif terhadap harga iklan. R² mengukur kemampuan menjelaskan variasi harga. Target R² uji seluruh kota di atas 0,80 **{reached}**.

Utamakan hasil validasi silang. V4 dipilih dari rerata R² {data["cv_splits"]} lipatan latih yang memisahkan grup properti. Arsip mencatat {data["group_counts"]["total_groups"]} grup dan nol tumpang tindih latih dengan uji. Data uji pernah dilihat pada iterasi 1–3. Angka uji tidak memberi validasi independen baru.

## Arah selisih pada iklan uji seluruh Surabaya

| Harga iklan per bulan | Baris | MAE | Prediksi rata-rata dibanding iklan |
| --- | ---: | ---: | --- |
{chr(10).join(direction)}

Rentang mengikuti harga iklan yang diamati. Kolom terakhir memakai rata-rata prediksi dikurangi harga iklan. Jangan mengoreksi prediksi satu kamar dengan mengurangkan selisih kelompok. Potret Mamikos 12 November 2026 hanya mewakili iklan satu platform pada satu hari. Harga kesepakatan akhir tidak diketahui.

## Keputusan atas ide 8

Pertahankan v4. E0 di sini terbatas pada pemeriksaan bukti yang tersimpan. E1 sudah menjadi perilaku v4, dengan listrik tidak diketahui sebagai kategori tersendiri. Tahun bangunan tidak termasuk fitur v4.

Eksperimen v5 menunggu keputusan Q7B. Bila disetujui, ukur pemulihan listrik dengan menyembunyikan nilai yang diketahui pada validasi. E2 memerlukan informasi properti yang tersedia saat prediksi. E3 hanya boleh belajar dari fitur lipatan latih tanpa harga. Laporkan cakupan, akurasi dan galat regresi per segmen. Uji redundansi dan eliminasi fitur E4 di dalam CV serta bandingkan MLP E5 pada grup yang sama. Tentukan syarat pemilihan dari CV latih sebelum melihat hasil uji. Perubahan model aktif memerlukan keputusan tersendiri.

## Cara memeriksa

Dari `ml`, jalankan `python -m pipelines.price_prediction.refinement`. Pemeriksaan menggunakan `artifacts/price-eval.json`, `artifacts/price-model-meta.json` dan SHA-256 model v4. Seed pelatihan arsip {evaluation["seed"]}. Pemeriksaan mencocokkan ringkasan, rerata lipatan dan agregat rentang harga tanpa memuat model, membaca data mentah, memeriksa ulang setiap baris atau melatih ulang. Lihat [riwayat pemilihan](../model/prediksi-harga.md).
"""


def generate(source: Path = DEFAULT_ARTIFACTS_DIR, output: Path = REPORT) -> None:
    try:
        check(sha256((source / MODEL_FILENAME).read_bytes()).hexdigest() == V4_SHA256)
        evaluation = json.loads((source / EVAL_FILENAME).read_text(encoding="utf-8"))
        meta = json.loads((source / META_FILENAME).read_text(encoding="utf-8"))
        report = render(evaluation, meta)
    except (OSError, ValueError, TypeError, KeyError, AttributeError, OverflowError) as exc:
        raise ValueError("Bukti v4 tidak lengkap atau tidak konsisten. Laporan tidak ditulis.") from exc
    output.write_text(report, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    try:
        generate()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error)) from None
    print(REPORT)
