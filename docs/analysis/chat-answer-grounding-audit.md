# Pemeriksaan fakta jawaban chatbot

**SIMULASI — bukan data usaha Kost Umik Susi**

Tujuannya menemukan pernyataan untuk ditinjau manusia. Skor berikut hanya menguji aturan pada kalimat buatan.
Tidak ada pertanyaan atau riwayat pengunjung yang dipakai.

Jalankan dari `ml` dengan `python -m pipelines.answer_audit`. Seed 42. Lima topik mencakup hewan dan pengecualian, jam malam, status, harga, serta fasilitas. Tiap topik memiliki empat skenario dan tiga kelas, masing-masing tiga parafrasa. Seluruh kelas dalam satu skenario per topik ditahan untuk uji. Tidak ada parameter yang dilatih.

Untuk sumber harga yang telah berubah, simulasi menerapkan penahanan lokal sebelum pemeriksaan teks. Perilaku sebenarnya pada waktu perubahan dokumen diuji terpisah di web.

Pengukuran awal tersimpan di `first-run.json`. Akurasi dan macro-F1 uji awal masing-masing 0,978. Tiga kasus pengembangan dan satu kasus uji dengan kalimat ajakan untuk bertanya tentang jam malam keliru dianggap pernyataan. Aturan kini menahan ajakan klarifikasi. Sampel dan pembagian tetap. Angka berikut adalah uji ulang setelah hasil awal dilihat, sehingga tidak memberi validasi independen.

Urutan kelas untuk matriks adalah sesuai, perlu diperiksa, bukti tidak cukup. Baris menunjukkan kelas acuan dan kolom menunjukkan hasil. Cakupan menghitung bagian yang dinilai sesuai atau perlu diperiksa.

## Pengembangan

135 pasangan. Akurasi 1.000, macro-F1 1.000, cakupan 66.7%.

| Kelas | Jumlah | Precision | Recall | Matriks kebingungan |
| --- | ---: | ---: | ---: | --- |
| consistent | 45 | 1.000 | 1.000 | [45, 0, 0] |
| review | 45 | 1.000 | 1.000 | [0, 45, 0] |
| insufficient | 45 | 1.000 | 1.000 | [0, 0, 45] |

Jumlah hasil berbeda dari acuan sebanyak 0. Lihat ID kasus di `metrics.json`.

## Uji

45 pasangan. Akurasi 1.000, macro-F1 1.000, cakupan 66.7%.

| Kelas | Jumlah | Precision | Recall | Matriks kebingungan |
| --- | ---: | ---: | ---: | --- |
| consistent | 15 | 1.000 | 1.000 | [15, 0, 0] |
| review | 15 | 1.000 | 1.000 | [0, 15, 0] |
| insufficient | 15 | 1.000 | 1.000 | [0, 0, 15] |

Jumlah hasil berbeda dari acuan sebanyak 0. Lihat ID kasus di `metrics.json`.

## Batas penggunaan

Kalimat terstruktur sering memakai kosakata yang juga ada dalam aturan. Skor ini tidak mengukur mutu chatbot produksi. Kalimat majemuk, singkatan, konteks percakapan, jawaban tanpa kode kamar dan perubahan sumber tetap memerlukan pemeriksaan manusia. Satu klaim yang cocok tidak menjamin semua kalimat benar.
