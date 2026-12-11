# Bukti per kriteria — project-foundation

Ditulis 22 November 2026 untuk task 59 (requirement 21.7). Berkas ini memetakan setiap kriteria di `.kiro/specs/project-foundation/requirements.md` ke test otomatis atau catatan pemeriksaannya.

- **Versi:** commit `main` sesudah task 59; PC, Windows 11, Node.js 24.11.1, npm 11.6.2, OpenJDK 21.0.13.1, firebase CLI 15.36.0, Playwright 1.65.1 (Chromium), Python 3.12.10 di `ml/.venv`.
- **Hasil gerbang terakhir:** gerbang task 58: `npm run test:all` lulus (unit 662, emulator 496), `npm run test:e2e` lulus (41), pytest 130 lulus. Gerbang sesudah berkas ini ditulis ada di catatan uji, "Task 59".
- **Status** hanya salah satu dari:
  - `lulus`: ada test otomatis yang lulus atau catatan pemeriksaan nyata.
  - `lulus sebagian (…)`: sebagian terbukti; isi kurung menyebut bagian yang belum dan di mana dibuktikan.
  - `belum diuji`: belum ada bukti. Semua kriteria **[nyata]** yang belum dibuktikan ditulis begini, bukan lulus.
  - `dikerjakan spec lain (…)`: kriteria **[layar]** milik spec yang disebut.
- **Bentuk bukti:** test Vitest atau Playwright ditulis `` `berkas` › "judul" `` (judul `it`, `test`, atau `describe`); pytest `` `berkas` › `nama_test` ``; catatan `` `berkas` › bagian "judul bagian" ``. Butir dipisah titik koma; teks lain di sel adalah penjelasan.
- **Penjaga:** `web/tests/evidence-map.test.ts` memeriksa bentuk berkas ini dan setiap rujukannya: tiap kriteria muncul tepat sekali, status salah satu dari empat bentuk, kriteria [nyata] yang tertunda di `tasks.md` berstatus `belum diuji`, kriteria [layar] berstatus `dikerjakan spec lain (…)`, dan setiap berkas, judul test, dan judul bagian yang dirujuk ada. Test itu tidak menilai benar atau tidaknya status `lulus`; itu berasal dari hasil run. Bila test yang dirujuk berganti nama atau pindah, berkas ini diperbarui di commit yang sama (`CLAUDE.md` bagian 2).
- **Catatan kredensial:** sampai task 57, test unit, e2e, dan pytest di PC berjalan dengan `GOOGLE_APPLICATION_CREDENTIALS` terwarisi dari lingkungan User PC; test emulator menghapusnya di `web/tests/emulator/setup.ts`. Sejak task 58 gerbang dijalankan dengan variabel itu dihapus untuk proses itu (catatan uji, "Task 58"). Sejak task 61 test unit, proses Playwright, dan server e2e sendiri menghapus variabel itu, memakai folder konfigurasi gcloud kosong, dan tidak mencari metadata server, sehingga Application Default Credentials di folder pengguna tidak terbaca (catatan uji, "Task 61").

## Requirement 1 — Kerangka repo dan batas server

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 1.1 | lulus | `docs/testing/project-foundation.md` › bagian "Task 2 — Scaffold `web` (17 November 2026)"; `docs/testing/project-foundation.md` › bagian "Task 50 — Scaffold `ml` dan konfigurasi (22 November 2026)"; `ml/tests/test_requirements.py` › `test_runtime_file_pins_every_package` |
| 1.2 | lulus | `web/tests/structure.test.ts` › "keeps public pages under (public)/ and admin pages under pengelola/"; `web/tests/structure.test.ts` › "contains no other modules" |
| 1.3 | lulus | `web/tests/structure.test.ts` › "finds the marker in each module" |
| 1.4 | lulus | `docs/testing/project-foundation.md` › bagian "Task 4 — Penjaga batas impor (17 November 2026)"; percobaan 4-4: build gagal saat modul `server-only` diimpor komponen klien |
| 1.5 | lulus | `web/tests/lint-boundaries.test.ts` › "Admin SDK and Google Cloud libraries (1.5)" |
| 1.6 | lulus | `web/tests/structure.test.ts` › "finds Admin SDK imports only in lib/server/firebase.ts"; `web/tests/structure.test.ts` › "uses getAdminStorage only in lib/server/storage.ts, besides its definition"; `web/tests/emulator/firebase-admin.test.ts` › "initialises the app once and reuses it" |
| 1.7 | lulus | `web/tests/lint-boundaries.test.ts` › "lib/schemas does not import lib/server (1.7)" |
| 1.8 | lulus | `web/tests/lint-boundaries.test.ts` › "lib/firebase-client is only for the login form (1.8)" |
| 1.9 | lulus | `web/tests/cross-service.test.ts` › "finds no import in web whose path leaves web"; `ml/tests/test_boundaries.py` › `test_ml_does_not_import_or_read_web` |
| 1.10 | lulus | `web/tests/cross-service.test.ts` › "finds no such import or host outside ml"; `web/tests/cross-service.test.ts` › "has no such package among the web dependencies, direct or locked" |
| 1.11 | lulus | `ml/tests/test_boundaries.py` › `test_ml_has_no_firestore_or_storage_code`; `ml/tests/test_boundaries.py` › `test_ml_requirements_have_no_firestore_or_storage_package` |
| 1.12 | lulus | `web/tests/lint-boundaries.test.ts` › "scripts, tests, and e2e are off limits to application code (1.12)" |

## Requirement 2 — Konfigurasi tanpa kunci rahasia

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 2.1 | lulus | `web/tests/config.test.ts` › "lists every required, optional, and emulator variable once"; `web/tests/config.test.ts` › "holds only local emulator or made-up values"; `ml/tests/test_env_example.py` › `test_lists_the_variables_of_requirement_2`; `ml/tests/test_env_example.py` › `test_holds_only_example_values` |
| 2.2 | lulus | `web/tests/config.test.ts` › "rejects the configuration when %s is missing"; `web/tests/startup-check.test.ts` › "exits with code 1 and names the missing variable"; `docs/testing/project-foundation.md` › bagian "Task 6 — Pemeriksaan saat mulai (17 November 2026)" |
| 2.3 | lulus | `ml/tests/test_startup.py` › `test_stops_with_a_nonzero_exit_code_without_gemini_model`; `ml/tests/test_config.py` › `test_gemini_model_is_required` |
| 2.4 | lulus | `web/tests/config.test.ts` › "accepts all required variables with every optional one empty (2.4)"; `ml/tests/test_startup.py` › `test_starts_without_google_credentials_and_optional_variables` |
| 2.5 | lulus | `ml/tests/test_startup.py` › `test_starts_without_google_credentials_and_optional_variables`; `ml/tests/test_health.py` › `test_answers_with_the_default_gemini_that_is_not_connected` |
| 2.6 | lulus | `web/tests/config.test.ts` › "finds none in application code" |
| 2.7 | lulus | `web/e2e/room-page.spec.ts` › "preview and canonical URLs follow the value the server was started with"; `web/tests/site.test.ts` › "builds its metadata with generateMetadata, not a static object" |
| 2.8 | lulus sebagian (isi image sungguhan diperiksa di spec 12) | `web/e2e/secrets-and-logs.spec.ts` › "the build output holds no key, token, or credential (2.8, 2.9)"; `web/e2e/secrets-and-logs.spec.ts` › "the Firebase values reach only the sign-in page, and no page or asset carries a key (2.8)"; `web/e2e/firebase-bundle.spec.ts` › "the browser Firebase SDK in the build output (R1.9, A10)"; nilai Firebase web dan SDK-nya hanya di `/pengelola/masuk` (spec `admin-auth`, task 5 dan 7) |
| 2.9 | lulus sebagian (isi image sungguhan kedua layanan diperiksa saat dibangun Cloud Build di spec 12) | `web/tests/repo-secrets.test.ts` › "holds no key, token, credential, or Secret Manager reference"; `web/tests/repo-secrets.test.ts` › "holds no file named like a key"; `web/tests/repo-secrets.test.ts` › "has no name of a secret, token, or password"; `ml/tests/test_image_secrets.py` › `test_the_image_files_hold_no_secret` |
| 2.10 | lulus | `web/tests/config.test.ts` › "ignores .env files"; `web/tests/config.test.ts` › "tracks .env.example" |
| 2.11 | lulus | `web/e2e/secrets-and-logs.spec.ts` › "error paths write no cookie, token, email, or message to the log (2.11)"; `ml/tests/test_error_logs.py` › `test_error_paths_never_log_the_users_text`; `ml/tests/test_image_command.py` › `test_image_command_listens_on_port_and_logs_to_stdout_without_client_addresses` |
| 2.12 | lulus | `web/tests/limits-constants.test.ts` › "$name in $file is the number $value in the source"; `web/tests/limits-constants.test.ts` › "no configuration names a limit" |

## Requirement 3 — Pengaman emulator

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 3.1 | lulus | `web/tests/startup-check.test.ts` › "exits with code 1 when an emulator variable is set on Cloud Run"; `web/tests/startup-check.test.ts` › "exits with code 1 when the values of .env.example are set on Cloud Run"; `docs/testing/project-foundation.md` › bagian "Task 6 — Pemeriksaan saat mulai (17 November 2026)"; hasil build standalone dengan isi `.env.local` dan `K_SERVICE` keluar dengan kode 1 di `docs/testing/project-foundation.md` › bagian "Task 58 — `README.md` dan nilai lokal di `.env.example` (22 November 2026)" |
| 3.2 | lulus | `web/tests/config.test.ts` › "emulator guard (3.2, 3.3, 3.4, 3.5)"; `web/tests/config.test.ts` › "names all emulator variables that are set on Cloud Run" |
| 3.3 | lulus | `web/tests/config.test.ts` › "checks the guard before required variables"; `web/tests/config.test.ts` › "re-checks on every call instead of caching the first result" |
| 3.4 | lulus | `web/tests/config.test.ts` › "uses the emulators when K_SERVICE is not set"; `web/tests/config.test.ts` › "gives a valid configuration that uses the emulators (3.4)" |
| 3.5 | lulus | `web/tests/config.test.ts` › "starts normally on Cloud Run without emulator variables" |
| 3.6 | lulus | `web/tests/config.test.ts` › "messages never show values (2.2, 3.6)"; `web/tests/config.test.ts` › "is refused on Cloud Run, naming the emulator variables without their values (3.1)" |
| 3.7 | lulus sebagian (tidak adanya variabel emulator di Cloud Run terbukti dari `gcloud run services describe`; `K_SERVICE` terisi tidak diperiksa langsung, dan diperiksa lagi di spec 12) | `docs/testing/project-foundation.md` › bagian "Langkah e: layanan" |

