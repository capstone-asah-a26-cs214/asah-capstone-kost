# Design — room-occupancy-cycles

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## Perhitungan

- **[asumsi]** Lihat satu tahun berjalan sampai akhir kemarin WIB, mulai pada tanggal yang sama tahun lalu (28 Februari jika perlu). Hitung 365 atau 366 hari. Awal resmi memotong jendela. Tanpa tanggal resmi, seluruh tampilan berstatus masa uji coba. Hindari label tahunan penuh bila ada hari yang tidak tercatat atau belum terkonfirmasi.
- Di `/pengelola/indikator?siklus=1`, AdminGate mendahului pembacaan profil, kamar, peristiwa dan laporan perawatan dengan pembaca rentang tanggal yang sudah ada. Tanpa rute API, indeks, panggilan model, tulisan atau field baru. Tampilan terpisah dari indikator biasa, satu kartu per kamar aktif terverifikasi. Tanpa isi catatan, biaya atau identitas.
- Gunakan semantik akhir hari `roomStateOn` dari indikator. Pisahkan event dan kamar simulasi. Urut waktu dan ID, lalu ringkas perubahan per hari. **[asumsi]** Dua perubahan status yang berbeda nilainya pada hari yang sama menandai hari tinjauan. Konfirmasi ulang status identik tidak menambah perubahan. Riwayat simulasi tidak menjadi bukti keadaan sebelumnya.
- Penghitung hari kosong dimulai saat tersedia. Masuk median hanya ketika kedua sisi rangkaian teramati terisi. Hari draf, nonaktif atau belum terkonfirmasi memutus rangkaian. Kekosongan yang memotong batas awal dilaporkan sebagai durasi teramati. **[asumsi]** Kategori berulang bila sedikitnya dua laporan pada hari yang termasuk pengamatan untuk kamar yang sama, terlepas dari status penyelesaian.
- `python -m pipelines.occupancy_cycles` dari `ml`, seed 42. **[asumsi]** Tahun 2025, 20 kode × 365 hari, hunian 30–180 hari, kosong 1–30 hari sebelum pemotongan dan sisipan kasus khusus, 80 laporan dengan pengulangan, koreksi dan data belum pasti. Simpan CSV dan JSON di `data/simulated/room-occupancy-cycles/` dan laporan terpisah di `docs/analysis/`.

## Uji

Bandingkan hitungan contoh antara pipeline dan logika TypeScript. Uji batas WIB dan tahun kabisat, koreksi, rangkaian terpotong, median, pengabaian sumber tanpa izin, kegagalan pembacaan, sesi, 360 dan 1280 px.
