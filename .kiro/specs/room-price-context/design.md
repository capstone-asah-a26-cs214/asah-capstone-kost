# Design — room-price-context

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## Pilihan dan aliran data

- **[asumsi]** Gunakan empat segmen Rungkut dan tanggal iklan 12 November 2026 sebagaimana [laporan spec 7](../../../docs/analysis/laporan-analisis-data.md). Tanggal potret kamar di CSV berbeda. Tanpa perluasan ke kecamatan lain atau percobaan v5.
- Dari `ml`, jalankan `python -m pipelines.market_analysis.price_context --output-dir ../web/lib/server`. Ekspor luring berkas kecil yang ikut build server, tanpa impor kode lintas layanan. Hanya baca `posisi-harga-kost.csv` dan `bq1-price-by-area-segment.csv`. Cocokkan populasi, status sampel dan kuartil bulanan per kunci unik. Gagalkan ekspor jika kedua sumber bertentangan. Abaikan segmen kecil. Tidak ada angka acak atau pengunduhan.
- Setelah gerbang panel, Server Component memakai hasil dasar `/predict-price` untuk memastikan kecamatan. Validasi berkas saat dibaca. Tentukan segmen dari `hasAc` dan `private_bathroom`. **[asumsi]** Kotak kamar mandi dalam yang tidak dicentang masuk kelompok luar atau lainnya, seperti pada spec 7. Penanda simulasi data atau status menutup pembanding.
- Hitung luas dari panjang × lebar. Bagi harga resmi dengan luas asli lalu bulatkan ke rupiah terdekat. Median harga per m² berasal dari sebaran rasio iklan. Tampilkan keterbatasan dan panduan memeriksa selisih bulanan bersama selisih per m². Tanpa saran otomatis untuk mengganti harga.
- Gunakan slot anak pada kartu interaktif untuk keluaran server. Hanya segmen terpilih dirender. Tidak ada panggilan tambahan, perubahan kontrak, kredensial, konfigurasi, indeks atau penulisan Firestore.

## Verifikasi

Uji silang statistik dan daftar kolom ekspor, duplikasi, ukuran kecil, pembulatan, sumber rusak, akses, pergantian simulasi, lebar layar dan kegagalan layanan.