## Requirement 4 — `GET /health`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 4.1 | lulus | `web/tests/health.test.ts` › "answers 200 with a flat body"; `web/tests/health.test.ts` › "reports the time as ISO 8601 in UTC" |
| 4.2 | lulus | `web/tests/health.test.ts` › "imports only package.json"; `web/tests/health.test.ts` › "takes no request argument, so it cannot read cookies or headers" |
| 4.3 | lulus | `web/tests/health.test.ts` › "imports only package.json"; route tidak menyentuh layanan lain, jadi jawabannya tidak bergantung pada layanan itu |
| 4.4 | lulus | `ml/tests/test_health.py` › `test_answers_200_with_a_flat_body`; `ml/tests/test_health.py` › `test_does_not_call_gemini` |
| 4.5 | lulus | `ml/tests/test_health.py` › `test_answers_while_gemini_fails` |
| 4.6 | lulus | `web/tests/health.test.ts` › "has no healthz route folder"; `ml/tests/test_health.py` › `test_healthz_is_an_unknown_path` |
| 4.7 | lulus | `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)" (`kost-ml` hanya memberi `roles/run.invoker` ke SA `kost-web`, `GET /health` tanpa ID token ditolak `403`, dan lewat ID token `kost-web` menjawab `200`) |

## Requirement 5 — Koleksi Firestore dan security rules

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 5.1 | lulus | `web/tests/emulator/security-rules.test.ts` › "firestore.rules deny %s (5.1, 5.2)" |
| 5.2 | lulus | `web/tests/emulator/security-rules.test.ts` › "firestore.rules deny %s (5.1, 5.2)" |
| 5.3 | lulus | `web/tests/emulator/security-rules.test.ts` › "storage.rules deny %s (5.3)" |
| 5.4 | lulus | `web/tests/emulator/firebase-admin.test.ts` › "writes and reads a document that the rules deny to clients"; `web/tests/emulator/storage.test.ts` › "saves an object and reads the same bytes and content type back" |
| 5.5 | lulus | `web/tests/cross-service.test.ts` › "passes only those constants to .collection(), and uses all four"; `web/tests/cross-service.test.ts` › "defines the four collection names once each, with the names of the design"; `web/tests/emulator/rooms-create.test.ts` › "writes rooms/{code} with the starting values, the request ID, and server times"; `web/tests/emulator/whatsapp-clicks.test.ts` › "adds one to counts.{code} of today's document, with updatedAt, and nothing else"; `web/tests/emulator/chat-quota.test.ts` › "keeps only count, day, expiresAt, and updatedAt for a visitor, and count and updatedAt for the day" |
| 5.6 | lulus | `web/tests/cross-service.test.ts` › "never names a document by a path string"; `web/tests/emulator/chat-quota.test.ts` › "stores no address, user agent, or message text"; `web/tests/emulator/whatsapp-clicks.test.ts` › "stores only the code and the count of a click with visitor headers, and logs none of them" |
| 5.7 | lulus | `web/tests/emulator/rooms-create.test.ts` › "does not accept time fields or a status from the caller (5.7)"; `web/tests/emulator/rooms-create.test.ts` › "writes rooms/{code} with the starting values, the request ID, and server times" |
| 5.8 | lulus | `docs/testing/gcp-deployment.md` › bagian "Task A6 — Pemeriksaan keamanan HTTP & akses langsung bucket (30 November 2026)" (akses langsung URL `storage.googleapis.com` tanpa kredensial dijawab `403 AccessDenied`) |
| 5.9 | lulus | `web/tests/emulator/storage-unreachable.test.ts` › "fails openObjectStream with UPSTREAM_ERROR at the read deadline"; `web/tests/emulator/storage-unreachable.test.ts` › "fails saveObject with UPSTREAM_ERROR at the write deadline"; `web/tests/storage-deadline.test.ts` › "are 10 seconds for reads and 30 seconds for writes" |

## Requirement 6 — Repository kamar

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 6.1 | lulus | `web/tests/emulator/rooms-create.test.ts` › "writes rooms/{code} with the starting values, the request ID, and server times" |
| 6.2 | lulus | `web/tests/emulator/rooms-create.test.ts` › "uses the tidied code as the document ID (6.2)"; `web/tests/room-schema.test.ts` › "counts length after trimming" |
| 6.3 | lulus | `web/tests/room-schema.test.ts` › "accepts 1 and 20 characters and rejects 21"; `web/tests/room-schema.test.ts` › "explains the allowed characters" |
| 6.4 | lulus | `web/tests/emulator/rooms-create.test.ts` › "rejects with DUPLICATE_ROOM_CODE naming the code, and keeps the first room"; `web/tests/emulator/rooms-create.test.ts` › "rejects when the existing room has no request ID" |
| 6.5 | lulus | `web/tests/emulator/rooms-create.test.ts` › "creates exactly one room out of ten requests" |
| 6.6 | lulus | `web/tests/emulator/rooms-create.test.ts` › "accepts both rooms" |
| 6.7 | lulus | `web/tests/room-schema.test.ts` › "rejects the non-number %j"; `web/tests/room-schema.test.ts` › "says what is wrong"; `web/tests/emulator/rooms-update.test.ts` › "rejects an empty change, a negative price, and input that is not an object" |
| 6.8 | lulus | `web/tests/room-schema.test.ts` › "rejects a room without %s, naming only that field"; `web/tests/room-schema.test.ts` › "gives one entry per missing field, each with its own message"; `web/tests/emulator/rooms-create.test.ts` › "names every missing field of an almost empty room" |
| 6.9 | lulus | `web/tests/room-schema.test.ts` › "choice values (6.9)"; `web/tests/room-schema.test.ts` › "accepts every listed value" |
| 6.10 | lulus | `web/tests/emulator/rooms-update.test.ts` › "rejects marking a room without a price as verified, and leaves it unchanged"; `web/tests/room-schema.test.ts` › "rejects a verified room without a price, on the price field" |
| 6.11 | lulus | `web/tests/emulator/rooms-update.test.ts` › "accepts a draft without a price (6.11)"; `web/tests/emulator/rooms-create.test.ts` › "stores a draft without a price as null (6.11, 6.12)" |
| 6.12 | lulus | `web/tests/room-schema.test.ts` › "never turns a missing price into a number"; `web/tests/room-schema.test.ts` › "uses no .default() in the schema source" |
| 6.13 | lulus | `web/tests/emulator/rooms-status.test.ts` › "writes status, statusUpdatedAt, and updatedAt together and leaves the rest alone" |
| 6.14 | lulus | `web/tests/emulator/rooms-update.test.ts` › "moves updatedAt forward and leaves statusUpdatedAt and createdAt alone" |
| 6.15 | lulus | `web/tests/rooms-repository-guard.test.ts` › "exports only the known operations"; `web/tests/rooms-repository-guard.test.ts` › "has no call that deletes, replaces, or writes in bulk, except the one delete of a non-public room (R13.13)"; `web/tests/emulator/rooms-status.test.ts` › "rejects a code in a change of fields, and the room keeps its ID" |
| 6.16 | lulus | `web/tests/emulator/rooms-status.test.ts` › "sets isActive to false, keeps the document and its fields, and renews updatedAt" |
| 6.17 | lulus | `web/tests/emulator/rooms-update.test.ts` › "answers NOT_FOUND and creates no document"; `web/tests/emulator/rooms-status.test.ts` › "answers NOT_FOUND for an unknown code and creates no document (6.17)" |
| 6.18 | lulus | `web/tests/emulator/rooms-unreachable.test.ts` › "fails with SERVICE_UNAVAILABLE at the write deadline and writes nothing"; `web/tests/emulator/rooms-unreachable.test.ts` › "fails getPublicRoom with SERVICE_UNAVAILABLE at the read deadline" |
| 6.19 | lulus | `web/tests/emulator/rooms-update.test.ts` › "rejects fields that cannot be changed here, and leaves the room unchanged"; `web/tests/emulator/rooms-create.test.ts` › "invalid data (6.19, 6.23)" |
| 6.20 | lulus | `web/tests/room-schema.test.ts` › "does not appear in the schema, its errors module, or this test"; `web/tests/sample-room.test.ts` › "does not use Rp600 ribu, the interview example (6.20)" |
| 6.21 | lulus | `web/tests/firestore-call.test.ts` › "are 10 seconds for reads and 15 seconds for writes"; `web/tests/firestore-call.test.ts` › "wraps each Firestore operation" |
| 6.22 | lulus | `web/tests/emulator/rooms-create.test.ts` › "answers success and leaves the room as the first save wrote it"; `web/tests/emulator/rooms-create.test.ts` › "gives one room for two simultaneous saves with the same request ID (double click)" |
| 6.23 | lulus | `web/tests/room-schema.test.ts` › "rejects a room without a request ID, on the requestId field"; `web/tests/room-schema.test.ts` › "keeps a version 4 UUID as it is" |
| 6.24 | dikerjakan spec lain (`room-management`; dibuktikan di spec itu, task 10) | `web/tests/room-form.test.ts` › "makes version 4 UUIDs that the schema accepts, each different"; `web/e2e/rooms-panel.spec.ts` › "saves a draft room, moves to its edit page, and keeps it after a reload (R2.1, R2.7, R2.8, R2.11, R2.12)"; `web/e2e/rooms-panel.spec.ts` › "after an answer that does not arrive (503), saving again sends the same request ID and makes one room (R2.9)" |

## Requirement 7 — Pembacaan publik dan sumber data bersama

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 7.1 | lulus | `web/tests/emulator/rooms-public.test.ts` › "lists only active, verified rooms" |
| 7.2 | lulus | `web/tests/emulator/rooms-public.test.ts` › "has exactly the allowed fields, also when the document holds more" |
| 7.3 | lulus | `web/tests/emulator/rooms-public.test.ts` › "gives the same null for an unknown code, a draft, and an inactive room" |
| 7.4 | lulus | `web/tests/emulator/rooms-public.test.ts` › "keeps an unconfirmed room unconfirmed"; `web/tests/room-summary.test.ts` › "counts a status outside the list as unconfirmed, never as available" |
| 7.5 | lulus | `web/tests/emulator/rooms-public.test.ts` › "marks simulated data and simulated status separately"; `web/e2e/room-page.spec.ts` › "labels simulated data and simulated status" |
| 7.6 | lulus | `web/tests/emulator/rooms-public.test.ts` › "returns an empty list for an empty collection"; `web/tests/emulator/rooms-public.test.ts` › "returns an empty list when every room is a draft or inactive" |
| 7.7 | lulus | `web/tests/emulator/rooms-admin.test.ts` › "adds up: per status to the total, and total minus drafts to the catalogue"; `web/tests/room-summary.test.ts` › "counts active rooms only, drafts included, with drafts as their own number" |
| 7.8 | lulus | `web/tests/emulator/rooms-unreachable.test.ts` › "fails listPublicRooms with SERVICE_UNAVAILABLE instead of an empty list"; `web/tests/emulator/rooms-unreachable.test.ts` › "manager reads when Firestore cannot be reached (7.8, 6.21)" |
| 7.9 | dikerjakan spec lain (`public-catalog`, `room-dashboard`) | Status gagal di halaman katalog dan dashboard. Bagian `public-catalog` selesai (task 12): `web/e2e/catalog.spec.ts` › "shows a failure with a reload link, not the empty text, when Firestore is out of reach (R1.8)"; `web/e2e/room-detail.spec.ts` › "shows a failure, not the not-found page, with noindex when Firestore is out of reach (R2.9, C5)". Bagian dashboard selesai di `room-dashboard` task 6: `web/e2e/dashboard.spec.ts` › "with Firestore out of reach shows a failure with a retry link, and no 0 or empty text (R5.3)" |
| 7.10 | lulus | `web/tests/emulator/rooms-admin.test.ts` › "adds up: per status to the total, and total minus drafts to the catalogue"; `web/tests/room-summary.test.ts` › "keeps the sums for every prefix of a mixed list" |
| 7.11 | dikerjakan spec lain (`room-dashboard`) | Angka draf di dashboard, selesai di `room-dashboard` task 3 dan 5: `web/tests/dashboard-view.test.ts` › "has exactly the three status boxes with their numbers in the order of the catalogue, and the draft line (R1.3, R1.4, R1.10; panel-figma-v4 R7.1, R7.2)" (judul diganti di `panel-figma-v4` Task 6); `web/e2e/dashboard.spec.ts` › "each box equals the room list's box and the catalogue's cards; total, drafts, and inactive rooms reconcile (R1.3 to R1.9, R3.4)" |
| 7.12 | lulus | `web/tests/emulator/rooms-public.test.ts` › "has exactly the allowed fields, also when the document holds more"; `web/tests/emulator/rooms-admin.test.ts` › "builds each room from the allow-list, without createRequestId" |

## Requirement 8 — Sesi pengelola

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 8.1 | lulus | `web/tests/emulator/masuk-action.test.ts` › "sets the __session cookie with its attributes and redirects to /pengelola"; `web/tests/emulator/auth-create-session.test.ts` › "returns a __session cookie with HttpOnly, Secure, SameSite=Lax, Path=/ and 7 days" |
| 8.2 | lulus | `web/tests/emulator/masuk-action.test.ts` › "refuses a token that is not a token (8.2)"; `web/tests/emulator/masuk-action.test.ts` › "refuses an ID token of another project (8.2)"; `web/tests/emulator/auth-create-session.test.ts` › "rejects an expired ID token (8.2)"; `web/tests/emulator/masuk-action.test.ts` › "passes a string at the limit on to Authentication" |
| 8.3 | lulus | `web/tests/emulator/masuk-action.test.ts` › "refuses a sign-in made more than 5 minutes ago (8.3)"; `web/tests/emulator/auth-create-session.test.ts` › "rejects a sign-in made more than 5 minutes ago (8.3)" |
| 8.4 | lulus | `web/tests/emulator/masuk-action.test.ts` › "refuses an account without the admin claim (8.4)"; `web/tests/emulator/auth-create-session.test.ts` › "rejects an admin claim that is not exactly true (8.4)" |
| 8.5 | lulus | `web/tests/emulator/auth-session.test.ts` › "redirects to /pengelola/masuk without a valid session"; `web/e2e/panel-page.spec.ts` › "with a made-up cookie that gets past proxy.ts, the page sends the browser to /pengelola/masuk"; `web/tests/panel-pages-guard.test.ts` › "finds the panel pages" |
| 8.6 | lulus | `web/tests/emulator/panel-sign-out.test.ts` › "revokes every session of the account, removes the cookie, and goes to /pengelola/masuk" |
| 8.7 | lulus | `web/tests/emulator/auth-session.test.ts` › "revokes the account's tokens, removes the cookie, and the old cookie is refused afterwards" |
| 8.8 | lulus | `web/tests/emulator/auth-session.test.ts` › "returns the uid of an admin whose cookie is valid"; `web/tests/emulator/auth-session.test.ts` › "is unavailable, not 'no session', when nothing listens"; `web/tests/auth.test.ts` › "verifies the cookie with checkRevoked set to true" |
| 8.9 | lulus | `web/e2e/panel-page.spec.ts` › "shows the failure page with status 200, keeps the cookie and the URL, and shows no panel data"; `web/tests/emulator/auth-session.test.ts` › "fails with SERVICE_UNAVAILABLE, without a redirect and without touching the cookie, when the session cannot be checked" |
| 8.10 | lulus | `web/e2e/proxy.spec.ts` › "sends a panel page request without the cookie to /pengelola/masuk with 307"; `web/tests/proxy.test.ts` › "redirects HEAD as it redirects GET"; `web/tests/proxy.test.ts` › "passes on %s without a cookie, for adminAction() to refuse (T29)" |
| 8.11 | lulus | `web/e2e/proxy.spec.ts` › "does not run on /api/... or on public pages"; `web/tests/proxy.test.ts` › "proxy.ts checks no session (8.11)" |
| 8.12 | dikerjakan spec lain (`admin-auth`; dibuktikan di spec itu, task 5) | `web/e2e/sign-in.spec.ts` › "gives one message for a wrong password and an unknown email, keeps the email, and sets no cookie (R2.3, R2.13, A7)" |
| 8.13 | dikerjakan spec lain (`admin-auth`; dibuktikan di spec itu, task 5) | `web/e2e/sign-in.spec.ts` › "shows the message of the server for an account without the admin claim, and sets no cookie (R2.5)"; `web/e2e/sign-in.spec.ts` › "what the manager types stays out of logs, URLs, and storage (R2.10, R2.11)" |
| 8.14 | lulus | `docs/testing/gcp-deployment.md` › bagian "Task A6 — Pemeriksaan keamanan HTTP & akses langsung bucket (30 November 2026)" (cookie `__session` bertanda tangan palsu ditolak di proyek sungguhan: `/pengelola` menjawab `200` `no-store` dengan `NEXT_REDIRECT;replace;/pengelola/masuk;307;` dan 0 data panel, Playwright berakhir di `/pengelola/masuk`, serta `POST /api/admin/rooms/CONTOH-01/photos` dengan `Origin` sah menjawab `401 UNAUTHENTICATED`) |
| 8.15 | belum diuji | Spec 12: pengaturan proyek sungguhan |
| 8.16 | lulus | `web/tests/emulator/masuk-action.test.ts` › "returns SERVICE_UNAVAILABLE without a cookie when nothing listens"; `web/tests/emulator/auth-create-session.test.ts` › "fails with SERVICE_UNAVAILABLE when nothing listens"; `web/tests/auth.test.ts` › "fails with SERVICE_UNAVAILABLE when Authentication does not answer in time" |
| 8.17 | lulus | `web/tests/emulator/panel-sign-out.test.ts` › "still removes the cookie and says only this device was signed out"; `web/tests/emulator/panel-sign-out.test.ts` › "removes the cookie without running the handler when nothing listens"; `web/tests/emulator/auth-session.test.ts` › "still removes the cookie and logs no personal data when Authentication cannot be reached" |
| 8.18 | lulus | `web/tests/sign-out-notice.test.ts` › "gives the fixed notice for keluar=perangkat-ini"; `web/tests/sign-out-notice.test.ts` › "never returns text that holds the value it was given"; `web/e2e/sign-in.spec.ts` › "shows only the application's notice for keluar=perangkat-ini, and nothing for other values (R1.4)"; `web/e2e/sign-out.spec.ts` › "on the page whose session cannot be checked, Keluar signs this device out with the notice (R4.3, A3)" |
| 8.19 | lulus | `web/e2e/panel-page.spec.ts` › "shows the panel, is not stored, and fits 360 px"; `web/e2e/panel-page.spec.ts` › "shows the failure page with status 200, keeps the cookie and the URL, and shows no panel data" |

## Requirement 9 — `adminAction()` dan `requireAdminRequest()`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 9.1 | lulus | `web/tests/panel-actions-guard.test.ts` › "every panel export is made by adminAction() (9.1, 9.11)"; `docs/testing/project-foundation.md` › bagian "Bukti pola `'use server'` lewat build sungguhan (9.1)" |
| 9.2 | lulus | `web/tests/panel-actions-guard.test.ts` › "is only in the panel's actions.ts files and in the sign-in action file" |
| 9.3 | lulus | `web/tests/emulator/admin-action.test.ts` › "returns UNAUTHENTICATED without a cookie and has nothing to remove (9.3)" |
| 9.4 | lulus | `web/tests/emulator/admin-action.test.ts` › "returns UNAUTHENTICATED for a revoked cookie and removes it (9.4)" |
| 9.5 | lulus | `web/tests/emulator/admin-action.test.ts` › "returns UNAUTHENTICATED for an account without the admin claim and removes the cookie (9.5)"; `web/tests/emulator/admin-action.test.ts` › "returns UNAUTHENTICATED for an expired cookie and removes it (9.5)" |
| 9.6 | lulus | `web/tests/emulator/admin-action.test.ts` › "returns VALIDATION_ERROR with one entry per field and runs nothing" |
| 9.7 | lulus | `web/tests/emulator/admin-action.test.ts` › "runs the handler, calls revalidate once, and returns the data"; `web/tests/panel-actions-guard.test.ts` › "passes a function of the revalidate module as the third argument of adminAction()" |
| 9.8 | lulus | `web/tests/emulator/admin-action.test.ts` › "returns INTERNAL_ERROR without the message, stack, token or cookie, and logs none of them" |
| 9.9 | lulus | `web/tests/emulator/admin-action.test.ts` › "adminAction with a valid session (9.7, 9.9)"; `web/tests/emulator/admin-action.test.ts` › "passes the code and message of an AppError through" |
| 9.10 | lulus | `web/tests/emulator/panel-actions.test.ts` › "every panel action %s (9.10)" |
| 9.11 | lulus | `web/tests/panel-actions-guard.test.ts` › "finds a redirect only in signOut"; `web/tests/panel-actions-guard.test.ts` › "is set on signOut in (panel)/actions.ts and on nothing else" |
| 9.12 | lulus | `web/tests/emulator/panel-actions.test.ts` › "the guard finds the panel actions (9.12)"; `web/tests/emulator/panel-actions.test.ts` › "has at least one export to call" |
| 9.13 | lulus | `web/tests/emulator/admin-request.test.ts` › "answers 403, not 503, and never asks Authentication, when the Origin is wrong and Authentication is down"; `web/tests/emulator/photo-upload-checks.test.ts` › "answers 403 without an Origin header and with another Origin, before the session (9.13)" |
| 9.14 | lulus | `web/tests/emulator/admin-request.test.ts` › "answers 401 without a cookie and sets no cookie"; `web/tests/emulator/admin-request.test.ts` › "answers 401 for a cookie that is not valid and removes it" |
| 9.15 | lulus | `web/tests/emulator/admin-action.test.ts` › "returns SERVICE_UNAVAILABLE and keeps the cookie when nothing listens" |
| 9.16 | lulus | `web/tests/emulator/admin-request.test.ts` › "answers 503 and leaves the cookie alone when nothing listens" |
| 9.17 | lulus | `web/tests/emulator/admin-action.test.ts` › "removes the cookie and redirects with the notice, without the handler, when nothing listens"; `web/tests/emulator/panel-sign-out.test.ts` › "removes the cookie without running the handler when nothing listens" |
| 9.18 | lulus | `web/tests/emulator/admin-action.test.ts` › "lets redirect() through to Next.js and does not call revalidate" |
| 9.19 | lulus | `web/tests/admin-action-types.test.ts` › "compiles the allowed calls and refuses a call without the input an action needs" |

## Requirement 10 — Skrip akun pengelola

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 10.1 | lulus | `web/tests/emulator/create-admin.test.ts` › "creates an account without a password, sets the admin claim, and has the set-password email sent (10.1)"; dijalankan juga dari README di `docs/testing/project-foundation.md` › bagian "Task 58 — `README.md` dan nilai lokal di `.env.example` (22 November 2026)" |
| 10.2 | lulus | `web/tests/emulator/create-admin.test.ts` › "gives an existing account with a password the claim, keeps its other claims, and sends no email (10.2)" |
| 10.3 | lulus | `web/tests/emulator/create-admin.test.ts` › "refuses any command-line argument without printing it (10.3)" |
| 10.4 | lulus | `web/tests/emulator/create-admin.test.ts` › "creates an account without a password, sets the admin claim, and has the set-password email sent (10.1)"; `web/tests/emulator/create-admin.test.ts` › "refuses any command-line argument without printing it (10.3)"; keluaran diperiksa tanpa email, uid, kode, atau tautan |
| 10.5 | lulus | `web/tests/emulator/create-admin.test.ts` › "names a real project as the target and stops at a refused confirmation (10.5)" |
| 10.6 | lulus | `web/tests/emulator/create-admin.test.ts` › "changes nothing when the answer is not 'ya' (10.6)"; `web/tests/emulator/create-admin.test.ts` › "stops before asking for confirmation when the email is not valid, without repeating it (10.6)" |
| 10.7 | lulus | `web/tests/emulator/create-admin.test.ts` › "refuses the emulator with a project that is not demo- (10.7)" |
| 10.8 | lulus | `web/tests/cross-service.test.ts` › "recognises the calls, as the create-admin script shows"; `web/tests/cross-service.test.ts` › "finds none in the application" |
| 10.9 | lulus | `docs/testing/deploy-pratinjau.md` › bagian "Langkah 6 — `create-admin` ke proyek sungguhan (23 November 2026)"; laporan pemilik repo: email tiba, kata sandi diatur, masuk dari HP berhasil |
| 10.10 | lulus | `web/tests/emulator/create-admin.test.ts` › "sends the email again to an existing account that has no password yet (10.10)"; `web/tests/emulator/create-admin.test.ts` › "stops with a message when Authentication cannot be reached after 'ya' (10.10)" |
| 10.11 | dikerjakan spec lain (`admin-auth`; dibuktikan di spec itu, task 6) | `web/e2e/sign-in.spec.ts` › "forgetting the password (R3)"; `web/e2e/sign-in.spec.ts` › "gives the same message for a registered and an unknown email, and the emulator holds a code for the registered one only (R3.2, R3.6, R3.7)" |
| 10.12 | lulus | `web/tests/key-file-guard.test.ts` › "names the variable without its value when it is set (10.12)"; `web/tests/key-file-guard.test.ts` › "gives nothing when the variable is empty or not set (10.12)"; `web/tests/emulator/create-admin.test.ts` › "refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, without printing its value (10.12)"; `web/tests/emulator/create-admin.test.ts` › "still writes to the emulator while GOOGLE_APPLICATION_CREDENTIALS is set (10.12)"; `web/tests/emulator/seed-sample-room.test.ts` › "refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, without printing its value (10.12)"; `web/tests/emulator/seed-sample-room.test.ts` › "still writes to the emulators while GOOGLE_APPLICATION_CREDENTIALS is set (10.12)" |

## Requirement 11 — Unggah foto

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 11.1 | lulus | `web/tests/emulator/photo-upload-store.test.ts` › "answers 201 with the photo in the shape of the contract" |
| 11.2 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "a request failing two checks gets the earliest error (11.2)"; `web/tests/emulator/photo-upload-checks.test.ts` › "no session and too large: 401, and the body is never read" |
| 11.3 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "answers 413 from an honest Content-Length above the limit without reading the body"; `web/tests/emulator/photo-upload-checks.test.ts` › "counts the bytes and stops reading when a Content-Length of 1000 lies"; `web/e2e/photo-upload-body.spec.ts` › "answers 413 to a chunked body and stops long before 64 MB" |
| 11.4 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "answers 415 for text named .jpg and sent as image/jpeg (11.4)"; `web/tests/photos.test.ts` › "rejects files that are not JPEG, PNG, or WebP, whatever they claim to be" |
| 11.5 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "answers 409 for a room that already has 8 photos (11.5)" |
| 11.6 | lulus | `web/tests/emulator/photo-upload-store.test.ts` › "stores one, refuses the other with 409, and leaves no objects of the refused one"; `web/tests/emulator/rooms-photos.test.ts` › "keeps at most 8 when two additions to a room with 7 photos arrive together" |
| 11.7 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "answers 422 without a file part, with two files, and with the file sent as text (11.7)"; `web/tests/emulator/photo-upload-checks.test.ts` › "answers 422 for alt_text over 150 characters and for an unknown part" |
| 11.8 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "answers 400 for a body that is not multipart, and for a broken multipart body (11.8)" |
| 11.9 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "answers 404 for an unknown code and for a code that cannot exist (11.9)" |
| 11.10 | lulus | `web/tests/photos.test.ts` › "makes thumb.webp, large.webp, and og.jpg with the right sizes and formats"; `web/tests/photos.test.ts` › "leaves no EXIF in any derivative of a photo that had camera and GPS EXIF"; `web/tests/photos.test.ts` › "turns a photo taken sideways upright and drops the orientation tag" |
| 11.11 | lulus | `web/tests/photos.test.ts` › "returns the three derivatives as buffers and nothing else"; `web/tests/photos.test.ts` › "never touches the file system in lib/server/photos.ts" |
| 11.12 | lulus | `web/tests/emulator/rooms-photos.test.ts` › "appends the entry with the server's time and changes updatedAt"; `web/tests/emulator/photo-upload-store.test.ts` › "a valid upload (11.1, 11.12, 11.16)" |
| 11.13 | lulus | `web/tests/emulator/photo-upload-checks.test.ts` › "lets a draft room with 7 photos through every check, then refuses bytes that are no photo, storing nothing" |
| 11.14 | lulus | `web/tests/emulator/photo-upload-store.test.ts` › "the room gone while the photo was stored: the same 404 as an unknown code, and no objects left"; `web/tests/emulator/photo-upload-store.test.ts` › "an entry committed after the 503 has every object, served by /foto with a manager session" |
| 11.15 | lulus | `web/tests/emulator/photo-upload-store.test.ts` › "Cloud Storage failing on the second object: 502, the first object removed, the room unchanged and still usable" |
| 11.16 | lulus | `web/tests/emulator/photo-upload-store.test.ts` › "a valid upload (11.1, 11.12, 11.16)" |
| 11.17 | lulus | `web/tests/server-actions-no-files.test.ts` › "%s names no File, Blob, or FormData and reads no file body"; `web/tests/server-actions-no-files.test.ts` › "keeps the 1 MB Server Action body limit of Next.js" |
| 11.18 | dikerjakan spec lain (`room-management`; dibuktikan di spec itu, task 13) | `web/e2e/rooms-photos.spec.ts` › "sends the test photo as an upright JPEG of at most 1600 px without GPS, and stores it small, upright, and without GPS (R7.1, R7.2, R7.6, R7.8)"; `web/tests/photo-resize.test.ts` › "brings the longest side down to 1600 px and keeps the shape" |
| 11.19 | dikerjakan spec lain (`room-management`; dibuktikan di spec itu, task 13) | `web/e2e/rooms-photos.spec.ts` › "sends nothing for a file the browser cannot read, and names the formats (R7.3)" |
| 11.20 | dikerjakan spec lain (`room-management`; dibuktikan di spec itu, task 13) | `web/e2e/rooms-photos.spec.ts` › "shows the server's own message for a file above 5 MB (413) and for a GIF (415) (R7.4)"; `web/e2e/rooms-photos.spec.ts` › "on a 503 says the photo may be stored, and the reload button shows the photo that was (R7.5, T53)"; `web/e2e/rooms-photos.spec.ts` › "says the upload did not arrive when the connection is lost, with the reload button (K7)" |
| 11.21 | lulus | `docs/testing/gcp-deployment.md` › bagian "Task A7 — Uji HP `UJI-01` (draf), unggah foto, pembuangan GPS buatan, multipart Node `24.16.0`, dan batas 5 MB / 1 GiB (30 November 2026)" (unggah `4,64 MB` di Cloud Run `1 GiB` sukses `201` dalam `1,78 dtk` tanpa OOM; `5,81 MB` ditolak `413 PAYLOAD_TOO_LARGE` dalam `439 ms`; Google Frontend / HTTP/2 menanggalkan header hop-by-hop `Connection: close`) |

## Requirement 12 — Route `/foto/...`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 12.1 | lulus | `web/tests/emulator/photo-route.test.ts` › "serves each of the three files with its type and a long public cache" |
| 12.2 | lulus | `web/tests/emulator/photo-route-session.test.ts` › "serves a draft room's photo with private, no-store"; `web/tests/emulator/photo-route-session.test.ts` › "serves an inactive room's photo with private, no-store" |
| 12.3 | lulus | `web/tests/emulator/photo-route.test.ts` › "answers a draft room and an inactive room without sending the file"; `web/tests/emulator/photo-route-session.test.ts` › "answers the same 404 without a cookie, and does not call Firebase Authentication" |
| 12.4 | lulus | `web/tests/emulator/photo-route.test.ts` › "answers a path with the wrong number of parts"; `web/tests/emulator/photo-route.test.ts` › "answers a file name other than the three derivatives"; `web/tests/emulator/photo-route.test.ts` › "gives every 404 the same status, headers, and body" |
| 12.5 | lulus | `web/tests/emulator/photo-route-session.test.ts` › "still serves a public room's photo with a cookie, without calling Firebase Authentication (12.5)" |
| 12.6 | lulus | `web/tests/emulator/photo-route.test.ts` › "answers 404 for the next request after the room becomes a draft or inactive" |
| 12.7 | lulus | `web/tests/emulator/photo-route-unreachable.test.ts` › "answers 503 SERVICE_UNAVAILABLE when Firestore cannot be reached"; `web/tests/emulator/photo-route-unreachable.test.ts` › "answers 502 UPSTREAM_ERROR when Cloud Storage fails" |
| 12.8 | lulus | `web/tests/emulator/photo-route.test.ts` › "photo of a public room (12.1, 12.5, 12.8)"; `web/tests/emulator/photo-route.test.ts` › "answers a draft room and an inactive room without sending the file" |
| 12.9 | lulus | `web/tests/emulator/photo-route-session.test.ts` › "answers the same 404 for a draft room when Firebase Authentication cannot be reached" |

## Requirement 13 — Batas `POST /api/chat`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 13.1 | lulus | `web/tests/chat-validation.test.ts` › "a body that is not valid JSON is 400 BAD_REQUEST (13.1)"; `web/tests/chat-validation.test.ts` › "no body at all" |
| 13.2 | lulus | `web/tests/chat-schema.test.ts` › "accepts exactly 500 characters"; `web/tests/chat-schema.test.ts` › "refuses 501 characters on the field message"; `web/tests/chat-validation.test.ts` › "a body the schema refuses is 422 VALIDATION_ERROR (13.2, 13.3)" |
| 13.3 | lulus | `web/tests/chat-schema.test.ts` › "accepts 6 entries and refuses 7"; `web/tests/chat-schema.test.ts` › "refuses the role %j"; `web/tests/chat-schema.test.ts` › "accepts content of 500 characters and refuses 501"; `web/tests/chat-schema.test.ts` › "refuses a field at the top" |
| 13.4 | lulus | `web/tests/emulator/chat-quota.test.ts` › "makes a new lowercase UUID version 4 when there is no cookie"; `web/tests/emulator/chat-quota.test.ts` › "sets HttpOnly, Secure, SameSite=Lax, Path=/api/chat, and 24 hours"; `web/tests/emulator/chat-route.test.ts` › "is set for a new visitor and kept afterwards" |
| 13.5 | lulus | `web/tests/emulator/chat-route.test.ts` › "counts the message before kost-ml is called"; `web/tests/emulator/chat-quota.test.ts` › "adds one to both counts" |
| 13.6 | lulus | `web/tests/emulator/chat-quota.test.ts` › "allows the 100th message of one visitor and refuses the 101st with RATE_LIMITED"; `web/tests/emulator/chat-route.test.ts` › "answers 429 RATE_LIMITED for a visitor at the limit"; `web/tests/emulator/chat-route.test.ts` › "answers the 100th message of a visitor and refuses the 101st" |
| 13.7 | lulus | `web/tests/emulator/chat-quota.test.ts` › "refuses with CHAT_DAILY_LIMIT_REACHED once all visitors sent 2,000"; `web/tests/emulator/chat-quota.test.ts` › "allows the 2,000th message of the day and refuses the 2,001st"; `web/tests/emulator/chat-route.test.ts` › "answers 429 CHAT_DAILY_LIMIT_REACHED for a full day, with the cookie of a new visitor"; `web/tests/emulator/chat-route.test.ts` › "answers the 2,000th message of the day and refuses the next" |
| 13.8 | lulus | `web/tests/emulator/chat-quota.test.ts` › "says which limit, when to try again, and the WhatsApp button (13.8)" |
| 13.9 | lulus | `web/tests/emulator/chat-quota.test.ts` › "changes nothing when it refuses (13.9)"; `web/tests/emulator/chat-route.test.ts` › "a limit that is reached never reaches kost-ml (13.6 to 13.9)" |
| 13.10 | lulus | `web/tests/emulator/chat-route.test.ts` › "kost-ml in trouble gives the fallback, and the message is counted (13.10, 14.4)"; `web/tests/chat-validation.test.ts` › "a body the schema refuses is 422 VALIDATION_ERROR (13.2, 13.3)"; permintaan yang gagal validasi tidak dihitung |
| 13.11 | lulus | `web/tests/emulator/chat-quota.test.ts` › "lets at most the last 20 of 25 messages of one visitor through, and never counts past the limit"; `web/tests/emulator/chat-quota.test.ts` › "lets at most one of 10 visitors through when one message of the day is left"; `web/tests/emulator/chat-route.test.ts` › "requests at the same time (13.11)" |
| 13.12 | lulus | `web/tests/emulator/chat-quota.test.ts` › "starts again from zero at 17.00 UTC"; `web/tests/day.test.ts` › "gives a new key when the WIB day changes, so a daily count starts from zero (13.12)" |
| 13.13 | lulus | `web/tests/emulator/chat-route.test.ts` › "answers 200 no_data at the short write deadline when Firestore is out of reach" |
| 13.14 | lulus | `web/tests/emulator/chat-route.test.ts` › "sends only public rooms whose data is not simulated, and nothing about the visitor" |
| 13.15 | lulus | `web/tests/emulator/chat-quota.test.ts` › "keeps only count, day, expiresAt, and updatedAt for a visitor, and count and updatedAt for the day"; `web/tests/emulator/chat-quota.test.ts` › "stores no address, user agent, or message text" |
| 13.16 | dikerjakan spec lain (`model-service-chatbot`) | Widget chat, selesai di `model-service-chatbot` task 5: `web/e2e/chatbot-widget.spec.ts` › "room detail widget handles kost-ml down fallback and 429 quota limit without colliding with WhatsApp bar (R4.6, R4.7, R5.4, 13.16)"; `web/tests/chat-widget.test.ts` › "counts trimmed Unicode code points identically to Zod 4.6.7, including single-code-point emoji" |
| 13.17 | lulus | `web/tests/emulator/chat-quota.test.ts` › "reports the daily limit when both are reached (13.17)" |

## Requirement 14 — Pemanasan dan klien `kost-ml`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 14.1 | lulus | Diperbarui spec `chatbot-conversation` R6 (kontrak 0.11): warmup memanggil `POST /chat/suggestions`, bukan `GET /health`. `web/tests/emulator/chat-warmup.test.ts` › "reads rooms, FAQ, and profile without a cache, posts them to /chat/suggestions, and sets the cookie"; `web/tests/ml-client.test.ts` › "posts the same knowledge base as /chat and passes on the suggestions" |
| 14.2 | lulus | Diperbarui spec `chatbot-conversation` R6.5: selalu 200 dengan `suggestions`, bukan 204. `web/tests/emulator/chat-warmup.test.ts` › "trouble still gives 200 with no pills (R6.5)"; `web/tests/emulator/chat-warmup.test.ts` › "too slow: the answer comes at ML_TIMEOUT_SECONDS, not later"; `web/tests/emulator/chat-warmup.test.ts` › "ML_BASE_URL empty: no Firestore read and no connection at all" |
| 14.3 | lulus | Diperbarui spec `chatbot-conversation` R6.2–R6.3 dan R6.7: warmup kini membaca Firestore tanpa cache (keputusan pemilik repo, 3 Desember 2026), tetapi tidak menulis apa pun, tidak memotong kuota, dan tidak memanggil Gemini. `web/tests/emulator/chat-warmup.test.ts` › "a working kost-ml gives the first pills (R6.2)"; setiap test di berkas itu menegaskan Firestore dan Storage emulator tidak berubah; `web/tests/emulator/chat-warmup.test.ts` › "with the chat_warmup cookie: [] without reading Firestore or calling kost-ml (R6.3)"; `docs/testing/project-foundation.md` › bagian "Task 48 — `POST /api/chat/warmup` (22 November 2026)" |
| 14.4 | lulus | `web/tests/ml-client.test.ts` › "the fallback says to ask the manager through WhatsApp"; `web/tests/ml-client.test.ts` › "too slow: the fallback comes at the deadline, not later"; `web/tests/emulator/chat-route.test.ts` › "answers 200 ml_unavailable when kost-ml cannot be reached" |
| 14.5 | lulus | `web/tests/ml-client.test.ts` › "ML_BASE_URL empty: the fallback without any connection (14.5)" |
| 14.6 | lulus | `web/tests/ml-client.test.ts` › "http: no token is asked for and none is sent"; `web/tests/ml-client.test.ts` › "https: a token from the metadata server, with the origin as audience" |
| 14.7 | lulus | `web/tests/ml-client.test.ts` › "maps room facts to snake_case from an allow list" |
| 14.8 | lulus | `web/tests/ml-client.test.ts` › "kost-web waits longer for kost-ml than kost-ml waits for Gemini" |
| 14.9 | lulus | `web/tests/ml-boundary.test.ts` › "finds the import only in chat routes and server price prediction"; `web/e2e/ml-down.spec.ts` › "pages and routes keep working with kost-ml down, and never call it" |
| 14.10 | lulus | `web/e2e/ml-down.spec.ts` › "pages and routes keep working with kost-ml down, and never call it" (sejak `room-dashboard` task 6 termasuk angka dashboard `/pengelola`); `web/e2e/ml-down.spec.ts` › "the catalogue and the room page with its WhatsApp button keep working with kost-ml down (R7.5)" |
| 14.11 | lulus | `ml/tests/test_boundaries.py` › `test_ml_reads_no_header_and_names_no_token`; `ml/tests/test_boundaries.py` › `test_recognises_token_checks` |
| 14.12 | dikerjakan spec lain (`model-service-chatbot`) | Widget chat, selesai di `model-service-chatbot` task 5 (direvisi mengambang di `responsive-public` 1 Des 2026): `web/e2e/chatbot-widget.spec.ts` › "floating chatbot widget warms up once, validates Unicode T48, answers with room link, records chatEvents without text, and shows in indikator (R4, R5, R7)" |
| 14.13 | lulus | `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)" (`kost-web` memanggil `GET /health` dan `POST /chat` pada `kost-ml` privat lewat ID token metadata server, sementara permintaan tanpa token ditolak `403`) |
| 14.14 | lulus sebagian (warmup `204 no-store` dan `GET /health` ber-ID-token terverifikasi di Cloud Run saat instans `kost-ml` hangat; skenario cold start 0 instans belum terukur) | `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)" |
| 14.15 | belum diuji | Spec 11 dan 12: panggilan Gemini nyata normal terbukti di Tahap B, tetapi timeout paksa Vertex AI sungguhan belum dipicu |
| 14.16 | lulus | `web/tests/config.test.ts` › "accepts all required variables with every optional one empty (2.4)"; `ml/tests/test_config.py` › `test_default_gemini_timeout_is_10_seconds` |
| 14.17 | lulus | `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)" (waktu jawab Gemini nyata `gemini-4-hydrogen` `MEDIUM` terukur `5,57–8,12 dtk` di `kost-ml`, `7,54–8,40 dtk` di klien; `GEMINI_TIMEOUT_SECONDS=15` dan `ML_TIMEOUT_SECONDS=20` disetujui pemilik repo) |

