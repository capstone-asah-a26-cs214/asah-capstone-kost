# Requirements — price-model-refinement

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Revisi penjelasan [price-prediction](../price-prediction/requirements.md) untuk ide 8 sesuai Q7A. Sebagai pemilik, saya ingin tahu seberapa jauh perkiraan harga dapat meleset di Rungkut dan apa yang perlu saya periksa sebelum memperlakukannya sebagai pembanding. Gunakan bersama [konteks segmen](../room-price-context/requirements.md).

## R1 · Bukti untuk keputusan

1. WHEN pemilik membuat ringkasan internal, THE SYSTEM SHALL menyajikan R², MAE, RMSE dan MAPE validasi silang latih serta uji historis secara berdampingan, dasar pemilihan v4, batas target dan riwayat pembukaan data uji.
2. WHEN rincian uji tersedia, THE SYSTEM SHALL menyebut jumlah pengamatan dan galat khusus Rungkut serta arah selisih menurut rentang harga iklan, batas penggunaan untuk satu kamar dan langkah telaah pemilik.
3. WHILE Q7A berlaku, THE SYSTEM SHALL mempertahankan model v4 beserta harga resmi, membedakan bukti yang ada dari usulan E0–E5 dan tidak membuka eksperimen v5 (pilihan Q7B).

## R2 · Pemeriksaan dan batas akses

1. WHEN ringkasan dibuat, THE SYSTEM SHALL memeriksa kesesuaian versi, data, pemisahan grup, pemilihan dari CV, metrik, populasi dan hash artefak v4 sebelum menulis.
2. IF berkas hilang, kosong, berformat salah, versi tidak cocok, kelompok bocor, angka tidak sah, dukungan Rungkut kurang atau agregat tidak konsisten, THEN THE SYSTEM SHALL gagal dengan pesan singkat tanpa menimpa laporan.
3. WHEN dijalankan tanpa sesi aplikasi atau saat layanan luar mati, THE SYSTEM SHALL bekerja luring hanya dengan artefak lokal. THE SYSTEM SHALL tidak mengunduh data, membuka iklan mentah, memuat objek model, mengubah endpoint atau menulis ke Firestore.
