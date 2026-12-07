"""Synthetic tests for Spec 7 room-data-analysis (pipelines.market_analysis)."""

from __future__ import annotations

import csv
import json
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from pipelines.market_analysis import MarketAnalysisError, run_market_analysis
from pipelines.market_analysis.__main__ import main as cli_main
from pipelines.market_analysis.schema import (
    INSUFFICIENT_DATA_LABEL,
    KOST_PLACEHOLDER_VALUE,
    SUFFICIENT_DATA_LABEL,
)

ML_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ML_ROOT.parent


def _write_synthetic_price_eval(path: Path) -> Path:
    payload = {
        "iteration": 3,
        "dataset": {
            "sha256": "synthetic-sha-different",
            "row_counts": {"valid_rows": 100},
            "group_counts": {"total_groups": 90},
        },
        "selection": {
            "selected_config": "hist_gradient_boosting_log",
            "selected_cv_r2_mean": 0.732132,
            "selected_test_r2": 0.767004,
            "selected_test_mae": 167886.61,
        },
        "permutation_importance": {
            "total_features_evaluated": 84,
            "top_features": [
                {"feature": "fac_room_ac", "importance_mean": 0.496912, "importance_std": 0.016894},
                {"feature": "size_m2", "importance_mean": 0.045396, "importance_std": 0.005119},
            ],
        },
    }
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return path