## Requirement 15 — Pencatatan klik WhatsApp

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 15.1 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "adds one to counts.{code} of today's document, with updatedAt, and nothing else"; `web/e2e/whatsapp-click.spec.ts` › "sendBeacon sends text/plain;charset=UTF-8 and the route counts it" |
| 15.2 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "answers a counted click exactly as one that is not counted" |
| 15.3 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "clicks that are not counted, all with the same 204 (15.2 to 15.6, 15.15)"; `web/tests/emulator/whatsapp-clicks.test.ts` › "does not count %s" |
| 15.4 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "clicks that are not counted, all with the same 204 (15.2 to 15.6, 15.15)"; `web/e2e/whatsapp-click.spec.ts` › "a beacon for a draft room gets the same 204 and is not counted" |
| 15.5 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "clicks that are not counted, all with the same 204 (15.2 to 15.6, 15.15)" |
| 15.6 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "clicks that are not counted, all with the same 204 (15.2 to 15.6, 15.15)" |
| 15.7 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "still answers 204 when the room cannot be read, at the read deadline"; `web/tests/emulator/whatsapp-clicks.test.ts` › "still answers 204 when the count cannot be written" |
| 15.8 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "counts 25 clicks sent together as exactly 25"; `web/tests/emulator/whatsapp-clicks.test.ts` › "counts 10 clicks in a row from the same visitor as exactly 10" |
| 15.9 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "stores only the code and the count of a click with visitor headers, and logs none of them" |
| 15.10 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "leaves yesterday's document as it was" |
| 15.11 | lulus | `web/tests/cross-service.test.ts` › "finds no messaging host in the application"; `web/tests/cross-service.test.ts` › "has no messaging package among the dependencies, direct or locked"; `ml/tests/test_boundaries.py` › `test_ml_registers_no_whatsapp_route` |
| 15.12 | dikerjakan spec lain (`public-catalog`) | Tombol WhatsApp, selesai di `public-catalog` task 10 (nama test diperbarui 3 Desember 2026 saat R3.10 dicabut, task 16): `web/e2e/room-detail.spec.ts` › "opens a chat with the room message, shows no editable note, and records one click (R3.1 to R3.4, CP5)"; `web/tests/catalog-static.test.ts` › "is a plain link to wa.me with the room message, opened in a new tab, without the revoked editable note" |
| 15.13 | dikerjakan spec lain (`public-catalog`) | Tombol WhatsApp, selesai di `public-catalog` task 10: `web/e2e/room-detail.spec.ts` › "opens a chat with the room message, shows no editable note, and records one click (R3.1 to R3.4, CP5)"; `web/tests/catalog-static.test.ts` › "sends the beacon inside try and never prevents the link (R3.4, R3.5, CP4)"; `Content-Type` dari `sendBeacon` di `web/e2e/whatsapp-click.spec.ts` › "sendBeacon sends text/plain;charset=UTF-8 and the route counts it" |
| 15.14 | dikerjakan spec lain (`public-catalog`) | Tombol WhatsApp, selesai di `public-catalog` task 10 untuk pencatatan gagal: `web/e2e/room-detail.spec.ts` › "still opens the chat when the click cannot be recorded (R3.5, CP4)". JavaScript mati: tautan ada di HTML awal, tetapi isi halaman yang di-stream tidak tampil di browser biasa (batas yang diterima pemilik repo, design `public-catalog` "Risks"): `web/e2e/room-detail.spec.ts` › "keeps the link and the preview metadata in the first HTML without JavaScript (R3.5, R2.11)" |
| 15.15 | lulus | `web/tests/emulator/whatsapp-clicks.test.ts` › "does not count a click whose session cannot be checked (15.15), and keeps the cookie" |

