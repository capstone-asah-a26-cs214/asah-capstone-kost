# Requirements — official-data-start

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Rancangan](design.md) · [Tugas](tasks.md)

Sebagai pengelola saya ingin menyepakati tanggal mulai data resmi dengan pemilik setelah penggunaan operasional dimulai dan melihat pengaruhnya sebelum menyimpan (Q6A).

## R1 — Pilihan bersama

- **R1.1** WHEN Profil kost dibuka, THE SYSTEM SHALL menjelaskan bahwa tanggal baru diisi setelah pemakaian operasional dimulai dan disepakati bersama. Kolom yang belum diisi tetap kosong, tanpa tanggal bawaan atau perubahan otomatis. Ringkasan dan petunjuk tidak menganjurkan pengisian untuk demo.
- **R1.2** WHEN pengelola mengisi tanggal sah, THE SYSTEM SHALL menjelaskan batas masa uji coba dan menampilkan tanggal pertama dua periode 28 hari lengkap dalam WIB. Perubahan isian saja tidak menyimpan apa pun.
- **R1.3** IF tanggal kosong, THEN THE SYSTEM SHALL menahan pratinjau dan menjelaskan bahwa tanggal dapat dibiarkan kosong. IF tanggal tidak sah atau di masa depan, THEN THE SYSTEM SHALL menahan pratinjau dan menolak penyimpanan nilai itu dengan pesan perbaikan.
- **R1.4** WHEN pengelola menyimpan pilihan sah secara eksplisit, THE SYSTEM SHALL mempertahankan alur penyimpanan, pemisahan masa uji coba, rekap dan unduhan CSV yang sudah ada.

## R2 — Akses

- **R2.1** IF sesi hilang atau pengguna bukan admin, THEN THE SYSTEM SHALL menolak akses. IF autentikasi atau Firestore gagal, THEN THE SYSTEM SHALL mempertahankan pesan kegagalan tanpa menampilkan tanggal buatan.
- **R2.2** WHILE layanan ML tidak tersedia, THE SYSTEM SHALL tetap mendukung pemilihan tanggal pada lebar 360 dan 1280 px, dengan status memuat, berhasil dan gagal serta petunjuk terbaca pembaca layar.
