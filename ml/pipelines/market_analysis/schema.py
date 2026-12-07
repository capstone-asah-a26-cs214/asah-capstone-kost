"""Schema constants, facility catalog, intent labels, and errors for room-data-analysis (Spec 7)."""

from __future__ import annotations

from dataclasses import dataclass

DEFAULT_SEED = 42
MIN_GROUP_N = 10
DEFAULT_NEIGHBOR_COUNT = 5
INSUFFICIENT_DATA_LABEL = "data terlalu sedikit"
SUFFICIENT_DATA_LABEL = "cukup"
KOST_PLACEHOLDER_VALUE = "[perlu data pengelola]"

ENV_KOST_ENV_FILE = "KOST_ENV_FILE"
ENV_KOST_LAT = "KOST_MAP_LAT"
ENV_KOST_LNG = "KOST_MAP_LNG"

# Minimum required columns from the external Mamikos CSV for wrangling & BQ1-BQ3.
REQUIRED_MARKET_COLUMNS: tuple[str, ...] = (
    "subdistrict",
    "latitude",
    "longitude",
    "price_monthly",
    "property_category",
    "flag_price_any",
    "flag_size_invalid",
    "flag_coord_invalid",
    "fac_room_ac",
    "fac_bath_k_mandi_dalam",
    "fac_share_wifi",
    "fac_room_wifi",
    "size_m2",
    "electricity_included",
)

KEY_ASSESSING_COLUMNS: tuple[str, ...] = (
    "price_monthly",
    "subdistrict",
    "latitude",
    "longitude",
    "size_m2",
    "gender",
    "electricity_included",
)

ALL_QUALITY_FLAG_COLUMNS: tuple[str, ...] = (
    "flag_price_any",
    "flag_price_out_of_range",
    "flag_price_per_m2_extreme",
    "flag_price_title_mismatch",
    "flag_size_invalid",
    "flag_coord_invalid",
    "flag_coord_far_from_subdistrict",
)

SIZE_BAND_ORDER: tuple[str, ...] = (
    "Kecil (<12 m2)",
    "Sedang (12-<16 m2)",
    "Besar (>=16 m2)",
    "Ukuran tidak tercatat",
)

# Exact 4 segments for BQ1 (AC vs Non-AC x KM Dalam vs KM Luar/lainnya).
AC_STATUS_ORDER: tuple[str, ...] = ("AC", "Non-AC")
BATH_STATUS_ORDER: tuple[str, ...] = ("KM Dalam", "KM Luar / lainnya")

# Normalized electricity_included categories for BQ2 breakdown (RA11).
ELECTRICITY_STATUS_ORDER: tuple[tuple[str, str], ...] = (
    ("termasuk", "Listrik: termasuk tarif"),
    ("tidak", "Listrik: tidak termasuk tarif"),
    ("tidak_diketahui", "Listrik: tidak diketahui"),
)

# Output filenames (safe against Mamikos CSV git-tracking guard patterns).
CSV_WRANGLING_SUMMARY = "wrangling-summary.csv"
CSV_SANITY_CHECKS = "sanity-checks.csv"
CSV_BQ1_PRICES = "bq1-price-by-area-segment.csv"
CSV_BQ2_AC_GAP = "bq2-ac-price-gap.csv"
CSV_BQ3_FACILITIES = "bq3-facility-prevalence.csv"
CSV_BQ4_INTENTS = "bq4-chatbot-intent-distribution.csv"

FIG_BQ1 = "bq1-harga-ac-kmd-area-sekitar.png"
FIG_BQ2 = "bq2-selisih-harga-ac-non-ac.png"
FIG_BQ3 = "bq3-fasilitas-umum-sekitar.png"
FIG_BQ4 = "bq4-sebaran-intent-chatbot.png"

# Revisi 2 (RA13-RA17): Kost Umik Susi snapshot inputs and outputs.
CSV_PRICE_POSITION = "posisi-harga-kost.csv"
FIG_PRICE_POSITION = "posisi-harga-kamar-kost.png"

ROOM_SNAPSHOT_COLUMNS: tuple[str, ...] = (
    "kode",
    "ac",
    "kamar_mandi",
    "luas_m2",
    "harga_bulanan",
    "status",
    "status_simulasi",
    "fasilitas_kamar",
)
PROFILE_SNAPSHOT_COLUMNS: tuple[str, ...] = ("butir", "nilai")

SNAPSHOT_STATUS_ORDER: tuple[str, ...] = ("tersedia", "terisi", "belum_terkonfirmasi")

NO_PANEL_OPTION_VALUE = "tidak ada pilihan di panel"