## Requirement 16 — "Paling banyak ditanyakan"

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 16.1 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "sums each room over the window and orders by the larger count" |
| 16.2 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "leaves out rooms that are now a draft or inactive, and codes nobody knows"; `web/tests/emulator/most-asked-rooms.test.ts` › "drops a room as soon as it stops being public, though its clicks stay in the day documents" |
| 16.3 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "keeps three rooms when more than three share the top count"; `web/tests/emulator/most-asked-rooms.test.ts` › "never lists a room with zero clicks, and ignores counts that are not positive whole numbers" |
| 16.4 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "gives tied rooms the same rank, ordered by code, inside the three" |
| 16.5 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "returns the room's name and type with the count"; `web/tests/emulator/most-asked-rooms.test.ts` › "names the source and the count as clicks of the WhatsApp button"; `web/tests/emulator/most-asked-rooms.test.ts` › "is a clear empty result with the same period and labels when there are no clicks" |
| 16.6 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "is a clear empty result with the same period and labels when there are no clicks" |
| 16.7 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "counts a click recorded through the route on the next call"; `web/tests/emulator/most-asked-rooms.test.ts` › "gives numbers anyone can recount from the day documents" |
| 16.8 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "counts the 30th day back and not the 31st, and moves at 17.00.00 UTC"; `web/tests/day.test.ts` › "moves by one day at 17.00.00 UTC, at both ends" |
| 16.9 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "orders simulated rooms by their clicks like any other, and ignores the room status" |
| 16.10 | dikerjakan spec lain (`popular-rooms`) | Bagian "Paling banyak ditanyakan", selesai di `popular-rooms` task 3 dan 4: `web/tests/most-asked-view.test.ts` › "has the title, and the source with the period in time elements (R1.2, R1.3)"; `web/e2e/most-asked.spec.ts` › "counts today and day 29 but not day 30, ranks ties alike, and shows only public rooms (R1.4, R1.5, R5.2, R5.3, R5.7)" |
| 16.11 | dikerjakan spec lain (`popular-rooms`) | Kata di bagian itu, selesai di `popular-rooms` task 3 dan 6: `web/tests/most-asked-view.test.ts` › "finds a banned word in an attribute, so the check itself works"; `web/e2e/most-asked.spec.ts` › "uses none of the banned words, in text or in aria-label and title, with rooms and without clicks (R2.1, R2.2)" |
| 16.12 | dikerjakan spec lain (`popular-rooms`) | Keadaan tanpa klik, selesai di `popular-rooms` task 3 dan 5: `web/tests/most-asked-view.test.ts` › "says there were no clicks, with the title, the source, and the period, and no list"; `web/e2e/most-asked.spec.ts` › "without clicks in the period says so, with the source and the period (R3.1)" |
| 16.13 | lulus | `web/tests/emulator/most-asked-rooms.test.ts` › "cuts a tie at the edge of the three by code, keeping the larger count first"; `web/tests/emulator/most-asked-rooms.test.ts` › "keeps three rooms when more than three share the top count" |

