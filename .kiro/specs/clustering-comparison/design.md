# Design — clustering-comparison

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## R1 — Kontrak data luring

Jalankan `python -m pipelines.clustering_comparison` di `ml`. Seed 42. **[asumsi]** 200 kontrak, enam tagihan per kontrak dari Januari hingga Juni 2026. Empat skenario sama banyak menciptakan pola heterogen. Nominal dipilih bebas dari skenario. Kode kontrak buatan, tanggal dan rupiah simulasi hanya ada di `data/simulated/clustering-comparison/` atau fixture. Q3A mengecualikan pekerjaan serta demografi. Periksa bidang, label, pasangan kontrak dan bulan, tanggal serta nilai konsisten.

Potret per 31 Mei menghitung ulang kondisi tagihan dari tanggal jatuh tempo dan tanggal bayar yang sudah diketahui. Jika belum dibayar hingga batas, hitung hari berjalan dan seluruh tagihan tertunggak. Jangan memakai jumlah atau status pelunasan masa depan. Bulan Juni hanya digunakan setelah penentuan kelompok. **[asumsi]** R adalah hari sejak jatuh tempo terakhir yang terlewat, atau panjang periode ditambah satu bila tidak pernah terlambat. F jumlah keterlambatan. M simpan rupiah tunggakan dan gunakan rasionya terhadap total tagihan untuk meredam pengaruh beda nominal. Fitur tambahan berupa median lama keterlambatan positif, nol bila selalu tepat waktu. Laporkan proporsi tepat waktu sebagai deskripsi karena melengkapi F secara persis.

## R2 — Eksperimen yang dapat ditelusuri

**[asumsi]** Standardisasi satu matriks empat fitur dengan `StandardScaler`. K-Means k=3, 20 inisialisasi, seed 42 dan Agglomerative k=3 dengan Ward dan jarak Euclidean. Sebelum melatih, periksa nilai hingga, jumlah observasi lebih dari k, variasi, dan profil unik. Sebelum metrik, periksa tepat tiga kelompok terisi, label seukuran data, variasi dan pusat berbeda. Validasi skor hingga. Gunakan 20 subsampel acak yang sama, masing-masing 80% tanpa pengembalian. Hitung Adjusted Rand Index (ARI) terhadap label penuh pada baris yang sama. Jelaskan kegagalan jika ada.

**[asumsi]** Pilih ilustrasi menurut Silhouette tertinggi, lalu Davies-Bouldin terendah dan Calinski-Harabasz tertinggi bila seri. Tampilkan juga stabilitas, profil dan proporsi terlambat Juni per kelompok. Tidak ada hasil untuk orang atau model terpasang.

## R3 — Bukti

Modul data dan evaluasi terpisah di `ml/pipelines/clustering_comparison/`. Simpan CSV berlabel, JSON, grafik ringkasan dan [laporan](../../../docs/analysis/clustering-comparison.md). Tanpa perubahan API atau layanan. Uji data rusak, bulan kosong, pembatasan waktu termasuk bayar lintas bulan, kecukupan data, label rusak, matriks identik, ketiga skor dibandingkan langsung dengan scikit-learn, stabilitas, keluaran ulang serta kegagalan tulis.