@dataclass(frozen=True)
class KostFacilitySource:
    """Where the Kost Umik Susi value of one BQ3 facility comes from (RA14).

    kind: "room_label" (labels in fasilitas_kamar), "room_ac" (the ac column),
    "profile" (a shared-facility key of the kost profile), "electricity"
    (the electricity row of the profile), or "none" (no option in the panel).
    A facility may have a room source and a profile source (Wi-Fi).
    """

    room_label: str | None = None
    room_ac: bool = False
    profile_key: str | None = None
    electricity: bool = False


KOST_FACILITY_SOURCES: dict[str, KostFacilitySource] = {
    "wifi": KostFacilitySource(room_label="Wi-Fi", profile_key="shared_wifi"),
    "kasur": KostFacilitySource(room_label="Kasur"),
    "lemari": KostFacilitySource(room_label="Lemari"),
    "parkir_motor": KostFacilitySource(profile_key="motorcycle_parking"),
    "ac": KostFacilitySource(room_ac=True),
    "k_mandi_dalam": KostFacilitySource(room_label="Kamar mandi dalam"),
    "kloset_duduk": KostFacilitySource(room_label="Kloset duduk"),
    "meja": KostFacilitySource(room_label="Meja belajar"),
    "dapur": KostFacilitySource(),
    "cctv": KostFacilitySource(profile_key="cctv"),
    "kulkas_bersama": KostFacilitySource(),
    "parkir_mobil": KostFacilitySource(profile_key="car_parking"),
    "air_panas": KostFacilitySource(room_label="Air panas"),
    "shower": KostFacilitySource(room_label="Shower"),
    "mesin_cuci": KostFacilitySource(),
    "listrik_termasuk": KostFacilitySource(electricity=True),
}
ELECTRICITY_PROFILE_KEY = "listrik_termasuk_harga"


@dataclass(frozen=True)
class FacilitySpec:
    """Definition of one curated facility tracked in BQ3."""

    code: str
    label_id: str
    category: str
    columns: tuple[str, ...]
    mode: str = "binary_any"  # "binary_any" | "electricity_included"


CURATED_FACILITIES: tuple[FacilitySpec, ...] = (
    FacilitySpec("wifi", "Wi-Fi", "Bersama / kamar", ("fac_share_wifi", "fac_room_wifi")),
    FacilitySpec("kasur", "Kasur", "Kamar", ("fac_room_kasur",)),
    FacilitySpec("lemari", "Lemari / penyimpanan", "Kamar", ("fac_room_lemari_storage",)),
    FacilitySpec("parkir_motor", "Parkir motor", "Parkir", ("fac_park_parkir_motor",)),
    FacilitySpec("ac", "AC", "Kamar", ("fac_room_ac",)),
    FacilitySpec("k_mandi_dalam", "Kamar mandi dalam", "Kamar mandi", ("fac_bath_k_mandi_dalam",)),
    FacilitySpec("kloset_duduk", "Kloset duduk", "Kamar mandi", ("fac_bath_kloset_duduk",)),
    FacilitySpec("meja", "Meja", "Kamar", ("fac_room_meja",)),
    FacilitySpec("dapur", "Dapur bersama", "Bersama", ("fac_share_dapur",)),
    FacilitySpec("cctv", "CCTV", "Bersama / keamanan", ("fac_share_cctv",)),
    FacilitySpec("kulkas_bersama", "Kulkas bersama", "Bersama", ("fac_share_kulkas",)),
    FacilitySpec("parkir_mobil", "Parkir mobil", "Parkir", ("fac_park_parkir_mobil",)),
    FacilitySpec("air_panas", "Air panas / water heater", "Kamar mandi", ("fac_bath_air_panas", "fac_room_water_heater")),
    FacilitySpec("shower", "Shower", "Kamar mandi", ("fac_bath_shower",)),
    FacilitySpec("mesin_cuci", "Mesin cuci bersama", "Bersama", ("fac_share_mesin_cuci",)),
    FacilitySpec(
        "listrik_termasuk",
        "Listrik termasuk tarif",
        "Biaya sewa",
        ("electricity_included",),
        mode="electricity_included",
    ),
)

INTENT_LABELS_ID: dict[str, str] = {
    "house_rules": "Aturan kost & biaya tambahan",
    "facilities": "Fasilitas kamar & umum",
    "availability": "Ketersediaan kamar kosong",
    "location_and_contact": "Lokasi, alamat & kontak pengelola",
    "price": "Harga sewa bulanan",
    "ambiguous_or_general": "Pertanyaan umum / perlu klarifikasi",
    "out_of_scope": "Di luar cakupan (booking/bayar/dll.)",
}


class MarketAnalysisError(ValueError):
    """Raised when input data, location env, schema, or reference checks fail."""