## Requirement 17 — Pembaruan langsung setelah simpan

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 17.1 | lulus | `web/tests/revalidate.test.ts` › "refreshes the catalogue, the room page, and every panel page for one room" |
| 17.2 | lulus | `web/e2e/room-page.spec.ts` › "a new price shows on the page and in the metadata"; `docs/testing/project-foundation.md` › bagian "Langkah h: ubah data tanpa build ulang" |
| 17.3 | lulus | `web/e2e/room-page.spec.ts` › "a room made a draft is not found on the next request"; `web/tests/emulator/rooms-status.test.ts` › "takes the room out of the public reads" |
| 17.4 | lulus | `web/tests/cross-service.test.ts` › "finds neither in the application"; `web/tests/room-page-static.test.ts` › "has no 'use cache' directive anywhere in app/ or lib/"; kerangka statis Next.js di `.next/server/route-cache/` tanpa data kamar diterima pemilik repo (`design.md` Risks, "Cache halaman di disk") |
| 17.5 | lulus | `web/tests/room-page-static.test.ts` › "turns on cacheComponents in next.config.ts"; `web/tests/room-page-static.test.ts` › "reads the room inside a Suspense boundary with a loading view" |
| 17.6 | lulus sebagian (Cloud Run hanya menyalakan 1 instans pada uji 30 permintaan serentak; skenario > 1 instans belum terpicu) | `docs/testing/gcp-deployment.md` › bagian "Task A8 — Uji HP kesegaran data lintas instans (17.6), katalog publik, WhatsApp & sendBeacon, QR 192 px, Google Maps, kebersihan log, dan memori 1 GiB (30 November 2026)" (perubahan harga/status `CONTOH-01` langsung tampil di `/`, `/kamar/CONTOH-01`, `og:description`, dan `/pengelola` tanpa build ulang; 30/30 permintaan serentak menjawab 200 dengan data baru pada 1 `instanceId` unik) |

