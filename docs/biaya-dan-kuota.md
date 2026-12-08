# Biaya dan kuota layanan Google

Ditulis 8 Desember 2026 (spec `owner-insights`, butir 5). Dokumen ini mencatat
konfigurasi Cloud Run yang sedang berjalan, layanan Google yang dipakai, dan
kuota gratis menurut halaman resmi Google. Dokumen ini **bukan** tagihan dan
bukan perkiraan biaya bulanan: angka pemakaian sebenarnya hanya bisa dibaca di
halaman Billing Google Cloud oleh pemilik akun billing.

Tidak ada perintah billing di dokumen ini, dan tidak ada perintah billing yang
dijalankan untuk menulisnya.

## 1. Konfigurasi Cloud Run saat ini

Dibaca 8 Desember 2026 lewat perintah baca-saja
`gcloud run services describe <layanan> --region asia-southeast2 --format="value(...)"`
yang hanya meminta field skala, memori, CPU, dan nama revisi (log
`F:\kost-scratch\log-1450-run-describe.txt`, di luar repo).

| Layanan | Revisi aktif saat dibaca | Instance minimum | Instance maksimum | Memori | CPU | Penagihan CPU |
| --- | --- | --- | --- | --- | --- | --- |
| `kost-web` (publik) | `kost-web-00028-ktd` | 0 (anotasi tidak dipasang, nilai bawaan) | 2 | 1Gi | 1000m (1 vCPU) | berbasis permintaan (anotasi `cpu-throttling` tidak dipasang, nilai bawaan) |
| `kost-ml` (privat) | `kost-ml-00018-hvg` | 0 (anotasi tidak dipasang, nilai bawaan) | 2 | 512Mi | 1000m (1 vCPU) | berbasis permintaan (anotasi `cpu-throttling` tidak dipasang, nilai bawaan) |

Region kedua layanan: `asia-southeast2` (Jakarta). Revisi di atas adalah
revisi sebelum deploy spec `owner-insights`; deploy berikutnya memakai flag
yang sama (`--memory 1Gi --max-instances 2` untuk `kost-web`,
`--max-instances 2` untuk `kost-ml`), jadi nilai skala dan memori tidak
berubah.

Arti "instance minimum 0": saat tidak ada pengunjung, tidak ada instance yang
menyala. Akibatnya permintaan pertama setelah sepi kena *cold start*
(tercatat sekitar 6 detik untuk `kost-ml` pada uji live 2 Desember 2026,
`docs/keputusan.md`). Apakah Cloud Run menagih sesuatu saat nol instance
**belum diverifikasi** dari halaman harga Cloud Run, karena isi halaman itu
tidak terbaca saat diakses (lihat bagian 4).

## 2. Layanan Google yang dipakai

| Layanan | Dipakai untuk | Lokasi |
| --- | --- | --- |
| Cloud Run | Dua layanan `kost-web` dan `kost-ml` | `asia-southeast2` |
| Cloud Build | Build image saat `gcloud run deploy --source` | dijalankan Google saat deploy |
| Artifact Registry | Menyimpan image hasil build deploy dari sumber | dibuat otomatis oleh deploy dari sumber |
| Firestore (database `(default)`, Native) | Data kamar, profil kost, FAQ, kunjungan, klik WhatsApp, kuota chat, `chatEvents`, `chatAnswers`, catatan perawatan `maintenanceLogs` | `asia-southeast2` |
| Cloud Storage | Bucket foto kamar privat | `asia-southeast2` |
| Firebase Authentication | Login email dan kata sandi pengelola (satu akun) | global |
| Vertex AI: Gemini | Menyusun jawaban chatbot (`GEMINI_MODEL`, lokasi `global`) | di luar Indonesia (`docs/keputusan.md`, Tahap B) |
| Vertex AI: embedding teks | Retrieval chatbot (`EMBEDDING_MODEL`, lokasi `EMBEDDING_LOCATION`) | `asia-southeast1` |

## 3. Kuota gratis menurut halaman resmi Google

Semua angka di bawah dikutip dari halaman resmi, diakses 8 Desember 2026.
Halaman tidak menampilkan tanggal pembaruan terakhir.

Sumber A: Google Cloud, "Free Tier usage limits",
<https://docs.cloud.google.com/free/docs/free-cloud-features> (dialihkan dari
`cloud.google.com/free/docs/free-cloud-features`).