def _build_synthetic_market_csv(path: Path, *, include_small_cell: bool = True) -> Path:
    """Create a synthetic Surabaya-like CSV with known coordinates, facilities, and prices."""
    rng = np.random.default_rng(2026)

    # 6 synthetic subdistricts around distinct centroids (none are Kost Umik Susi real coords)
    sub_centers = {
        "KecAlpha": (-7.3200, 112.7800),
        "KecBeta": (-7.3350, 112.7850),
        "KecGamma": (-7.2950, 112.7900),
        "KecDelta": (-7.3250, 112.7550),
        "KecEpsilon": (-7.3150, 112.7350),
        "KecZeta": (-7.2850, 112.7350),
    }

    records: list[dict[str, object]] = []
    idx = 0
    for sub, (base_lat, base_lon) in sub_centers.items():
        for is_ac in (0, 1):
            for is_kmd in (0, 1):
                # Deliberately make KecBeta + AC + KM Luar small (n=5 < 10) to test n>=10 suppression
                if include_small_cell and sub == "KecBeta" and is_ac == 1 and is_kmd == 0:
                    count = 5
                else:
                    count = 20

                for k in range(count):
                    idx += 1
                    lat = round(base_lat + float(rng.uniform(-0.004, 0.004)), 6)
                    lon = round(base_lon + float(rng.uniform(-0.004, 0.004)), 6)
                    has_wifi = 1 if (k % 5 != 0) else 0
                    size_m2 = float([9.0, 12.0, 16.0][k % 3])
                    # Give KecAlpha KM Luar few 'tidak' rows (n=4 < 10) to test electricity n>=10 suppression
                    if sub == "KecAlpha" and is_kmd == 0:
                        elec_status = "tidak" if k < 4 else ("termasuk" if k < 12 else "tidak_diketahui")
                    else:
                        elec_status = ["termasuk", "tidak", "tidak_diketahui"][k % 3]
                    base_price = 650_000 + (550_000 * is_ac) + (200_000 * is_kmd) + (80_000 * has_wifi)
                    price = int(round((base_price + float(rng.normal(0, 40_000))) / 10_000) * 10_000)
                    price = max(350_000, price)
                    records.append(
                        {
                            "listing_id": f"SYNTH_LISTING_{idx:05d}",
                            "url": f"https://example.invalid/listing/{idx:05d}",
                            "room_title": f"Kamar Sintetis Rahasia {idx:05d}",
                            "subdistrict": sub,
                            "latitude": lat,
                            "longitude": lon,
                            "gender": str(k % 3),
                            "size_m2": size_m2,
                            "price_monthly": price,
                            "title_price": price,
                            "title_price_unit": "bulan",
                            "property_category": "kos",
                            "electricity_included": elec_status,
                            "scraped_at": "2026-11-12T08:00:00+00:00",
                            "flag_price_any": False,
                            "flag_price_out_of_range": False,
                            "flag_price_per_m2_extreme": False,
                            "flag_price_title_mismatch": False,
                            "flag_size_invalid": False,
                            "flag_coord_invalid": False,
                            "flag_coord_far_from_subdistrict": False,
                            "has_ac": bool(is_ac),
                            "has_private_bathroom": bool(is_kmd),
                            "has_wifi": bool(has_wifi),
                            "has_car_parking": bool(k % 4 == 0),
                            "has_hot_water": bool(is_ac and is_kmd and k % 2 == 0),
                            "fac_room_ac": is_ac,
                            "fac_room_kasur": 1,
                            "fac_room_lemari_storage": 1,
                            "fac_room_meja": 1 if k % 2 == 0 else 0,
                            "fac_room_wifi": 0,
                            "fac_room_water_heater": 0,
                            "fac_bath_k_mandi_dalam": is_kmd,
                            "fac_bath_k_mandi_luar": 1 - is_kmd,
                            "fac_bath_kloset_duduk": is_kmd,
                            "fac_bath_air_panas": 1 if (is_ac and is_kmd and k % 2 == 0) else 0,
                            "fac_bath_shower": is_kmd,
                            "fac_share_wifi": has_wifi,
                            "fac_share_dapur": 1 if k % 2 == 0 else 0,
                            "fac_share_cctv": 1 if k % 3 == 0 else 0,
                            "fac_share_kulkas": 1 if k % 3 == 0 else 0,
                            "fac_share_mesin_cuci": 1 if k % 5 == 0 else 0,
                            "fac_park_parkir_motor": 1,
                            "fac_park_parkir_mobil": 1 if k % 4 == 0 else 0,
                        }
                    )

    # Add 2 invalid kos rows + 3 kontrakan rows (1 with flag) to exercise 3-stage cleaning funnel
    bad_price = dict(records[0])
    bad_price["listing_id"] = "SYNTH_BAD_PRICE"
    bad_price["price_monthly"] = 0
    records.append(bad_price)

    bad_flag = dict(records[1])
    bad_flag["listing_id"] = "SYNTH_BAD_FLAG"
    bad_flag["flag_coord_invalid"] = True
    records.append(bad_flag)

    for k_i, k_cat in enumerate(("kontrakan", " Kontrakan ", "KONTRAKAN"), start=1):
        k_rec = dict(records[k_i])
        k_rec["listing_id"] = f"SYNTH_KONTRAKAN_{k_i}"
        k_rec["property_category"] = k_cat
        k_rec["price_monthly"] = 8_500_000
        k_rec["flag_size_invalid"] = k_i == 3
        records.append(k_rec)

    pd.DataFrame(records).to_csv(path, index=False, encoding="utf-8")
    return path


def _write_synthetic_kost_env(path: Path) -> dict[str, str]:
    """Write a synthetic env file with unique sentinel values near KecAlpha."""
    sentinels = {
        "KOST_MAP_LAT": "-7.3147283",
        "KOST_MAP_LNG": "112.7864192",
        "KOST_ADDRESS": "Jalan Rahasia Sintetis No 999 Surabaya",
        "WHATSAPP_NUMBER": "62899998888777",
        "KOST_MAPS_URL": "https://maps.app.goo.gl/SintetisRahasia999",
    }
    lines = [f'{k}: "{v}"' for k, v in sentinels.items()]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return sentinels