## Requirement 18 — Metadata halaman kamar dan tautan publik

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 18.1 | lulus | `web/tests/room-metadata.test.ts` › "has the code and room type, followed by the kost name"; `web/tests/room-metadata.test.ts` › "starts with the monthly price, then the room facts"; `web/e2e/room-page.spec.ts` › "is in <head> for the WhatsApp crawler" |
| 18.2 | lulus | `web/tests/room-metadata.test.ts` › "never mentions the occupancy status, whatever the status is" |
| 18.3 | lulus | `web/tests/room-metadata.test.ts` › "is og.jpg of the first photo, as an absolute URL"; `web/tests/room-metadata.test.ts` › "is the fallback image when the room has no photo" |
| 18.4 | lulus | `web/tests/room-metadata.test.ts` › "says when data or status is simulated"; `web/e2e/room-page.spec.ts` › "names simulated data in the description" |
| 18.5 | lulus | `web/e2e/room-page.spec.ts` › "an unknown path gets the same page with status 404"; `docs/testing/project-foundation.md` › bagian "Task 18 — Halaman `/kamar/{code}` minimal dan halaman tidak ditemukan (18 November 2026)" |
| 18.6 | lulus | `web/e2e/room-page.spec.ts` › "is in <head> for the WhatsApp crawler"; perayap WhatsApp sungguhan di `docs/testing/project-foundation.md` › bagian "Langkah f dan g: HP dan WhatsApp (manusia)" |
| 18.7 | lulus | `web/tests/room-page-static.test.ts` › "loads the room only through the request-scoped cached loader" |
| 18.8 | lulus | `web/tests/room-metadata.test.ts` › "starts every URL with PUBLIC_BASE_URL and never points to /pengelola"; `web/e2e/room-detail.spec.ts` › "shares PUBLIC_BASE_URL/kamar/{code} as a link and a QR Code on both servers of one build (R4.1, R4.3, R4.6, CP3)"; `web/e2e/catalog.spec.ts` › "shows a QR Code of PUBLIC_BASE_URL/ on both servers of one build (R4.5, CP3)" |
| 18.9 | lulus | `web/tests/room-metadata.test.ts` › "keeps crawlers out of /pengelola" |
| 18.10 | dikerjakan spec lain (`public-catalog`) | Halaman tidak ditemukan, selesai di `public-catalog` task 9 dan 12: `web/e2e/room-detail.spec.ts` › "gives an unknown code, a draft, and an inactive room the same not-found page (R2.8, R4.7)"; `web/e2e/catalog.spec.ts` › "the public screens at 360 px and 1280 px (public-catalog task 12)" (lebar layar, tautan "Kembali ke katalog" setinggi minimal 44 px, tanpa isi pihak ketiga) |
| 18.11 | lulus | `web/tests/site.test.ts` › "is one constant"; `web/tests/site.test.ts` › "is not read from the environment in the source of lib/server/site.ts"; `web/tests/ml-client.test.ts` › "sends the contract body and passes on the answer" |
| 18.12 | lulus | `web/tests/site.test.ts` › "sets metadataBase to %s"; `web/tests/site.test.ts` › "makes the fallback preview image a full URL under %s"; `web/e2e/room-page.spec.ts` › "preview and canonical URLs follow the value the server was started with" |

