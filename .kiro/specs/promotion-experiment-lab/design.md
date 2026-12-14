# Design — promotion-experiment-lab

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## Alur luring

Jalankan `python -m pipelines.promotion_experiment` dari `ml`. Modul menghitung kebutuhan, membangkitkan dua skenario terpisah, memvalidasi sebelum analisis, lalu menulis `effect.csv`, `null.csv` dan `results.json` di `data/simulated/promotion-experiment-lab/` serta [laporan](../../../docs/analysis/promotion-experiment-lab.md). Notebook hanya memanggil pipeline dan menampilkan laporan. Tidak ada akun, endpoint, model aktif atau basis data yang terlibat.

## Rancangan statistik (R1–R2)

- A menonjolkan harga dan ketersediaan, B fasilitas dan penjelasan biaya terverifikasi. Unit adalah satu paparan sintetis independen. **[asumsi]** Bagi tanggal dan kanal secara acak terpisah dari varian. Skenario nol memakai 10% pada kedua varian. Gunakan generator lokal per skenario dengan seed tetap dan identitas paparan unik.
- Dengan m rata-rata dua peluang, hitung kuadrat dari jumlah kuantil normal 1−α/2 dikali √(2m(1−m)) dan kuantil daya dikali √(pA(1−pA)+pB(1−pB)). Bagi dengan kuadrat selisih peluang. Bulatkan ke atas untuk tiap varian. Periksa pula daya pendekatan pada 800 per varian.
- H0 berarti peluang sama, H1 berbeda. Gunakan galat baku gabungan di bawah H0 untuk z dan peluang ekor ganda. Interval Wald selisih memakai galat baku tak tergabung. Perubahan relatif membagi selisih dengan proporsi A. **[asumsi]** Tahan inferensi bila ada sel dengan kurang dari lima observasi, n belum mencapai minimum atau ukuran akhir belum lengkap. Tulis alasan saat metrik tidak terdefinisi. Keputusan uji hanya menyangkut simulasi.
- Validasi bidang tertutup, label, kanal, ID dan klik sebelum menghitung. Hindari pembacaan berkas masukan luar. Berkas status keluar ditulis setelah perhitungan berhasil. Kegagalan I/O diteruskan ke pemanggil.

## Pengujian (R1–R3)

Pytest memeriksa rumus, batas keputusan, uji simetris dan tanpa efek, kelangkaan, data cacat dan kosong, dua hasil ulang identik di direktori sementara, konsistensi agregat dari CSV, pelabelan dan kegagalan tulis. Regresi web meliputi promosi manual, termasuk kedua run penuh.
