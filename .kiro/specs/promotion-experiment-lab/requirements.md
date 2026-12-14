# Requirements — promotion-experiment-lab

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Sebagai pemilik, saya ingin melihat berapa paparan yang dibutuhkan dan bagaimana membaca perbandingan dua pesan, tanpa mengirim pesan atau mengubah promosi usaha (Q5A, ide 7).

## R1 — Rancangan sebelum melihat hasil

- **R1.1** WHEN pipeline dimulai, THE SYSTEM SHALL menghitung ukuran sampel minimum per kelompok dan keseluruhan dengan pendekatan normal dua proporsi independen, dua sisi, alokasi seimbang. **[asumsi]** Peluang A 10%, B 15%, efek minimum 5 poin persentase, taraf 5%, daya 80%.
- **R1.2** IF peluang atau taraf tidak di antara nol dan satu, target sama dengan acuan atau daya tidak memadai, THEN THE SYSTEM SHALL menolak rancangan dengan alasan sebelum menghasilkan data.
- **R1.3** WHEN ukuran telah ditetapkan, THE SYSTEM SHALL mengacak seimbang 800 paparan per varian dalam masing-masing dua skenario, efek rancangan serta tanpa efek. **[asumsi]** Seed 42, satu klik biner Bernoulli per paparan independen, tidak ada pemeriksaan untuk berhenti dini.

## R2 — Pengukuran

- **R2.1** WHEN data sah dan lengkap, THE SYSTEM SHALL melaporkan per skenario jumlah paparan dan klik, proporsi, selisih absolut B dikurangi A, perubahan relatif, interval kepercayaan 95% selisih, statistik z dan nilai p dua sisi.
- **R2.2** IF baris hilang penanda simulasi, berisi paparan ganda, skenario campur, varian asing atau klik selain 0 dan 1, THEN THE SYSTEM SHALL menolak analisis dengan alasan. IF data kosong, satu kelompok hilang atau jumlah belum mencukupi, THEN THE SYSTEM SHALL menjelaskan kekurangan dan menahan kesimpulan uji.
- **R2.3** IF proporsi acuan nol atau syarat pendekatan normal gagal, THEN THE SYSTEM SHALL menjelaskan ukuran yang tidak dapat dihitung tanpa menggantinya dengan angka rekaan.

## R3 — Reproduksi dan batas

- **R3.1** WHEN dijalankan dua kali dengan konfigurasi sama, THE SYSTEM SHALL menulis CSV, hasil terstruktur dan laporan Markdown yang identik, berlabel simulasi, tanpa data pribadi, disertai notebook pemanggil.
- **R3.2** WHILE tidak ada sesi web, jaringan atau layanan luar, THE SYSTEM SHALL berjalan lokal tanpa endpoint, akses data usaha, pengiriman pesan, diskon atau percobaan langsung. IF berkas tidak dapat ditulis, THEN THE SYSTEM SHALL keluar dengan galat, tanpa mencetak status sukses.
- **R3.3** WHEN menampilkan hasil, THE SYSTEM SHALL menyatakan bahwa simulasi hanya memperagakan metode, menjelaskan keterbatasan agregat saat ini dan menghindari keputusan promosi nyata.
