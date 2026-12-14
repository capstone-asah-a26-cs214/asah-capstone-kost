# Laboratorium A/B pesan promosi

**Data simulasi. SIMULASI — bukan data usaha Kost Umik Susi.**

Demonstrasi ini hanya menguji metode. Dampak pesan terhadap calon penghuni belum diketahui. Jangan memilih pesan usaha berdasarkan angka di sini.

## Rancangan sebelum pengamatan

A menonjolkan harga dan ketersediaan. B menonjolkan fasilitas dan keterangan biaya terverifikasi. Satu unit adalah satu paparan sintetis independen dengan hasil klik biner.

**[asumsi]** Peluang acuan 10%, target 15%, selisih minimum 5 poin persentase, α 5%, daya 80%, dua sisi, alokasi seimbang. Pada skenario pembanding kedua peluang 10%. Kanal dan hari diacak, tanpa pelacakan orang atau pesan yang dikirim.

Ambil m sebagai rata-rata peluang. Jumlah per kelompok dibulatkan ke atas dari [(z₀,₉₇₅√(2m(1−m)) + z₀,₈√(pA(1−pA)+pB(1−pB))) / (pB−pA)]².

Kebutuhan minimum **686 paparan per kelompok** (1372 total). Rencana tetap 800 per kelompok (1600 per skenario), daya pendekatan 85,70% untuk efek rancangan. Tidak ada penghentian dini.

## Hasil simulasi

H0 menyatakan peluang sama. H1 menyatakan peluang berbeda. Uji z dua sisi memakai proporsi gabungan di bawah H0. Interval Wald 95% untuk selisih B − A memakai galat baku terpisah. Perubahan relatif membagi selisih dengan proporsi A.

### Selisih rancangan

| Pesan | Paparan | Klik | Proporsi |
| --- | ---: | ---: | ---: |
| A | 800 | 81 | 10,125% |
| B | 800 | 118 | 14,750% |

Selisih 4,625 poin persentase (IK 95% 1,40 hingga 7,85 poin), perubahan relatif 45,68%. Statistik z 2,8030, nilai p 0,005064.

H0 ditolak pada taraf 5% dalam simulasi ini.

### Tanpa efek yang ditanamkan

| Pesan | Paparan | Klik | Proporsi |
| --- | ---: | ---: | ---: |
| A | 800 | 79 | 9,875% |
| B | 800 | 82 | 10,250% |

Selisih 0,375 poin persentase (IK 95% -2,57 hingga 3,32 poin), perubahan relatif 3,80%. Statistik z 0,2493, nilai p 0,803122.

Bukti belum cukup untuk menolak H0 pada taraf 5%. Hal ini tidak membuktikan kedua pesan setara.

## Batas dan pengulangan

Perbedaan dipengaruhi peluang yang ditetapkan dan pengacakan. Satu realisasi tanpa efek tidak mengukur tingkat kesalahan jangka panjang. **[asumsi]** Uji ditahan bila ada sel di bawah lima, jumlah paparan kurang atau alokasi akhir menyimpang.

Dua puluh kamar tidak mencukupi bila kamar dijadikan unit. Agregat kunjungan dan klik usaha belum memasangkan paparan acak dengan respons independen. Pengguna dapat mengklik berulang. Percobaan langsung memerlukan persetujuan dan rancangan pencatatan tersendiri.

Dari `ml/` jalankan `python -m pipelines.promotion_experiment`. Seed 42. [Hasil terstruktur](../../data/simulated/promotion-experiment-lab/results.json) dan [notebook](../../ml/notebooks/eksperimen-promosi.ipynb).
