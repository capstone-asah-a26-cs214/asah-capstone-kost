# Siklus pengisian ulang dan perawatan

**SIMULASI — bukan data usaha Kost Umik Susi**

Jalankan dari `ml` dengan `python -m pipelines.occupancy_cycles`. Seed 42. Contoh mencakup 20 kamar buatan pada 365 hari tahun 2025. Durasi hunian diacak antara 30–180 hari, kekosongan 1–30 hari. Batas tahun memotong periode. Disisipkan status belum terkonfirmasi dan koreksi yang pulih sebelum akhir hari. Dua belas laporan air pertama sengaja dipusatkan pada tiga kode.

7.300 hari-kamar menghasilkan 53 siklus teramati. Ada 80 laporan dan 11 kamar dengan kategori berulang.

Satu siklus memerlukan status terisi di kedua sisi hari tersedia. Hari belum pasti memutus pengamatan. Median memakai durasi yang selesai saja. Kolom masih kosong memuat jumlah hari tersedia berturut-turut sampai akhir tahun. Koreksi dihitung sebagai hari yang perlu ditinjau. Kategori berulang memiliki sedikitnya dua laporan.

| Kode | Siklus | Hari tersedia | Median hari kosong | Masih kosong | Belum pasti | Hari koreksi | Laporan | Kategori berulang |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| SIM-01 | 4 | 36 | 6,5 | 0 | 4 | 1 | 4 | water (4) |
| SIM-02 | 3 | 13 | 3 | 0 | 0 | 0 | 7 | water (5) |
| SIM-03 | 3 | 55 | 18 | 0 | 0 | 0 | 8 | furniture (2), internet (2), water (4) |
| SIM-04 | 3 | 57 | 23 | 0 | 0 | 1 | 3 | — |
| SIM-05 | 3 | 34 | 5 | 0 | 4 | 0 | 4 | furniture (2) |
| SIM-06 | 3 | 58 | 20 | 0 | 0 | 0 | 3 | — |
| SIM-07 | 2 | 48 | 24,0 | 0 | 0 | 1 | 3 | — |
| SIM-08 | 2 | 29 | 14,5 | 0 | 0 | 0 | 7 | internet (2), water (2) |
| SIM-09 | 3 | 37 | 3 | 7 | 4 | 0 | 6 | electricity (2) |
| SIM-10 | 3 | 34 | 13 | 0 | 0 | 1 | 2 | — |
| SIM-11 | 3 | 65 | 22 | 0 | 0 | 0 | 5 | water (4) |
| SIM-12 | 2 | 26 | 9,5 | 7 | 0 | 0 | 1 | — |
| SIM-13 | 2 | 36 | 17,5 | 1 | 4 | 1 | 0 | — |
| SIM-14 | 3 | 42 | 13 | 0 | 0 | 0 | 3 | electricity (2) |
| SIM-15 | 2 | 36 | 18,0 | 0 | 0 | 0 | 5 | internet (3) |
| SIM-16 | 2 | 28 | 5,0 | 18 | 0 | 1 | 4 | electricity (2), internet (2) |
| SIM-17 | 2 | 42 | 21,0 | 0 | 4 | 0 | 1 | — |
| SIM-18 | 2 | 21 | 10,5 | 0 | 0 | 0 | 8 | electricity (2), furniture (2), water (3) |
| SIM-19 | 3 | 39 | 5 | 3 | 0 | 1 | 2 | — |
| SIM-20 | 3 | 53 | 20 | 0 | 0 | 0 | 4 | — |

Gunakan contoh ini untuk memeriksa rumus dan urutan peninjauan. Status tidak mengidentifikasi orang yang pindah. Laporan berulang tidak membuktikan penyebab kekosongan.
