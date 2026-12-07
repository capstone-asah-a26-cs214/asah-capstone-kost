"""Plain, readable Indonesian PNG charts generated with matplotlib (RA6, RA7)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
import numpy as np

from pipelines.market_analysis.location_lookup import FocusArea
from pipelines.market_analysis.schema import (
    FIG_BQ1,
    FIG_BQ2,
    FIG_BQ3,
    FIG_BQ4,
    FIG_PRICE_POSITION,
    SUFFICIENT_DATA_LABEL,
)
from pipelines.market_analysis.snapshot import KostSnapshot

_PNG_METADATA: dict[str, str | None] = {
    "Title": None,
    "Author": None,
    "Description": None,
    "Copyright": None,
    "Creation Time": None,
    "Software": None,
    "Disclaimer": None,
    "Warning": None,
    "Source": None,
    "Comment": None,
}


def _configure_style() -> None:
    plt.rcParams.update(
        {
            "figure.facecolor": "white",
            "axes.facecolor": "white",
            "axes.edgecolor": "#4B5563",
            "axes.linewidth": 0.8,
            "axes.grid": True,
            "grid.color": "#E5E7EB",
            "grid.linestyle": "-",
            "grid.linewidth": 0.7,
            "font.family": "DejaVu Sans",
            "font.size": 9.5,
            "axes.titlesize": 11.5,
            "axes.labelsize": 9.5,
            "xtick.labelsize": 8.8,
            "ytick.labelsize": 8.8,
            "legend.fontsize": 8.5,
        }
    )


def _save_deterministic_png(fig: plt.Figure, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(
        out_path,
        dpi=150,
        facecolor="white",
        bbox_inches="tight",
        pad_inches=0.22,
        metadata=_PNG_METADATA,
    )
    plt.close(fig)


def _format_juta(value_rp: float) -> str:
    return f"Rp{value_rp / 1_000_000:.2f} jt".replace(".", ",")


def _plot_bq1_prices(
    bq1_rows: list[dict[str, Any]],
    focus_area: FocusArea,
    out_path: Path,
) -> None:
    """Plot BQ1: Median & P25-P75 monthly rent across focus subdistricts x AC x KMD."""
    _configure_style()
    subdistricts = list(focus_area.all_subdistricts)
    lookup: dict[tuple[str, str, str], dict[str, Any]] = {
        (str(r["kecamatan"]), str(r["status_ac"]), str(r["status_kamar_mandi"])): r
        for r in bq1_rows
        if r["cakupan"] == "kecamatan_fokus"
    }

    segments = [
        ("Non-AC", "KM Luar / lainnya", "Non-AC + KM Luar/lainnya", "#6B7280", "o"),
        ("Non-AC", "KM Dalam", "Non-AC + KM Dalam", "#2563EB", "s"),
        ("AC", "KM Luar / lainnya", "AC + KM Luar/lainnya", "#D97706", "^"),
        ("AC", "KM Dalam", "AC + KM Dalam", "#0F766E", "D"),
    ]

    fig, ax = plt.subplots(figsize=(10.2, 5.8))
    y_base = np.arange(len(subdistricts), dtype=np.float64)
    offsets = np.linspace(0.27, -0.27, len(segments))

    for seg_idx, (ac_label, bath_label, legend_label, color, marker) in enumerate(segments):
        xs_med: list[float] = []
        ys_pos: list[float] = []
        err_low: list[float] = []
        err_high: list[float] = []
        for sub_idx, sub in enumerate(subdistricts):
            row = lookup.get((sub, ac_label, bath_label))
            if not row or row["status_sampel"] != SUFFICIENT_DATA_LABEL or not row["median_rp"]:
                continue
            med = float(row["median_rp"]) / 1_000_000.0
            p25 = float(row["p25_rp"]) / 1_000_000.0
            p75 = float(row["p75_rp"]) / 1_000_000.0
            xs_med.append(med)
            ys_pos.append(y_base[sub_idx] + offsets[seg_idx])
            err_low.append(max(0.0, med - p25))
            err_high.append(max(0.0, p75 - med))

        if xs_med:
            ax.errorbar(
                xs_med,
                ys_pos,
                xerr=[err_low, err_high],
                fmt=marker,
                color=color,
                ecolor=color,
                elinewidth=2.0,
                capsize=3.5,
                markersize=6.2,
                label=legend_label,
                zorder=3,
            )

    y_labels = [
        f"{sub}\n(Kecamatan Kost)" if sub == focus_area.home_subdistrict else sub
        for sub in subdistricts
    ]
    ax.set_yticks(y_base)
    ax.set_yticklabels(y_labels)
    ax.invert_yaxis()
    ax.set_xlabel("Harga sewa iklan per bulan (juta rupiah; titik = median, garis = P25-P75)")
    ax.set_title(
        f"Kisaran Harga Sewa Bulanan di {focus_area.home_subdistrict} dan {len(focus_area.neighbor_subdistricts)} Kecamatan Tetangga",
        pad=12,
        fontweight="bold",
    )
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.xaxis.grid(True)
    ax.yaxis.grid(False)
    if ax.get_legend_handles_labels()[0]:
        ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.14), ncol=2, frameon=False)
    fig.text(
        0.01,
        -0.06,
        "Sumber: Olahan agregat iklan kamar kost Surabaya Mamikos tanpa kontrakan (potret 12 Nov 2026; harga iklan, bukan harga transaksi; semua kelompok n >= 10).",
        fontsize=8,
        color="#4B5563",
    )
    fig.tight_layout()
    _save_deterministic_png(fig, out_path)


def _plot_bq2_ac_gap(
    bq2_rows: list[dict[str, Any]],
    focus_area: FocusArea,
    out_path: Path,
    *,
    model_iteration: int = 3,
) -> None:
    """Plot BQ2: Median AC vs Non-AC monthly price inside same subdistrict & bathroom group."""
    _configure_style()
    subdistricts = list(focus_area.all_subdistricts)
    lookup: dict[tuple[str, str], dict[str, Any]] = {
        (str(r["wilayah"]), str(r["kelompok_fasilitas"])): r
        for r in bq2_rows
        if r["tingkat_perbandingan"] == "kecamatan_kmd"
    }

    fig, axes = plt.subplots(1, 2, figsize=(11.2, 5.0), sharey=True)
    panels = [("KM Dalam", axes[0]), ("KM Luar / lainnya", axes[1])]

    x = np.arange(len(subdistricts), dtype=np.float64)
    width = 0.36

    for bath_label, ax in panels:
        non_vals: list[float] = []
        ac_vals: list[float] = []
        pct_labels: list[str] = []
        for sub in subdistricts:
            row = lookup.get((sub, bath_label))
            if row and row["status_sampel"] == SUFFICIENT_DATA_LABEL and row["median_ac_rp"]:
                non_m = float(row["median_non_ac_rp"]) / 1_000_000.0
                ac_m = float(row["median_ac_rp"]) / 1_000_000.0
                pct_labels.append(f"+{str(row['selisih_persen']).replace('.', ',')}%")
            else:
                non_m = 0.0
                ac_m = 0.0
                pct_labels.append("n<10")
            non_vals.append(non_m)
            ac_vals.append(ac_m)

        bars_non = ax.bar(x - width / 2, non_vals, width, label="Non-AC", color="#9CA3AF", zorder=3)
        bars_ac = ax.bar(x + width / 2, ac_vals, width, label="AC", color="#0F766E", zorder=3)

        for bar_ac, pct_txt in zip(bars_ac, pct_labels, strict=True):
            h = bar_ac.get_height()
            if h > 0:
                ax.text(
                    bar_ac.get_x() + bar_ac.get_width() / 2,
                    h + 0.03,
                    pct_txt,
                    ha="center",
                    va="bottom",
                    fontsize=8.0,
                    color="#0F766E",
                    fontweight="bold",
                )
        for bar_non in bars_non:
            h = bar_non.get_height()
            if h > 0:
                ax.text(
                    bar_non.get_x() + bar_non.get_width() / 2,
                    h + 0.03,
                    f"{h:.2f}".replace(".", ","),
                    ha="center",
                    va="bottom",
                    fontsize=7.6,
                    color="#4B5563",
                )

        ax.set_title(f"Kelompok {bath_label}", fontweight="bold")
        ax.set_xticks(x)
        ax.set_xticklabels(
            [f"{s}*" if s == focus_area.home_subdistrict else s for s in subdistricts],
            rotation=24,
            ha="right",
        )
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.xaxis.grid(False)
        ax.yaxis.grid(True)

    axes[0].set_ylabel("Median harga iklan per bulan (juta rupiah)")
    axes[1].legend(loc="upper right", frameon=False)
    fig.suptitle(
        "Perbandingan Median Harga Kamar AC vs Non-AC pada Kecamatan & Kamar Mandi Serupa",
        fontsize=12,
        fontweight="bold",
        y=1.01,
    )
    fig.text(
        0.01,
        -0.05,
        f"*Kecamatan Kost Umik Susi ({focus_area.home_subdistrict}). Persentase = (median AC - median Non-AC) / median Non-AC.\n"
        f"Sumber: Olahan agregat iklan kamar kost Mamikos tanpa kontrakan (12 Nov 2026) & rujukan model v{model_iteration} (fac_room_ac #1). Hubungan asosiatif pada harga iklan, bukan sebab-akibat.",
        fontsize=8,
        color="#4B5563",
    )
    fig.tight_layout()
    _save_deterministic_png(fig, out_path)


def _plot_bq3_facilities(
    bq3_rows: list[dict[str, Any]],
    focus_area: FocusArea,
    out_path: Path,
) -> None:
    """Plot BQ3: Horizontal bar chart of most common facilities around Kost Umik Susi."""
    _configure_style()
    home = focus_area.home_subdistrict
    area_label = f"Area sekitar ({home} + {len(focus_area.neighbor_subdistricts)} tetangga)"

    home_rows = [r for r in bq3_rows if r["cakupan"] == home]
    area_rows = [r for r in bq3_rows if r["cakupan"] == area_label]
    home_by_code = {str(r["kode_fasilitas"]): r for r in home_rows}

    labels: list[str] = []
    pct_area: list[float] = []
    pct_home: list[float] = []
    for row in area_rows:
        if row["status_sampel"] != SUFFICIENT_DATA_LABEL or not row["persen_iklan"]:
            continue
        code = str(row["kode_fasilitas"])
        labels.append(str(row["nama_fasilitas"]))
        pct_area.append(float(row["persen_iklan"]))
        h_row = home_by_code.get(code)
        pct_home.append(
            float(h_row["persen_iklan"])
            if h_row and h_row["status_sampel"] == SUFFICIENT_DATA_LABEL and h_row["persen_iklan"]
            else 0.0
        )

    fig, ax = plt.subplots(figsize=(9.6, 6.8))
    y = np.arange(len(labels), dtype=np.float64)
    h = 0.38

    ax.barh(y - h / 2, pct_home, height=h, color="#0F766E", label=home, zorder=3)
    ax.barh(y + h / 2, pct_area, height=h, color="#94A3B8", label=area_label, zorder=3)

    for idx, (vh, va) in enumerate(zip(pct_home, pct_area, strict=True)):
        ax.text(max(vh, va) + 1.0, y[idx], f"{vh:.1f}% / {va:.1f}%".replace(".", ","), va="center", fontsize=8.0, color="#374151")

    ax.set_yticks(y)
    ax.set_yticklabels(labels)
    ax.invert_yaxis()
    ax.set_xlim(0, 114)
    ax.set_xlabel("Persentase iklan yang mencantumkan fasilitas (%)")
    ax.set_title(
        f"Fasilitas Paling Umum di Kost Sekitar ({home} dan 5 Kecamatan Tetangga)",
        pad=10,
        fontweight="bold",
    )
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.xaxis.grid(True)
    ax.yaxis.grid(False)
    ax.legend(loc="lower right", frameon=True, facecolor="white", edgecolor="#E5E7EB")
    fig.text(
        0.01,
        -0.04,
        f"Label angka kanan: {home} / Area sekitar. Kolom pembanding Kost Umik Susi belum ditampilkan karena menunggu konfirmasi pengelola.\n"
        "Sumber: Olahan agregat iklan kamar kost Surabaya Mamikos tanpa kontrakan (potret 12 Nov 2026; seluruh cakupan n >= 10).",
        fontsize=8,
        color="#4B5563",
    )
    fig.tight_layout()
    _save_deterministic_png(fig, out_path)


def _plot_bq4_intents(
    bq4_rows: list[dict[str, Any]],
    out_path: Path,
) -> None:
    """Plot BQ4: Stacked horizontal bar chart of chatbot question dataset intents."""
    _configure_style()
    labels = [f"{r['label_bahasa_indonesia']}\n({r['intent']})" for r in bq4_rows]
    team_counts = np.asarray([int(r["n_team_authored"]) for r in bq4_rows], dtype=np.float64)
    interview_counts = np.asarray([int(r["n_interview_informed"]) for r in bq4_rows], dtype=np.float64)
    real_counts = np.asarray([int(r["n_real_anonymized"]) for r in bq4_rows], dtype=np.float64)
    totals = team_counts + interview_counts + real_counts
    total_all = float(np.sum(totals)) if len(totals) > 0 else 1.0

    fig, ax = plt.subplots(figsize=(9.6, 5.2))
    y = np.arange(len(labels), dtype=np.float64)

    ax.barh(y, team_counts, color="#64748B", label="Buatan tim (team_authored)", zorder=3)
    ax.barh(
        y,
        interview_counts,
        left=team_counts,
        color="#0F766E",
        label="Berbasis topik wawancara (interview_informed)",
        zorder=3,
    )
    if float(np.sum(real_counts)) > 0:
        ax.barh(
            y,
            real_counts,
            left=team_counts + interview_counts,
            color="#D97706",
            label="Pertanyaan nyata teranonimisasi (real_anonymized)",
            zorder=3,
        )

    for idx, (tot, row) in enumerate(zip(totals, bq4_rows, strict=True)):
        pct = (tot / total_all) * 100.0
        pct_str = f"{pct:.1f}%".replace(".", ",")
        ax.text(
            tot + 0.7,
            y[idx],
            f"{int(tot)} ({pct_str}) — {row['n_grup_parafrasa']} grup",
            va="center",
            fontsize=8.4,
            color="#1F2937",
        )

    ax.set_yticks(y)
    ax.set_yticklabels(labels)
    ax.invert_yaxis()
    ax.set_xlim(0, max(float(np.max(totals)) * 1.32, 10.0))
    ax.set_xlabel("Jumlah pertanyaan pada dataset Spec 8 (baris)")
    ax.set_title(
        "Sebaran Kategori Pertanyaan pada Dataset Chatbot (Spec 8)",
        pad=10,
        fontweight="bold",
    )
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.xaxis.grid(True)
    ax.yaxis.grid(False)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.16), ncol=2, frameon=False)
    fig.text(
        0.01,
        -0.11,
        f"Total {int(total_all)} baris ({int(np.sum(team_counts))} buatan tim, {int(np.sum(interview_counts))} berbasis wawancara, "
        f"{int(np.sum(real_counts))} nyata). Perkiraan berbasis dataset simulasi/wawancara, bukan perilaku pengunjung nyata.\n"
        "Sumber: Dataset pertanyaan chatbot Spec 8 (data/simulated/chatbot-questions/questions.csv).",
        fontsize=8,
        color="#4B5563",
    )
    fig.tight_layout()
    _save_deterministic_png(fig, out_path)


def _plot_price_position(
    position_rows: list[dict[str, Any]],
    snapshot: KostSnapshot,
    focus_area: FocusArea,
    out_path: Path,
) -> None:
    """Plot Revisi 2 (RA17): Kost Umik Susi room prices against the home subdistrict P25-P75."""
    _configure_style()
    segment_rows = [row for row in position_rows if row["segmen"] != "Semua"]
    fig, ax = plt.subplots(figsize=(10.2, 4.9))
    y_base = np.arange(len(segment_rows), dtype=np.float64)

    market_label_done = False
    kost_label_done = False
    for idx, row in enumerate(segment_rows):
        y = y_base[idx]
        if row["median_pasar_rp"]:
            p25 = float(row["p25_pasar_rp"]) / 1_000_000.0
            p75 = float(row["p75_pasar_rp"]) / 1_000_000.0
            med = float(row["median_pasar_rp"]) / 1_000_000.0
            ax.barh(
                y,
                p75 - p25,
                left=p25,
                height=0.42,
                color="#D1D5DB",
                edgecolor="#9CA3AF",
                label=None if market_label_done else f"Pasar {focus_area.home_subdistrict}: P25-P75",
                zorder=2,
            )
            ax.plot(
                [med, med],
                [y - 0.24, y + 0.24],
                color="#111827",
                linewidth=2.2,
                label=None if market_label_done else f"Pasar {focus_area.home_subdistrict}: median",
                zorder=3,
            )
            market_label_done = True

        is_ac = row["status_ac"] == "AC"
        is_kmd = row["status_kamar_mandi"] == "KM Dalam"
        counts: dict[int, int] = {}
        for room in snapshot.rooms:
            if room.is_ac == is_ac and room.is_kmd == is_kmd and room.monthly_price is not None:
                counts[room.monthly_price] = counts.get(room.monthly_price, 0) + 1
        for price in sorted(counts):
            x = price / 1_000_000.0
            ax.scatter(
                [x],
                [y],
                s=70,
                marker="D",
                color="#B45309",
                edgecolors="white",
                linewidths=0.8,
                label=None if kost_label_done else "Kamar Kost Umik Susi (harga panel)",
                zorder=4,
            )
            kost_label_done = True
            ax.annotate(
                f"{counts[price]} kamar",
                (x, y),
                xytext=(0, 11),
                textcoords="offset points",
                ha="center",
                fontsize=8,
                color="#92400E",
            )

    # Room the ends so a room price on the edge of the range stays visible.
    xs = [
        float(value) / 1_000_000.0
        for row in segment_rows
        for value in (row["p25_pasar_rp"], row["p75_pasar_rp"])
        if value
    ] + [room.monthly_price / 1_000_000.0 for room in snapshot.rooms if room.monthly_price is not None]
    if xs:
        ax.set_xlim(min(xs) - 0.08, max(xs) + 0.08)

    y_labels = []
    for row in segment_rows:
        n_market = row["n_iklan_pasar"]
        y_labels.append(f"{row['status_ac']} + {row['status_kamar_mandi']}\n(iklan pasar n={n_market}; kamar kost {row['n_kamar_kost']})")
    ax.set_yticks(y_base)
    ax.set_yticklabels(y_labels)
    ax.invert_yaxis()
    ax.set_xlabel("Harga sewa per bulan (juta rupiah)")
    ax.set_title(
        f"Posisi Harga Kamar Kost Umik Susi terhadap Pasar {focus_area.home_subdistrict} (potret {snapshot.snapshot_date})",
        pad=12,
        fontweight="bold",
    )
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.xaxis.grid(True)
    ax.yaxis.grid(False)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.17), ncol=3, frameon=False)
    fig.text(
        0.01,
        -0.08,
        "Sumber: harga kamar dari panel pengelola (potret katalog) dan agregat iklan kamar kost Mamikos tanpa kontrakan (12 Nov 2026; harga iklan; n >= 10). Potret, bukan penilaian harga.",
        fontsize=8,
        color="#4B5563",
    )
    fig.tight_layout()
    _save_deterministic_png(fig, out_path)


def generate_all_charts(
    *,
    bq1_rows: list[dict[str, Any]],
    bq2_rows: list[dict[str, Any]],
    bq3_rows: list[dict[str, Any]],
    bq4_rows: list[dict[str, Any]],
    focus_area: FocusArea,
    figures_dir: Path,
    model_iteration: int = 3,
    position_rows: list[dict[str, Any]] | None = None,
    snapshot: KostSnapshot | None = None,
) -> dict[str, Path]:
    """Generate the 4 deterministic Indonesian PNG charts, plus the price position chart with a snapshot."""
    figures_dir.mkdir(parents=True, exist_ok=True)
    paths = {
        "bq1": figures_dir / FIG_BQ1,
        "bq2": figures_dir / FIG_BQ2,
        "bq3": figures_dir / FIG_BQ3,
        "bq4": figures_dir / FIG_BQ4,
    }
    _plot_bq1_prices(bq1_rows, focus_area, paths["bq1"])
    _plot_bq2_ac_gap(bq2_rows, focus_area, paths["bq2"], model_iteration=model_iteration)
    _plot_bq3_facilities(bq3_rows, focus_area, paths["bq3"])
    _plot_bq4_intents(bq4_rows, paths["bq4"])
    if position_rows is not None and snapshot is not None:
        paths["posisi"] = figures_dir / FIG_PRICE_POSITION
        _plot_price_position(position_rows, snapshot, focus_area, paths["posisi"])
    return paths
