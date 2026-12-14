# Design — official-data-start

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## Perubahan lokal

Tambahkan panduan di `KostProfileForm` dan sesuaikan keterangan Ringkasan, Indikator serta panduan pengelola. Pertahankan `AdminGate`, `Suspense`, `saveKostProfileAction`, Zod, kegagalan dan hak akses yang sudah ada. Tidak ada field baru atau perubahan kontrak. Tanggal nyata tetap menjadi keputusan manusia.

**[asumsi]** Pratinjau berupa hari pertama perbandingan yang mungkin, dihitung dengan rumus yang sama dengan Indikator. Hari pertama resmi ditambah 56 hari kalender WIB karena hari ini masih berjalan. Berikan hari WIB saat render dari server agar pratinjau awal konsisten. Hubungkan petunjuk dan galat dengan kolom, umumkan hasil tanpa memindahkan fokus. Tombol Simpan tetap satu-satunya pemicu perubahan.

## Bukti

Uji unit kalender, tanggal kosong dan tak sah, pergantian bulan dan tahun. Playwright mencakup tanggal kosong dan masa depan, pratinjau tanpa penulisan, penyimpanan eksplisit hanya di emulator, akses, lebar ponsel, kembalinya nilai setelah muat ulang dan ketiadaan panggilan ML. Pastikan regresi cetak Ringkasan dan pembacaan tanggal Indikator.
