# Design — natural-language-room-search

Disetujui sekaligus oleh pemilik repo melalui /goal, 14 Desember 2026, tanpa tinjauan per spec; ditinjau ulang setelah goal selesai.

[Kebutuhan](requirements.md) · [Tugas](tasks.md)

## Aliran

- Saringan GET katalog tetap komponen server. **[asumsi]** Tambahkan kolom opsional yang dapat dibuka dengan JavaScript. Browser mengirim JSON ke `POST /api/parse-room-query` dengan asal yang sama. Rute publik hanya menerjemahkan permintaan melalui `POST /parse-room-query` privat. Tidak mengembalikan daftar kamar. Lihat [kontrak](../../../docs/api-contract.md). Tanpa Server Action publik baru, perubahan Firestore, cookie atau variabel konfigurasi.
- Setelah memeriksa respons, gunakan GET `/` dengan daftar parameter terstruktur dan tampilkan penafsiran. **[asumsi]** Permintaan berhasil mengganti saringan lama. Gunakan status sesuai pilihan eksplisit, seperti saringan GET. Harga maksimal inklusif atau kurang dari eksklusif menjadi `harga` dan `batas`. Kamar mandi luar hanya cocok bila tercatat eksplisit. Parameter salah diabaikan. Ambigu, layanan gagal, tanpa hasil dan keadaan loading diberi umpan balik. Tidak ada pelonggaran diam-diam.
- **[asumsi]** Batasi teks 200 karakter dan body web 2.048 byte, tolak pola kontak. Harga bulanan sampai Rp99.999.999. Angka tunggal dengan satuan rupiah atau singkatan dibaca sebagai plafon sesuai parser chatbot. Batasi pencarian pada AC, kamar mandi, satu plafon dan ketersediaan. Minta penjelasan untuk syarat di luar itu. Dukung `toilet dalam`, negasi AC dan variasi nominal. Pertahankan penanganan kamar terisi pada chatbot.
- Tambah penanda eksklusif di `RoomQuery`, aturan bersama untuk nominal dan frasa, serta konteks hitung kamar yang membedakan operator. Hasil pencarian katalog diperiksa ulang oleh web sebelum navigasi.
- **[asumsi]** Dari `ml`, jalankan `python -m pipelines.catalog_search` dengan seed 42. Seratus kalimat valid, 25 ambigu dan 25 di luar cakupan, lima parafrasa per grup, pembagian grup menurut kelas 80/20. Tanpa pelatihan. Simpan input dan metrik di `data/simulated/natural-language-room-search/` serta laporan luring. Uji browser menunjukkan perilaku alur. Keberhasilan pengguna perlu sesi dengan pengunjung sungguhan.

## Uji

Uji batas harga di chatbot dan katalog, asal dan ukuran body, operator dan respons tidak sah, penolakan pengiriman kontak, contoh Lampiran, bahasa negatif, pengabaian angka tanpa konteks, tampilan 360 dan 1280 px, tombol hapus, kegagalan parser dan regresi GET.
