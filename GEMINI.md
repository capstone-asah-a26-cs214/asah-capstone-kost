# GEMINI.md — Aturan Sesi untuk Antigravity

Berkas aturan workspace ini dibaca otomatis oleh Antigravity di setiap sesi baru pada repo ini. Aturan proyek tidak disalin ke sini agar tidak ada dua versi aturan.

- **Aturan proyek:** baca dan ikuti `CLAUDE.md` seluruhnya sebelum mengubah apa pun. Jika `docs/keputusan.md` bertentangan dengan `CLAUDE.md`, ikuti `docs/keputusan.md` dan beri tahu pemilik repo.
- **Awal sesi:** baca `docs/STATUS.md` di awal setiap sesi, dan perbarui hanya bagian yang berubah di akhir sesi kerja.
- **Scratchpad:** setiap penyebutan "scratchpad" di `CLAUDE.md` (untuk log run test dan salinan berkas percobaan negatif) berarti `F:\kost-scratch\` (di luar repo).
- **Aturan keselamatan Google Cloud dan Firebase:** PC ini sudah login `gcloud` dan memiliki Application Default Credentials ke proyek Google Cloud sungguhan (`kost-umik-susi`). Dilarang menjalankan perintah `gcloud`, `gsutil`, atau `firebase` apa pun selain `firebase emulators:...` tanpa izin tertulis pemilik repo untuk perintah spesifik tersebut.
- **Pengaman Claude Code tidak berlaku di sini:** aturan deny di `.claude/settings.json` hanya berlaku untuk Claude Code dan tidak melindungi asisten ini. Anggap seluruh larangan di `CLAUDE.md` bagian 12 berlaku penuh.
- **Larangan kata sandi (ditetapkan pemilik repo, 30 November 2026):** asisten tidak pernah meminta, menerima, atau mengetikkan kata sandi. Bila login dibutuhkan, buka jendela browser dan tunggu pemilik repo login sendiri.
