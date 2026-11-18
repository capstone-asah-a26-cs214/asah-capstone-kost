# Kamus data

Setiap berkas data di `data/` dicatat di sini: sumber, lisensi, tanggal dibuat atau diunduh, dan arti tiap kolom (`CLAUDE.md` bagian 8). Data simulasi disimpan di `data/simulated`, diberi label di dalam berkas dan di tampilan, dan tidak dilaporkan sebagai data usaha.

## `data/simulated/sample-room.json`

| Hal | Isi |
| --- | --- |
| Jenis | **Data simulasi.** Bukan data Kost Umik Susi. |
| Sumber | Dibuat tim di repo ini pada 19 November 2026 untuk uji nyata pratinjau tautan (task 21 dan 23, spec `project-foundation`, requirement 22.9). |
| Lisensi | Tidak berlaku; tidak diambil dari pihak lain. |
| Dipakai oleh | `web/scripts/seed-sample-room.ts` (`npm run seed-sample-room`). |
| Foto | Tidak disimpan di repo. Path foto diberikan saat skrip dijalankan; foto hanya yang diizinkan pemilik repo (Q5). Skrip membuang EXIF dan lokasi GPS dan tidak mengunggah berkas asli. |

Kolom:

| Kolom | Tipe | Arti |
| --- | --- | --- |
| `label` | teks | Label simulasi. Skrip berhenti bila tidak diawali "DATA SIMULASI". |
| `createdOn` | tanggal (YYYY-MM-DD) | Tanggal berkas dibuat. |
| `room.code` | teks | Kode kamar contoh: `CONTOH-01`. |
| `room.name` | teks atau null | Nama kamar; tidak diisi. |
| `room.roomType` | teks | Tipe kamar: "Standar". Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. |
| `room.monthlyPrice` | bilangan bulat rupiah | 750000. Ditetapkan pemilik repo sebagai data simulasi, bukan tarif Kost Umik Susi. |
| `room.facilities` | daftar teks | "Kasur", "Lemari", "Meja belajar". Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. |
| `room.houseLocation` | `front` atau `back` | `front` (rumah depan). Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. |
| `room.hasAc` | boolean | `false`. Dipilih tim untuk uji **[asumsi, bukan fakta UMKM]**. |
| `room.dataSource` | `simulated` | Sumber data kamar. Menjadi penanda "Data simulasi" di halaman dan pratinjau (7.5, 18.4). |
| `room.statusSource` | `simulated` | Sumber status hunian. Menjadi penanda "Status hunian simulasi.". |
| `photo.altText` | teks | Teks alternatif foto contoh. |

Status hunian tidak ada di berkas: kamar baru selalu "belum terkonfirmasi" (`unconfirmed`), dan kamar ditandai `verified` oleh skrip setelah fotonya tersimpan.
