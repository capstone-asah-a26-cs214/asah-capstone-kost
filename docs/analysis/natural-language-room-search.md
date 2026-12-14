# Evaluasi pencarian kamar dengan kalimat

**SIMULASI — bukan data usaha Kost Umik Susi**

Dari `ml`, jalankan `python -m pipelines.catalog_search` dengan seed 42. Acuan berasal dari 20 kombinasi kriteria, lima maksud ambigu dan lima topik di luar cakupan, masing-masing dalam lima variasi. Sebanyak 20% grup per kelas disisihkan untuk uji. Parser memakai aturan tetap tanpa pelatihan. Tidak ada riwayat pengguna.

Kecocokan penuh memerlukan jenis hasil dan kelima nilai sama dengan acuan. Akurasi batas mensyaratkan nominal serta operator benar pada pencarian dengan harga. Precision per kriteria membagi kecocokan nilai aktif dengan banyaknya nilai yang diterapkan. Recall membaginya dengan banyaknya nilai yang diminta. Non-AC dihitung sebagai nilai aktif. Matriks memakai baris acuan dan kolom prediksi, berurutan parsed, ambiguous, out_of_scope.

## Pengembangan

120 kalimat. Kecocokan penuh 1.000. Akurasi batas 1.000 dari 55 kasus harga. Akurasi kelas 1.000, macro-F1 1.000.

| Kelas | Jumlah | Precision | Recall | Matriks kebingungan |
| --- | ---: | ---: | ---: | --- |
| parsed | 80 | 1.000 | 1.000 | [80, 0, 0] |
| ambiguous | 20 | 1.000 | 1.000 | [0, 20, 0] |
| out_of_scope | 20 | 1.000 | 1.000 | [0, 0, 20] |

| Kriteria | Diminta | Diterapkan | Precision | Recall |
| --- | ---: | ---: | ---: | ---: |
| ac | 50 | 50 | 1.000 | 1.000 |
| bathroom | 50 | 50 | 1.000 | 1.000 |
| price_limit | 55 | 55 | 1.000 | 1.000 |
| operator | 55 | 55 | 1.000 | 1.000 |
| availability | 45 | 45 | 1.000 | 1.000 |

## Uji

30 kalimat. Kecocokan penuh 1.000. Akurasi batas 1.000 dari 10 kasus harga. Akurasi kelas 1.000, macro-F1 1.000.

| Kelas | Jumlah | Precision | Recall | Matriks kebingungan |
| --- | ---: | ---: | ---: | --- |
| parsed | 20 | 1.000 | 1.000 | [20, 0, 0] |
| ambiguous | 5 | 1.000 | 1.000 | [0, 5, 0] |
| out_of_scope | 5 | 1.000 | 1.000 | [0, 0, 5] |

| Kriteria | Diminta | Diterapkan | Precision | Recall |
| --- | ---: | ---: | ---: | ---: |
| ac | 10 | 10 | 1.000 | 1.000 |
| bathroom | 10 | 10 | 1.000 | 1.000 |
| price_limit | 10 | 10 | 1.000 | 1.000 |
| operator | 10 | 10 | 1.000 | 1.000 |
| availability | 5 | 5 | 1.000 | 1.000 |

## Batas penggunaan

Kata-kata templat beririsan dengan aturan. Lihat `metrics.json` untuk setiap ketidakcocokan. Saringan biasa tetap dibutuhkan untuk syarat lain. Pengujian keberhasilan pengguna belum dijalankan. Ukur proporsi peserta yang menemukan kamar sesuai syarat menggunakan contoh yang disepakati, tanpa menyimpan teks pencarian pribadi.