## Requirement 19 — Dasar `kost-ml`

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 19.1 | lulus | `ml/tests/test_errors.py` › `test_unknown_fields_give_422`; `ml/tests/test_errors.py` › `test_invalid_fields_give_one_entry_per_field` |
| 19.2 | lulus | `ml/tests/test_errors.py` › `test_a_body_that_is_not_json_gives_400` |
| 19.3 | lulus | `ml/tests/test_errors.py` › `test_an_unexpected_error_gives_500_without_details` |
| 19.4 | lulus | `ml/tests/test_errors.py` › `test_unknown_paths_and_methods_give_404` |
| 19.5 | lulus | `ml/tests/test_openapi.py` › `test_command_runs_without_gemini_model_or_credentials_and_is_repeatable`; `ml/tests/test_openapi.py` › `test_default_output_is_docs_openapi_json` |
| 19.6 | lulus | `ml/tests/test_openapi.py` › `test_file_matches_the_export_of_the_app_schema` |
| 19.7 | lulus | `ml/tests/test_openapi.py` › `test_predict_price_endpoint_is_documented` (diperbarui 2 Des 2026: spec `price-prediction` Tahap 2 dibuka resmi oleh pemilik repo sebagai endpoint internal `POST /predict-price` pada kontrak v0.7); `ml/tests/test_boundaries.py` › `test_data_and_ml_hold_nothing_from_the_excluded_source` |
| 19.8 | lulus | `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)" (`GET /health`, `GET /docs`, `POST /classify`, dan `POST /chat` tanpa ID token semuanya ditolak Cloud Run IAM dengan `403`, tanpa `allUsers`) |

## Requirement 20 — Container dan dasar deploy

Nomor baris di tabel task 23 langkah d2 memakai urutan lama: baris "20.2" di sana adalah `sharp` di image, dan baris "20.3" adalah `0.0.0.0` pada `PORT`, yaitu 20.2 sekarang. Berkas statis (20.3 sekarang) ada di kalimat di bawah tabel itu.

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 20.1 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah d2: bukti 20.1 sampai 20.4 dari Cloud Build"; `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)"; `web/tests/dockerfile.test.ts` › "builds in the builder stage and runs the standalone server in the last stage (20.1)"; `ml/tests/test_dockerfile.py` › `test_base_image_is_python_3_12_with_an_exact_patch_tag` |
| 20.2 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah d2: bukti 20.1 sampai 20.4 dari Cloud Build"; `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)"; `ml/tests/test_image_command.py` › `test_image_command_listens_on_port_and_logs_to_stdout_without_client_addresses`; `ml/tests/test_dockerfile.py` › `test_cmd_reads_port_and_listens_on_all_interfaces_without_reload` |
| 20.3 | lulus sebagian (folder `public` belum ada; Dockerfile menyalinnya begitu folder itu dibuat) | `docs/testing/project-foundation.md` › bagian "Langkah d2: bukti 20.1 sampai 20.4 dari Cloud Build"; `web/tests/dockerfile.test.ts` › "copies public once the folder exists [turunan]" |
| 20.4 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah d2: bukti 20.1 sampai 20.4 dari Cloud Build"; `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)"; `web/tests/dockerfile.test.ts` › "sets no emulator variable, key, or credential (20.4)"; `ml/tests/test_dockerfile.py` › `test_dockerignore_leaves_out_local_and_secret_files` |
| 20.5 | lulus | `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)"; `ml/tests/test_dockerfile.py` › `test_copies_only_app_artifacts_and_requirements`; `ml/tests/test_dockerfile.py` › `test_app_downloads_nothing_at_start` |
| 20.6 | lulus sebagian (bagian container diuji lewat Cloud Build saat deploy di spec 12) | `web/e2e/standalone-restart.spec.ts` › "the standalone build keeps sessions and data across a real restart (20.6, 20.7)" |
| 20.7 | lulus | `web/e2e/standalone-restart.spec.ts` › "the standalone build keeps sessions and data across a real restart (20.6, 20.7)"; `docs/testing/project-foundation.md` › bagian "Langkah d2: bukti 20.1 sampai 20.4 dari Cloud Build"; `docs/testing/gcp-deployment.md` › bagian "Task A7 — Uji HP `UJI-01` (draf), unggah foto, pembuangan GPS buatan, multipart Node `24.16.0`, dan batas 5 MB / 1 GiB (30 November 2026)" |
| 20.8 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah d3: pengisian kamar contoh"; `docs/testing/gcp-deployment.md` › bagian "Bagian B — Tahap B (kost-ml & Chatbot — 1 Desember 2026)" (kedua layanan memakai SA masing-masing dengan peran minimum dan 0 berkas kunci) |

## Requirement 21 — Lingkungan lokal dan perintah uji

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 21.1 | lulus | `web/tests/firebase-config.test.ts` › "defaults to a demo- project in .firebaserc"; `web/tests/firebase-config.test.ts` › "configures the Auth, Firestore, and Storage emulators"; `docs/testing/project-foundation.md` › bagian "Task 58 — `README.md` dan nilai lokal di `.env.example` (22 November 2026)" |
| 21.2 | lulus | `web/tests/firebase-config.test.ts` › "keeps the emulator ports clear of the kost-web dev port"; `ml/tests/test_startup.py` › `test_default_uvicorn_port_is_not_8080`; `docs/testing/project-foundation.md` › bagian "Task 58 — `README.md` dan nilai lokal di `.env.example` (22 November 2026)" |
| 21.3 | lulus | `web/tests/firebase-config.test.ts` › "runs only unit tests in npm test"; `web/tests/firebase-config.test.ts` › "starts the three emulators for the demo project in test:emulator"; `web/tests/firebase-config.test.ts` › "runs unit tests, then emulator tests, and stops at the first failure in test:all" |
| 21.4 | lulus | `web/tests/no-google-credentials.test.ts` › "runs the unit tests without Google credentials (21.4)"; `web/e2e/no-google-credentials.spec.ts` › "runs the end-to-end tests without Google credentials (21.4)"; `web/e2e/no-google-credentials.spec.ts` › "starts the servers without Google credentials (21.4)"; `ml/tests/test_requirements.py` › `test_no_forbidden_packages`; `web/tests/emulator/firebase-admin.test.ts` › "runs without Google credentials (21.4)"; `web/tests/emulator/firebase-admin.test.ts` › "creates an account, sets a claim, and reads it back"; `ml/tests/test_health.py` › `test_does_not_call_gemini` |
| 21.5 | lulus | `web/e2e/room-page.spec.ts` › "shows the room, its price, and its photo without sideways scrolling"; `web/e2e/room-page.spec.ts` › "an unknown path gets the same page with status 404" |
| 21.6 | lulus | `docs/testing/project-foundation.md` › bagian "Task 58 — `README.md` dan nilai lokal di `.env.example` (22 November 2026)" |
| 21.7 | lulus | Berkas ini; `web/tests/evidence-map.test.ts` › "maps every criterion exactly once" |
| 21.8 | dikerjakan spec lain (`admin-auth`, `room-management`, `public-catalog`) | Alur utama dari masuk sampai katalog, selesai di `public-catalog` task 13: `web/e2e/main-flow.spec.ts` › "main flow at 360 px: sign in, add and publish a room, see it in the catalogue, change it, sign out (project-foundation 21.8)" (360 px, build standalone dan emulator: masuk lewat form, tambah kamar, unggah foto, verifikasi, tersedia, kartu dan detail, terisi, draf, keluar) |
| 21.9 | lulus | `web/tests/deadline-scale.test.ts` › "ignores the scale when NODE_ENV is %s"; `web/tests/deadline-scale.test.ts` › "ignores the scale without an emulator host variable"; `web/tests/emulator/rooms-unreachable.test.ts` › "times out a plain read at the read deadline, while the emulator still answers"; `web/tests/firestore-call.test.ts` › "are 10 seconds for reads and 15 seconds for writes" |

## Requirement 22 — Uji nyata setelah kerangka

Semua dibuktikan task 23 pada 19 November 2026, di proyek sungguhan dengan persetujuan pemilik repo.

| Kriteria | Status | Bukti |
| --- | --- | --- |
| 22.1 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah a, b, c" |
| 22.2 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah d: deploy"; `docs/testing/project-foundation.md` › bagian "Langkah f dan g: HP dan WhatsApp (manusia)" |
| 22.3 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah f dan g: HP dan WhatsApp (manusia)"; percobaan 10.11 menampilkan judul, harga, dan foto; percobaan 10.08 tanpa pratinjau dicatat apa adanya |
| 22.4 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah h: ubah data tanpa build ulang" |
| 22.5 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah e: layanan"; `docs/testing/project-foundation.md` › bagian "Langkah h: ubah data tanpa build ulang"; build Cloud Build dan log layanan tanpa error |
| 22.6 | lulus sebagian (tidak adanya variabel emulator terbukti dari `gcloud run services describe`; `K_SERVICE` terisi tidak diperiksa langsung, dan diperiksa lagi di spec 12) | `docs/testing/project-foundation.md` › bagian "Langkah e: layanan" |
| 22.7 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah f dan g: HP dan WhatsApp (manusia)"; tangkapan layar di `docs/testing/task-23/` |
| 22.8 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah a, b, c" |
| 22.9 | lulus | `web/tests/sample-room.test.ts` › "is room CONTOH-01 at Rp750.000 with simulated data and status (22.9)"; `docs/testing/project-foundation.md` › bagian "Langkah d3: pengisian kamar contoh" |
| 22.10 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah f dan g: HP dan WhatsApp (manusia)"; gerbang langkah g dan h terpenuhi, jadi syarat berhenti tidak terjadi |
| 22.11 | lulus | `docs/testing/project-foundation.md` › bagian "Langkah a, b, c" |

## Ringkasan

| Status | Jumlah kriteria |
| --- | --- |
| lulus | 250 |
| lulus sebagian | 8 |
| belum diuji | 2 |
| dikerjakan spec lain | 19 |
| Jumlah | 279 |

## Dibawa ke spec lain

Dikumpulkan dari `design.md` (Design Decisions dan Risks), `requirements.md`, `tasks.md`, catatan uji, dan `docs/STATUS.md`, 22 November 2026.

### `gcp-deployment` (spec 12)

- Semua kriteria **[nyata]** yang belum dibuktikan: 4.7, 5.8, 8.14, 8.15, 11.21, 14.13, 14.14, 17.6, 19.8, 20.8; bersama spec 11: 14.15 dan 14.17 (`tasks.md`, "Kriteria yang tidak dikerjakan spec ini").
- Bagian container dari 20.1, 20.2, 20.4, dan 20.5 untuk `kost-ml`, serta 20.6 dan 20.7 (`requirements.md` Requirement 20).
- `K_SERVICE` terisi di Cloud Run diperiksa langsung (3.7, 22.6).
- Isi image sungguhan kedua layanan tanpa kunci, token, atau rujukan Secret Manager (2.8, 2.9; task 57).
- Batasi jumlah instans maksimum `kost-ml`, karena route pemanasan bisa dipanggil siapa saja (T7; `design.md` Risks).
- Ukur cold start `kost-ml` dan durasi Gemini sebelum 15 dan 10 detik dianggap final (T14; `design.md` Risks).
- Buktikan uvicorn menjadi PID 1 dan berhenti rapi saat menerima SIGTERM (`design.md` Risks, "uvicorn sebagai PID 1").
- Periksa ukuran `.next/server/route-cache/` di Cloud Run, karena disk di sana memakai memori instans 1 GiB (`design.md` Risks, "Cache halaman di disk").
- Pantau grafik memori `kost-web` setelah demo (`design.md` Risks).
- Periksa ulang penguraian multipart di Node.js 24.16.0 milik image (`design.md` Risks, "Penguraian multipart bergantung pada versi Node.js").
- Perilaku lapisan depan Cloud Run terhadap body besar, dan 413 dengan `Connection: close` di browser HP (11.21; catatan uji, "Lingkungan kerja").
- Kebijakan kedaluwarsa otomatis untuk `chatVisitorQuotas` (`requirements.md`, "Belum bisa diuji di emulator").
- Izin untuk `create-admin` di proyek sungguhan: hak membuat pengguna dan memasang claim, dan Identity Toolkit API aktif (catatan uji, task 33). Terjawab untuk ADC pemilik proyek di deploy pratinjau, langkah 6.
- Sebelum perintah apa pun ke proyek sungguhan, pastikan `GOOGLE_APPLICATION_CREDENTIALS` kosong, dan berhenti bila terisi (`design.md` Risks, "Berkas kunci lewat `GOOGLE_APPLICATION_CREDENTIALS`"; `docs/setup-gcp.md`, "Pemeriksaan awal").
- Sebelum perintah apa pun ke proyek sungguhan, pastikan `gcloud config list` menunjukkan proyek `kost-umik-susi` dan akun pemilik proyek, dan berhenti bila salah satunya berbeda (`docs/setup-gcp.md`, "Pemeriksaan awal"; pemilik repo, 22 November 2026).
- `create-admin` dan `seed-sample-room` menolak proyek sungguhan bila `GOOGLE_APPLICATION_CREDENTIALS` terisi; dikerjakan task 62 (10.12). Pemeriksaan kosong sebelum perintah ke proyek sungguhan di atas tetap berlaku.
- Pastikan `WHATSAPP_NUMBER` terisi di layanan `kost-web` dan berawalan 62 (format wa.me): angka saja, tanpa `+` dan tanpa angka 0 di depan. Awalan 62 ditetapkan pemilik repo, 22 November 2026 (`public-catalog` design C6). Bila kosong, tombol WhatsApp di halaman kamar dan tautan "Tanya pengelola" di katalog disembunyikan (`public-catalog` 3.6 dan 3.9, jawaban pemilik repo 22 November 2026).
- Ubah template email atur ulang kata sandi di konsol Firebase ke bahasa Indonesia sebelum lupa kata sandi dibuktikan di proyek sungguhan (`admin-auth` 3.8, jawaban pemilik repo 22 November 2026).
- Jalankan `npm run migrate-facilities` ke proyek sungguhan sesudah image `kost-web` dengan fasilitas baku di-deploy dan sebelum panel kamar dipakai, dengan persetujuan pemilik repo untuk perintah itu. Satu-satunya dokumen yang terdampak saat ini adalah `rooms/CONTOH-01` (`room-management` 11.7; design spec itu, "Rencana migrasi").
- **[nyata]** Unggah satu foto asli dari kamera HP (bukan berkas buatan test) lewat panel di Cloud Run, lalu periksa ketiga objeknya di bucket: diperkecil, tegak, dan tanpa GPS (`room-management` task 13; permintaan pemilik repo, 23 November 2026). Di emulator hal ini sudah diuji dengan foto JPEG buatan yang memuat EXIF orientasi dan GPS buatan. Foto asli yang memuat lokasi tidak pernah di-commit atau disimpan di repo.
- Sisa deploy pratinjau yang dihentikan pemilik repo pada 23 November 2026 (`docs/deploy-pratinjau.md`; status akhir di `docs/testing/deploy-pratinjau.md`):
  - langkah 7, `migrate-facilities`;
  - 8a.2, keluar;
  - 8a.3, lupa kata sandi (`admin-auth` 3.8);
  - 8b sampai 8f.

  Bila dijalankan nanti, langkahnya mengikuti `docs/deploy-pratinjau.md`.
- Sisa **[belum terverifikasi]** di `design.md` "Risks and Open Verification" dan `docs/setup-gcp.md`.

### `model-service-chatbot` (spec 11)

- 14.15 dan 14.17, bersama spec 12.
- Penghitung karakter widget chat menghitung per karakter Unicode seperti server (T48).
- 13.16 dan 14.12 (**[layar]**).
- Ketersediaan contoh nama model `GEMINI_MODEL` di region yang dipakai (T63, **[belum terverifikasi]**).

### `admin-auth` (spec 2)

- Separuh 2.8, halaman teks 8.18, 8.12, 8.13, dan 10.11: selesai di task 1 sampai 9 spec itu (23 November 2026); rujukannya di tabel di atas.
- 21.8 (**[layar]**): selesai di `public-catalog` task 13 (24 November 2026); rujukannya di tabel di atas.

### `room-management` (spec 3)

- 6.24, 11.18, 11.19, dan 11.20: selesai di task 10 dan 13 spec itu (23 November 2026); rujukannya di tabel di atas.
- 21.8 (**[layar]**): selesai di `public-catalog` task 13 (24 November 2026); rujukannya di tabel di atas.

### `public-catalog` (spec 4)

- 7.9 (katalog dan detail), 14.10 (katalog dan tombol WhatsApp), 15.12 sampai 15.14, 18.8 (tautan berbagi dan QR Code), 18.10, dan 21.8: selesai di task 10 sampai 13 spec itu (24 November 2026); rujukannya di tabel di atas.