def test_outputs_have_no_per_listing_rows_and_enforce_min_n_10(tmp_path: Path) -> None:
    csv_in = _build_synthetic_market_csv(tmp_path / "synth_market.csv", include_small_cell=True)
    eval_in = _write_synthetic_price_eval(tmp_path / "price-eval.json")
    env_in = tmp_path / "kost-env.yaml"
    _write_synthetic_kost_env(env_in)

    out_dir = tmp_path / "out_csv"
    fig_dir = tmp_path / "out_fig"
    result = run_market_analysis(
        data_path=csv_in,
        kost_env_path=env_in,
        seed=42,
        out_dir=out_dir,
        figures_dir=fig_dir,
        price_eval_path=eval_in,
    )

    assert result.focus_area.home_subdistrict == "KecAlpha"
    assert len(result.focus_area.neighbor_subdistricts) == 5
    assert len(result.csv_paths) == 6
    assert len(result.figure_paths) == 4

    # 1. Zero per-listing rows, identifiers, URLs, room titles, or group_ids in any CSV
    forbidden_markers = ("SYNTH_LISTING_", "example.invalid", "Kamar Sintetis Rahasia", "kecalpha|-7.")
    forbidden_cols = {"listing_id", "url", "room_title", "group_id", "latitude", "longitude"}
    for csv_path in result.csv_paths.values():
        raw_text = csv_path.read_text(encoding="utf-8")
        assert not raw_text.startswith("\ufeff"), f"BOM ditemukan di {csv_path.name}"
        assert "\r\n" not in raw_text, f"CRLF ditemukan di {csv_path.name}"
        for marker in forbidden_markers:
            assert marker not in raw_text.lower() and marker not in raw_text, (
                f"Penanda per-iklan '{marker}' bocor ke {csv_path.name}"
            )
        with csv_path.open("r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            assert reader.fieldnames is not None
            assert forbidden_cols.isdisjoint(set(reader.fieldnames))

    # 2. Enforce n >= 10 suppression on BQ1 small cell (KecBeta, AC, KM Luar / lainnya, n=5)
    with result.csv_paths["bq1"].open("r", encoding="utf-8", newline="") as handle:
        bq1_rows = list(csv.DictReader(handle))

    small_rows = [
        r
        for r in bq1_rows
        if r["kecamatan"] == "KecBeta"
        and r["status_ac"] == "AC"
        and r["status_kamar_mandi"] == "KM Luar / lainnya"
    ]
    assert len(small_rows) == 1
    assert int(small_rows[0]["n_iklan"]) == 5
    assert small_rows[0]["status_sampel"] == INSUFFICIENT_DATA_LABEL
    assert small_rows[0]["median_rp"] == ""
    assert small_rows[0]["p25_rp"] == ""
    assert small_rows[0]["p75_rp"] == ""

    # Large cell (KecAlpha, AC, KM Dalam, n=20) must be populated
    large_rows = [
        r
        for r in bq1_rows
        if r["kecamatan"] == "KecAlpha"
        and r["status_ac"] == "AC"
        and r["status_kamar_mandi"] == "KM Dalam"
    ]
    assert len(large_rows) == 1
    assert int(large_rows[0]["n_iklan"]) == 20
    assert large_rows[0]["status_sampel"] == SUFFICIENT_DATA_LABEL
    assert int(large_rows[0]["median_rp"]) > 0

    # 3. Enforce n >= 10 suppression on BQ2 small cell (KecBeta, KM Luar / lainnya, n_ac=5)
    with result.csv_paths["bq2"].open("r", encoding="utf-8", newline="") as handle:
        bq2_rows = list(csv.DictReader(handle))
    bq2_small = [
        r
        for r in bq2_rows
        if r["tingkat_perbandingan"] == "kecamatan_kmd"
        and r["wilayah"] == "KecBeta"
        and r["kelompok_fasilitas"] == "KM Luar / lainnya"
    ]
    assert len(bq2_small) == 1
    assert bq2_small[0]["status_sampel"] == INSUFFICIENT_DATA_LABEL
    assert bq2_small[0]["selisih_rp"] == ""
    assert bq2_small[0]["selisih_persen"] == ""

    # 3b. Verify kontrakan exclusion in wrangling-summary.csv & sanity-checks.csv (RA9)
    with result.csv_paths["wrangling"].open("r", encoding="utf-8", newline="") as handle:
        wrang_by_metric = {r["metrik"]: r for r in csv.DictReader(handle)}
    assert wrang_by_metric["tahap_1_dibuang_kontrakan"]["nilai"] == "3"
    assert int(wrang_by_metric["jumlah_baris_bersih_akhir"]["nilai"]) == result.clean_rows
    # 6 subdistricts x 4 cells x 20 rows minus 15 rows in small cell KecBeta = 465 clean kos rows
    assert result.clean_rows == 465

    with result.csv_paths["sanity"].open("r", encoding="utf-8", newline="") as handle:
        sanity_by_code = {r["kode_cek"]: r for r in csv.DictReader(handle)}
    assert sanity_by_code["SC11"]["status"] == "LULUS"
    assert "0 baris kontrakan" in sanity_by_code["SC11"]["nilai_terukur"]

    # 3c. Verify RA10 weighted strata arithmetic consistency & RA11 electricity breakdown + v3 ref
    strata_rows = [r for r in bq2_rows if r["tingkat_perbandingan"] == "strata_fasilitas_serupa"]
    assert len(strata_rows) == 3
    for row in strata_rows:
        if row["status_sampel"] == SUFFICIENT_DATA_LABEL:
            med_ac = int(row["median_ac_rp"])
            med_non = int(row["median_non_ac_rp"])
            diff_rp = int(row["selisih_rp"])
            diff_pct = float(row["selisih_persen"])
            assert abs((med_ac - med_non) - diff_rp) <= 1
            expected_pct = round((diff_rp / med_non) * 100.0, 1)
            assert abs(diff_pct - expected_pct) <= 0.1

    elec_rows = [r for r in bq2_rows if r["tingkat_perbandingan"] == "wilayah_listrik"]
    elec_kmd_rows = [r for r in bq2_rows if r["tingkat_perbandingan"] == "wilayah_listrik_kmd"]
    assert len(elec_rows) == 6
    assert len(elec_kmd_rows) == 12
    small_elec = [
        r
        for r in elec_kmd_rows
        if r["wilayah"] == "KecAlpha"
        and r["kelompok_fasilitas"] == "Listrik: tidak termasuk tarif | KM Luar / lainnya"
    ]
    assert len(small_elec) == 1
    assert small_elec[0]["status_sampel"] == INSUFFICIENT_DATA_LABEL
    assert small_elec[0]["selisih_rp"] == ""
    assert small_elec[0]["selisih_persen"] == ""

    v3_ref_rows = [r for r in bq2_rows if r["tingkat_perbandingan"] == "rujukan_model_v3"]
    assert len(v3_ref_rows) == 1
    assert v3_ref_rows[0]["status_sampel"] == "rujukan_eval_v3"
    assert "hist_gradient_boosting_log" in v3_ref_rows[0]["catatan"]

    # 4. BQ3 placeholder column & BQ4 all 7 intents
    with result.csv_paths["bq3"].open("r", encoding="utf-8", newline="") as handle:
        bq3_rows = list(csv.DictReader(handle))
    assert len(bq3_rows) > 0
    assert all(r["kost_umik_susi"] == KOST_PLACEHOLDER_VALUE for r in bq3_rows)

    with result.csv_paths["bq4"].open("r", encoding="utf-8", newline="") as handle:
        bq4_rows = list(csv.DictReader(handle))
    assert len(bq4_rows) == 7
    assert all("buatan tim" in r["catatan_sumber"].lower() for r in bq4_rows)


def test_deterministic_two_runs_identical_csv_and_png(tmp_path: Path) -> None:
    csv_in = _build_synthetic_market_csv(tmp_path / "synth_market.csv", include_small_cell=True)
    eval_in = _write_synthetic_price_eval(tmp_path / "price-eval.json")
    env_in = tmp_path / "kost-env.yaml"
    _write_synthetic_kost_env(env_in)

    res1 = run_market_analysis(
        data_path=csv_in,
        kost_env_path=env_in,
        seed=42,
        out_dir=tmp_path / "run1_csv",
        figures_dir=tmp_path / "run1_fig",
        price_eval_path=eval_in,
    )
    res2 = run_market_analysis(
        data_path=csv_in,
        kost_env_path=env_in,
        seed=42,
        out_dir=tmp_path / "run2_csv",
        figures_dir=tmp_path / "run2_fig",
        price_eval_path=eval_in,
    )

    for key in res1.csv_paths:
        assert res1.csv_paths[key].read_bytes() == res2.csv_paths[key].read_bytes(), f"CSV {key} tidak deterministik"
    for key in res1.figure_paths:
        b1 = res1.figure_paths[key].read_bytes()
        b2 = res2.figure_paths[key].read_bytes()
        assert b1.startswith(b"\x89PNG\r\n\x1a\n")
        assert b1 == b2, f"PNG {key} tidak deterministik"


def test_kost_address_and_coordinates_never_appear_in_outputs_or_cli(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    csv_in = _build_synthetic_market_csv(tmp_path / "synth_market.csv", include_small_cell=False)
    eval_in = _write_synthetic_price_eval(tmp_path / "price-eval.json")
    env_path = tmp_path / "kost-env.yaml"
    sentinels = _write_synthetic_kost_env(env_path)

    out_dir = tmp_path / "cli_csv"
    fig_dir = tmp_path / "cli_fig"
    exit_code = cli_main(
        [
            "--data",
            str(csv_in),
            "--kost-env",
            str(env_path),
            "--out-dir",
            str(out_dir),
            "--figures-dir",
            str(fig_dir),
            "--price-eval",
            str(eval_in),
        ]
    )
    captured = capsys.readouterr()
    assert exit_code == 0
    assert "KecAlpha" in captured.out

    # Check stdout, stderr, every CSV, and every PNG binary for zero sentinel leaks
    sensitive_fragments = [
        sentinels["KOST_MAP_LAT"],
        sentinels["KOST_MAP_LNG"],
        sentinels["KOST_MAP_LAT"][:7],
        sentinels["KOST_MAP_LNG"][:8],
        sentinels["KOST_ADDRESS"],
        "Rahasia Sintetis",
        sentinels["WHATSAPP_NUMBER"],
        sentinels["KOST_MAPS_URL"],
    ]
    for text_stream in (captured.out, captured.err):
        for secret in sensitive_fragments:
            assert secret not in text_stream, f"Nilai sensitif '{secret}' bocor ke terminal"

    for artifact in list(out_dir.glob("*")) + list(fig_dir.glob("*")):
        raw = artifact.read_bytes()
        for secret in sensitive_fragments:
            assert secret.encode("utf-8") not in raw, f"Nilai sensitif '{secret}' bocor ke {artifact.name}"


def test_missing_data_path_returns_clear_error(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.delenv("PRICE_DATA_PATH", raising=False)
    missing_csv = tmp_path / "tidak_ada.csv"

    # Case 1: neither --data nor PRICE_DATA_PATH provided
    code_empty = cli_main(["--home-subdistrict", "KecAlpha"])
    err_empty = capsys.readouterr().err
    assert code_empty == 1
    assert "--data" in err_empty and "PRICE_DATA_PATH" in err_empty

    # Case 2: --data points to nonexistent file
    code_missing = cli_main(["--data", str(missing_csv), "--home-subdistrict", "KecAlpha"])
    err_missing = capsys.readouterr().err
    assert code_missing == 1
    assert "tidak ditemukan" in err_missing.lower()


def test_invalid_kost_env_fails_without_printing_coord_values(tmp_path: Path) -> None:
    csv_in = _build_synthetic_market_csv(tmp_path / "synth_market.csv", include_small_cell=False)
    eval_in = _write_synthetic_price_eval(tmp_path / "price-eval.json")
    bad_env = tmp_path / "bad-env.yaml"
    bad_env.write_text('KOST_MAP_LAT: "bukan-angka-rahasia-777"\nKOST_MAP_LNG: "112.78"\n', encoding="utf-8")

    with pytest.raises(MarketAnalysisError) as exc_info:
        run_market_analysis(
            data_path=csv_in,
            kost_env_path=bad_env,
            out_dir=tmp_path / "out",
            figures_dir=tmp_path / "fig",
            price_eval_path=eval_in,
        )
    message = str(exc_info.value)
    assert "KOST_MAP_LAT" in message
    assert "bukan-angka-rahasia-777" not in message


def test_notebook_is_valid_thin_caller_without_coords_or_csv() -> None:
    nb_path = ML_ROOT / "notebooks" / "analisis-pasar.ipynb"
    assert nb_path.exists()
    raw = nb_path.read_text(encoding="utf-8")
    nb = json.loads(raw)

    assert nb["nbformat"] == 4
    assert isinstance(nb["cells"], list) and len(nb["cells"]) >= 3
    joined_code = "\n".join(
        "".join(cell.get("source", []))
        for cell in nb["cells"]
        if cell.get("cell_type") == "code"
    )
    assert "run_market_analysis" in joined_code
    assert "pipelines.market_analysis" in joined_code
    assert "kos_surabaya" not in raw.lower()
    assert "F:\\kost-scratch" not in raw


# --- Revisi 2 (RA13-RA17): Kost Umik Susi snapshot, BQ3 column, price position ---

ROOM_SNAPSHOT_HEADER = (
    "kode,rumah,ac,kamar_mandi,panjang_m,lebar_m,luas_m2,harga_bulanan,status,status_simulasi,fasilitas_kamar,diperbarui"
)


def _write_synthetic_snapshot(directory: Path, *, day: str = "2026-12-07") -> tuple[Path, Path]:
    """Five made-up rooms: 2 AC + KM Luar, 2 Non-AC + KM Luar, 1 Non-AC + KM Dalam."""
    directory.mkdir(parents=True, exist_ok=True)
    rooms = directory / f"rooms-snapshot-{day}.csv"
    rooms.write_text(
        "\n".join(
            [
                ROOM_SNAPSHOT_HEADER,
                "S-1,depan,ya,luar,3,3,9,2000000,terisi,tidak,Kasur;Lemari;Wi-Fi,2026-12-04T00:00:00.000Z",
                "S-2,depan,ya,luar,3,3,9,1200000,tersedia,tidak,Kasur;Wi-Fi,2026-12-04T00:00:00.000Z",
                "S-3,belakang,tidak,luar,3,2,6,500000,terisi,tidak,Kasur;Lemari,2026-12-04T00:00:00.000Z",
                "S-4,belakang,tidak,luar,,,,500000,belum_terkonfirmasi,ya,Kasur,2026-12-04T00:00:00.000Z",
                "S-5,belakang,tidak,dalam,3,4,12,,tersedia,tidak,Kasur;Kamar mandi dalam,2026-12-04T00:00:00.000Z",
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    profile = directory / f"kost-profile-snapshot-{day}.csv"
    profile.write_text(
        "butir,label,nilai\n"
        "car_parking,Parkir mobil,tidak\n"
        "motorcycle_parking,Parkir motor,ya\n"
        "shared_wifi,Wi-Fi bersama,ya\n"
        "cctv,CCTV,ya\n"
        "listrik_termasuk_harga,Listrik termasuk harga kamar,termasuk\n",
        encoding="utf-8",
    )
    return rooms, profile


def _run_with_snapshot(tmp_path: Path, name: str, **kwargs: object):
    tmp_path.mkdir(parents=True, exist_ok=True)
    csv_in = _build_synthetic_market_csv(tmp_path / "synth_market.csv", include_small_cell=True)
    eval_in = _write_synthetic_price_eval(tmp_path / "price-eval.json")
    env_in = tmp_path / "kost-env.yaml"
    _write_synthetic_kost_env(env_in)
    rooms, profile = _write_synthetic_snapshot(tmp_path / "snapshot")
    return run_market_analysis(
        data_path=csv_in,
        kost_env_path=env_in,
        seed=42,
        out_dir=tmp_path / f"{name}_csv",
        figures_dir=tmp_path / f"{name}_fig",
        price_eval_path=eval_in,
        rooms_snapshot_path=rooms,
        kost_profile_snapshot_path=profile,
        **kwargs,
    )


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def test_snapshot_adds_position_csv_and_chart_and_fills_bq3(tmp_path: Path) -> None:
    result = _run_with_snapshot(tmp_path, "snap")
    assert len(result.csv_paths) == 7
    assert len(result.figure_paths) == 5
    assert result.csv_paths["posisi"].name == "posisi-harga-kost.csv"
    assert result.figure_paths["posisi"].name == "posisi-harga-kamar-kost.png"

    bq3 = {row["kode_fasilitas"]: row["kost_umik_susi"] for row in _read_csv(result.csv_paths["bq3"]) if row["cakupan"] == "KecAlpha"}
    assert bq3["ac"] == "2 dari 5 kamar (40,0%)"
    assert bq3["kasur"] == "5 dari 5 kamar (100,0%)"
    assert bq3["k_mandi_dalam"] == "1 dari 5 kamar (20,0%)"
    assert bq3["wifi"] == "2 dari 5 kamar (40,0%); fasilitas bersama (profil kost)"
    assert bq3["parkir_motor"] == "fasilitas bersama (profil kost)"
    assert bq3["parkir_mobil"] == "tidak dicentang di profil kost"
    assert bq3["listrik_termasuk"] == "termasuk harga kamar (profil kost)"
    assert bq3["dapur"] == "tidak ada pilihan di panel"
    assert bq3["mesin_cuci"] == "tidak ada pilihan di panel"


def test_price_position_counts_statuses_positions_and_price_per_m2(tmp_path: Path) -> None:
    result = _run_with_snapshot(tmp_path, "pos")
    rows = {row["segmen"]: row for row in _read_csv(result.csv_paths["posisi"])}
    assert list(rows) == [
        "AC + KM Dalam",
        "AC + KM Luar / lainnya",
        "Non-AC + KM Dalam",
        "Non-AC + KM Luar / lainnya",
        "Semua",
    ]

    ac_out = rows["AC + KM Luar / lainnya"]
    assert ac_out["tanggal_snapshot"] == "2026-12-07"
    assert ac_out["wilayah_pasar"] == "KecAlpha"
    assert (ac_out["n_kamar_kost"], ac_out["n_tersedia"], ac_out["n_terisi"]) == ("2", "1", "1")
    assert (ac_out["harga_kost_min_rp"], ac_out["harga_kost_maks_rp"]) == ("1200000", "2000000")
    assert ac_out["n_iklan_pasar"] == "20"
    assert ac_out["status_sampel"] == SUFFICIENT_DATA_LABEL
    low, high = int(ac_out["p25_pasar_rp"]), int(ac_out["p75_pasar_rp"])
    expected_above = sum(1 for price in (1_200_000, 2_000_000) if price > high)
    expected_below = sum(1 for price in (1_200_000, 2_000_000) if price < low)
    assert int(ac_out["n_di_atas_p75"]) == expected_above
    assert int(ac_out["n_di_bawah_p25"]) == expected_below
    assert int(ac_out["n_di_p25_p75"]) == 2 - expected_above - expected_below
    assert ac_out["harga_per_m2_kost_min_rp"] == "133333"
    assert ac_out["harga_per_m2_kost_maks_rp"] == "222222"

    non_ac_out = rows["Non-AC + KM Luar / lainnya"]
    # S-4 has a simulated status: counted as a room, not in the status counts.
    assert (non_ac_out["n_kamar_kost"], non_ac_out["n_terisi"], non_ac_out["n_belum_terkonfirmasi"]) == ("2", "1", "0")
    assert non_ac_out["n_status_simulasi"] == "1"
    assert non_ac_out["n_di_bawah_p25"] == "2"  # 500.000 is below every synthetic non-AC price
    assert (non_ac_out["n_kamar_berukuran"], non_ac_out["luas_kost_min_m2"]) == ("1", "6")
    assert non_ac_out["median_luas_pasar_m2"] == "12"

    kmd = rows["Non-AC + KM Dalam"]
    assert (kmd["n_kamar_kost"], kmd["n_kamar_berharga"], kmd["harga_kost_min_rp"]) == ("1", "0", "")
    assert kmd["harga_per_m2_kost_min_rp"] == ""

    assert rows["Semua"]["n_kamar_kost"] == "5"
    assert rows["AC + KM Dalam"]["n_kamar_kost"] == "0"


def test_price_position_blanks_market_side_below_min_n(tmp_path: Path) -> None:
    result = _run_with_snapshot(tmp_path, "small", min_group_n=25)
    rows = {row["segmen"]: row for row in _read_csv(result.csv_paths["posisi"])}
    seg = rows["AC + KM Luar / lainnya"]
    assert seg["status_sampel"] == INSUFFICIENT_DATA_LABEL
    assert seg["median_pasar_rp"] == seg["p25_pasar_rp"] == seg["median_luas_pasar_m2"] == ""
    assert seg["n_di_bawah_p25"] == ""
    # The Kost Umik Susi side is the manager's own data and stays.
    assert seg["harga_kost_min_rp"] == "1200000"
    assert rows["Semua"]["status_sampel"] == SUFFICIENT_DATA_LABEL


def test_snapshot_run_is_deterministic(tmp_path: Path) -> None:
    first = _run_with_snapshot(tmp_path / "a", "run")
    second = _run_with_snapshot(tmp_path / "b", "run")
    for key in first.csv_paths:
        assert first.csv_paths[key].read_bytes() == second.csv_paths[key].read_bytes(), key
    for key in first.figure_paths:
        assert first.figure_paths[key].read_bytes() == second.figure_paths[key].read_bytes(), key


def test_snapshot_errors_exit_one_with_clear_message(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    csv_in = _build_synthetic_market_csv(tmp_path / "synth_market.csv", include_small_cell=True)
    eval_in = _write_synthetic_price_eval(tmp_path / "price-eval.json")
    rooms, profile = _write_synthetic_snapshot(tmp_path / "snapshot")
    base = [
        "--data", str(csv_in),
        "--home-subdistrict", "KecAlpha",
        "--price-eval", str(eval_in),
        "--out-dir", str(tmp_path / "out"),
        "--figures-dir", str(tmp_path / "fig"),
    ]

    undated = tmp_path / "snapshot" / "rooms-snapshot.csv"
    undated.write_bytes(rooms.read_bytes())
    assert cli_main([*base, "--rooms-snapshot", str(undated)]) == 1
    assert "YYYY-MM-DD" in capsys.readouterr().err

    broken = tmp_path / "broken" / "rooms-snapshot-2026-12-07.csv"
    broken.parent.mkdir()
    broken.write_text("kode,ac\nS-1,ya\n", encoding="utf-8")
    assert cli_main([*base, "--rooms-snapshot", str(broken)]) == 1
    assert "kolom wajib" in capsys.readouterr().err

    empty = tmp_path / "empty" / "rooms-snapshot-2026-12-07.csv"
    empty.parent.mkdir()
    empty.write_text(ROOM_SNAPSHOT_HEADER + "\n", encoding="utf-8")
    assert cli_main([*base, "--rooms-snapshot", str(empty)]) == 1
    assert "tidak memuat satu kamar pun" in capsys.readouterr().err

    assert cli_main([*base, "--kost-profile-snapshot", str(profile)]) == 1
    assert "hanya dipakai bersama --rooms-snapshot" in capsys.readouterr().err
    assert not (tmp_path / "out").exists()