| Layanan | Kuota gratis (kutipan) | Catatan untuk proyek ini |
| --- | --- | --- |
| Cloud Run (penagihan berbasis permintaan) | "2 million requests per month", "360,000 GB-seconds of memory, 180,000 vCPU-seconds of compute time", "1 GB of outbound data transfer from North America per month" | Baris Cloud Run tidak menyebut batas region. |
| Cloud Build | "2,500 build-minutes per month for machine type e2-standard-2" | Hanya terpakai saat deploy. |
| Artifact Registry | "0.5 GB of storage per month" | Image lama dari setiap deploy ikut menumpuk dan berpotensi melewati kuota gratis 0,5 GB (ukuran sebenarnya belum diperiksa). Pembersihan lewat *cleanup policy* dilakukan pemilik repo sendiri di Google Cloud Console, bukan oleh agen. |
| Firestore | "1 GiB of storage per project", "50,000 reads, 20,000 writes, and 20,000 deletes per day per project", "10 GiB per month of outbound data transfer" | Kuota per proyek. |
| Cloud Storage | "5 GB-months of regional storage (US regions only)", "5,000 Class A Operations per month", "50,000 Class B Operations per month" | Halaman yang sama: "The Free Tier benefits for Cloud Storage apply only to usage in the us-east1, us-west1, and us-central1 regions." Bucket foto ada di `asia-southeast2`, jadi **tidak** masuk kuota gratis Cloud Storage. |
| Vertex AI (Gemini dan embedding) | Tidak ada di tabel Free Tier. Halaman menulis: "If a product isn't listed, then check the product's pricing page". | Dianggap **berbayar per pemakaian**. Halaman harga Vertex AI tidak terbaca saat diakses (bagian 4), jadi tidak ada angka harga di sini. |

Sumber B: Firestore, "Manage data retention with TTL policies",
<https://docs.cloud.google.com/firestore/native/docs/ttl>.

- "TTL delete operations count towards your document delete costs." Jadi
  penghapusan otomatis `chatAnswers` (90 hari) dan `chatVisitorQuotas` ikut
  dihitung ke kuota hapus Firestore di atas.
- "Data is typically deleted within 24 hours after its expiration date."
  Dokumen yang sudah lewat `expiresAt` bisa masih terlihat sampai sekitar 24 jam.

Sumber C: Firebase, "Pricing", <https://firebase.google.com/pricing>.

- Authentication (baris Identity Platform): "Monthly active users" "50K MAUs"
  pada paket Spark, dan "No-cost up to 50K MAUs" pada paket Blaze. Halaman
  tidak menulis angka terpisah untuk email dan kata sandi; baris ini yang
  paling dekat. Proyek ini hanya punya satu akun pengelola.

## 4. Yang belum terverifikasi

Halaman berikut diakses 8 Desember 2026 dan menjawab HTTP 200, tetapi isinya
tidak terbaca (hanya judul halaman). Angka di dalamnya tidak ditulis di sini,
dan tidak diisi dari ingatan:

- <https://cloud.google.com/run/pricing> ("Cloud Run pricing"): apakah ada biaya
  saat nol instance dengan penagihan berbasis permintaan.
- <https://cloud.google.com/firestore/pricing> ("Firestore pricing"): harga di
  atas kuota gratis dan apakah kuota gratis hanya untuk satu database.
- <https://cloud.google.com/artifact-registry/pricing>,
  <https://cloud.google.com/build/pricing>: harga di atas kuota gratis.
- <https://cloud.google.com/vertex-ai/generative-ai/pricing>: harga Gemini dan
  embedding per token atau per karakter.

Pemilik repo dapat membuka halaman itu di browser dan melengkapi bagian ini.

## 5. Kesimpulan jujur

- Proyek ini **tidak sepenuhnya gratis**: Vertex AI (Gemini dan embedding)
  tidak masuk Free Tier, dan bucket foto di `asia-southeast2` di luar region
  kuota gratis Cloud Storage.
- Cloud Run, Firestore, Cloud Build, dan Artifact Registry punya kuota gratis
  bulanan atau harian. Apakah pemakaian proyek tetap di bawah kuota itu belum
  diukur; angkanya ada di halaman Billing, bukan di repo.
- Penahan biaya yang sudah ada di aplikasi: instance maksimum 2 per layanan,
  instance minimum 0, batas pesan chatbot per pengunjung dan per hari
  (`POST /api/chat`), dan batas waktu panggilan ke `kost-ml` dan Gemini.

## 6. Peringatan anggaran (budget alert)

Status peringatan anggaran: [diisi pemilik repo]

Langkah membuatnya ada di `docs/setup-gcp.md`, langkah 7. Peringatan anggaran
hanya mengirim pemberitahuan; peringatan itu tidak menghentikan pemakaian saat
anggaran terlewati.
