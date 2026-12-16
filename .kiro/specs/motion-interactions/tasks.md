# Tugas gerak dan interaksi

Disetujui sekaligus oleh pemilik repo melalui /goal, 15 Desember 2026, tanpa tinjauan per fase; ditinjau ulang setelah rilis.

[Kebutuhan](requirements.md) · [Rancangan](design.md) · [Keputusan M-A–M-G](../../../docs/keputusan.md#gerak-dan-interaksi-15-desember-2026)

Setiap tugas satu commit sesudah pemeriksaan M-D lulus. Log, tangkapan layar dan laporan ringkas berada di scratchpad pemilik.

- [x] 1. Satukan token, umpan balik kontrol, panah rincian dan batas gerak chat yang berulang. Dokumentasikan gerak dan uji kontrol, cetak serta pengurangan gerak. R1, R3.2, R5.
- [x] 2. Pastikan isi yang dikirim server terbaca tanpa JavaScript. Uji GET, rincian, tautan publik dan panel bersesi pada empat ukuran. R1.3, R2, R4.2, R5.2–3.
- [x] 3. Tambahkan isyarat pencarian, kartu, galeri, navigasi dan masuk bagian terpilih. Uji utilitas, fokus, layanan gagal, masuk sekali dan CLS. R1, R2, R5.
- [x] 4. Beri tanggapan buka-tutup chat, giliran pesan, tunggu dan kesalahan. Uji fokus, pengumuman dan pengurangan gerak. R1, R3, R5.
- [x] 5. Terapkan respons panel untuk navigasi, segmen, simpan, dialog, pemberitahuan, salin dan hasil laporan. Uji keyboard, keadaan gagal, cetak dan pengurangan gerak. R1, R4, R5.
- [x] 6. Kecilkan JS awal pencarian agar umpan balik juga memenuhi batas terhadap rilis lama yang diukur. Pertahankan ikon, bentuk GET, validasi dan hasil kosong. Uji utilitas URL dan aset tanpa skrip. R2, R5.2–3, R6.2.
- [x] 7. Hapus gerak otomatis dan pengamat bagian dari detail kamar setelah TBT HP melampaui batas. Pertahankan reaksi kontrol dan galeri manual. Uji halaman publik, lalu ulangi gerbang dengan metode yang sama. R2.3–4, R5, R6.2.

## Revisi 2, 16 Desember 2026

- [x] 8. Terapkan gaya ceria dan gesit sesuai M-F. Uji gelombang titik sampai permintaan selesai, kartu, rincian kamar, navigasi, simpan dan urutan masuk. R1–R5.
- [x] 9. Bandingkan Lighthouse dan JS dengan versi sebelum perubahan. Verifikasi pada commit bersih, rekam bukti dua lebar dan jalankan prosedur rilis web. R6.

## Gerbang penutupan

R6 berlaku atas gabungan seluruh tugas. Spec selesai setelah lint, tipe, kedua run penuh dan pengukuran lulus pada commit rilis. Ikuti M-F dan M-G untuk rilis dan catatan hasil setelah verifikasi.
