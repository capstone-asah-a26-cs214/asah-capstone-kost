# Biaya perawatan dan jadwal pemeriksaan

**Data simulasi. SIMULASI — bukan data usaha Kost Umik Susi.**

Gunakan contoh ini untuk berlatih memisahkan pekerjaan terjadwal dari kebutuhan dana. Nominal tidak mewakili tarif teknisi. Konfirmasikan kebutuhan dan interval dengan teknisi atau panduan perangkat sebelum membuat jadwal sebenarnya.

## Pengeluaran simulasi menurut kategori

**[asumsi]** Desember 2023 hingga November 2026, 20 aset termasuk empat AC, 240 kejadian. Biaya dihitung sekali saat pekerjaan selesai. Biaya terjadwal sudah termasuk dalam total.

| Kategori | Biaya | Porsi | Kumulatif |
| --- | ---: | ---: | ---: |
| Air | Rp7.345.000 | 25,48% | 25,48% |
| Listrik | Rp6.285.000 | 21,80% | 47,29% |
| Atap | Rp4.685.000 | 16,25% | 63,54% |
| Servis AC | Rp4.370.000 | 15,16% | 78,70% |
| Inspeksi | Rp3.570.000 | 12,39% | 91,08% |
| Pintu | Rp2.570.000 | 8,92% | 100,00% |

Total Rp28.825.000. Mulai pemeriksaan rincian biaya dari Air yang porsinya paling besar.

## Jadwal pemeriksaan

Tanggal dihitung dari servis terakhir. Untuk Desember 2026 hingga Mei 2027, pekerjaan yang sudah jatuh tempo dihitung sekali di awal, lalu interval dihitung dari pemeriksaan tersebut. Jangan menjumlahkan dua skenario alternatif dengan jadwal aset.

| Aset AC | Jadwal aset | Interval 3 bulan | Interval 6 bulan |
| --- | --- | --- | --- |
| SIM-01 | 2026-12-08 | 2026-12-08 | 2027-03-08 |
| SIM-02 | 2027-01-12 | 2026-10-12 (lewat) | 2027-01-12 |
| SIM-03 | 2027-02-11 | 2027-02-11 | 2027-05-11 |
| SIM-04 | 2027-03-07 | 2026-12-07 | 2027-03-07 |

Skenario AC 3 bulan menghasilkan 8 pemeriksaan AC dalam enam bulan.

Skenario AC 6 bulan menghasilkan 4 pemeriksaan AC dalam enam bulan.

[Jadwal seluruh aset dan skenario](../../data/simulated/maintenance-budget-forecast/schedule.csv).

## Proyeksi satu bulan

**[asumsi]** Latih mulai 24 bulan dan perluas satu bulan tiap putaran. Ada 12 bulan uji, 2025-12 sampai 2026-11. Setiap pembanding melihat riwayat yang sama. Ridge (α 1) memakai lag 1, 2, 3 dan 12 bulan, dibakukan hanya pada data latih. Nilai negatif dibatasi ke nol.

| Metode | MAE | RMSE | WAPE | Estimasi 2026-12 |
| --- | ---: | ---: | ---: | ---: |
| Bulan terakhir | Rp318.333 | Rp351.372 | 40,42% | Rp1.115.000 |
| Rata-rata 3 bulan | Rp259.722 | Rp328.857 | 32,98% | Rp1.236.667 |
| Ridge | Rp292.329 | Rp374.502 | 37,12% | Rp771.682 |

Pilihan ilustrasi menurut MAE terendah adalah **Rata-rata 3 bulan**. Bila seri, dahulukan RMSE lebih kecil. MAE adalah rata-rata besar kesalahan, RMSE memberi bobot lebih pada galat besar. WAPE membagi jumlah galat absolut dengan total aktual. Dibulatkan ke rupiah terdekat.

Metode dipilih dari periode evaluasi yang sama. Galat tersebut tidak menjamin akurasi pada bulan mendatang. Jadwal di atas terpisah dari estimasi total. Jangan menambahkan biayanya lagi.

Jalankan `python -m pipelines.maintenance_budget` dari `ml/`, seed 42. [Hasil per bulan](../../data/simulated/maintenance-budget-forecast/results.json) dan [kamus data](../../data/data-dictionary.md).
