# Draf laporan masalah untuk pemelihara `@google-cloud/storage`

**Status: draf, belum dikirim.** Pemilik repo yang memutuskan apakah, kapan, dan di mana draf ini dikirim, misalnya ke issue tracker `googleapis/nodejs-storage`. Claude tidak mengirim apa pun.

Draf ini ditulis 19 November 2026 dari hasil task 60 (`.kiro/specs/project-foundation/tasks.md`; rincian di `docs/testing/project-foundation.md`, bagian task 60). Isinya sengaja tidak memuat nama proyek, URL layanan, atau data pribadi.

Langkah reproduksi di bawah sudah dijalankan pada 19 November 2026 terhadap Firebase Storage emulator di laptop pengembang:

- objek 512 KB dan 3 pembacaan menghasilkan 6 peringatan;
- objek 64 byte dan 3 pembacaan menghasilkan 0 peringatan.

Skrip yang dijalankan sama dengan skrip di bawah, kecuali komentar pembukanya. Pemeriksaan heap memakai skrip lain lewat route aplikasi (bukan skrip minimal ini), dan hal itu disebutkan di laporan.

Bagian berikut berbahasa Inggris karena ditujukan untuk pemelihara pustaka.

---

## Title

`createReadStream()` triggers `MaxListenersExceededWarning` (11 error / 11 close listeners on `PassThrough`) for every download larger than a few tens of KB

## Environment

- Node.js 24.16.0 (Windows 11; the same warning was seen in a Linux container on Cloud Run)
- `@google-cloud/storage` 8.4.0, installed through `firebase-admin` 14.5.1
- `teeny-request` 11.1.1, `node-fetch` 3.3.2, `retry-request` 9.1.0
- Firebase Storage emulator (firebase-tools 15.36.0) for the reproduction; the real GCS endpoint in production

## Steps to reproduce

1. Install `@google-cloud/storage@8.4.0` in an empty folder.
2. Save the script below as `repro.mjs` in that folder.
3. Run it against the Firebase Storage emulator:

   ```
   firebase emulators:exec --only storage --project demo-repro "node repro.mjs"
   ```

   `SIZE` (bytes) and `READS` can be set in the environment. The defaults are 524288 and 3.

```js
import { createRequire } from "node:module";

const require = createRequire(`${process.cwd()}/package.json`);
const { Storage } = require("@google-cloud/storage");

process.env.STORAGE_EMULATOR_HOST ??= `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? "127.0.0.1:9199"}`;

const SIZE = Number(process.env.SIZE ?? 512 * 1024);
const READS = Number(process.env.READS ?? 3);

let warnings = 0;
process.on("warning", (warning) => {
  if (warning.name === "MaxListenersExceededWarning") warnings += 1;
});

const storage = new Storage({ projectId: "demo-repro" });
const file = storage.bucket("demo-repro.appspot.com").file("object.bin");
const bytes = Buffer.alloc(SIZE, 7);
await file.save(bytes, { resumable: false, contentType: "application/octet-stream" });

for (let i = 0; i < READS; i += 1) {
  const chunks = [];
  for await (const chunk of file.createReadStream()) chunks.push(chunk);
  if (!Buffer.concat(chunks).equals(bytes)) throw new Error("bytes differ");
}
await new Promise((resolve) => setImmediate(resolve));

console.log(
  `node ${process.version}, object ${SIZE} bytes, ${READS} reads, ` +
    `MaxListenersExceededWarning count ${warnings}`,
);
```

## Expected

No `MaxListenersExceededWarning` when one file is downloaded once with `createReadStream()`.

## Actual

Each read prints two warnings, and the downloaded bytes are correct:

```
(node:14448) MaxListenersExceededWarning: Possible EventEmitter memory leak detected. 11 error listeners added to [PassThrough]. MaxListeners is 10. Use emitter.setMaxListeners() to increase limit
(node:14448) MaxListenersExceededWarning: Possible EventEmitter memory leak detected. 11 close listeners added to [PassThrough]. MaxListeners is 10. Use emitter.setMaxListeners() to increase limit
...
node v24.16.0, object 524288 bytes, 3 reads, MaxListenersExceededWarning count 6
```

With `SIZE=64`, the output is `MaxListenersExceededWarning count 0`. The listeners appear to be removed when the stream ends. With a tiny object, the stream ends before all layers have attached theirs.

## Where the listeners come from

A temporary `--require` hook wrapped `EventEmitter.prototype.on`, `addListener` and `prependListener`, and recorded the caller of every `error` listener. It showed that the emitter is the response body that `node-fetch` creates (`new PassThrough()` in `node-fetch/src/index.js:253`). The same stream is read as a source by both `teeny-request` and `@google-cloud/storage`. The 11 listeners are:

| # | Added by | Count |
| --- | --- | --- |
| 1–4 | `node-fetch`'s own `pipeline` into the body (end-of-stream / destroyer, onError, `pipe` prepend, eos) | 4 |
| 5 | `node-fetch` `Body` constructor (`src/body.js:83`) | 1 |
| 6 | `teeny-request` `responseStream.on('error')` (`build/src/index.js:470`) | 1 |
| 7–9 | `@google-cloud/storage` `pipeline(rawResponseStream, ...transformStreams, throughStream)` (`build/cjs/src/file.js:1134`) | 3 |
| 10–11 | `teeny-request` `pipeline(responseStream, requestStream)` in `once('response')` (`build/src/index.js:461`) | 2 |

The same pattern applies to `close`. Setting `validation: false` did not change the count. `file.download()` is built on `createReadStream()`, so it takes the same path.

## Does it leak?

In our measurements, no listeners piled up from one request to the next. The download path was exercised through our application route (not through the script above) against the emulator, with `gc()` forced before every checkpoint:

| Requests after warm-up | heapUsed MB, 512 KB object | heapUsed MB, 64-byte object |
| --- | --- | --- |
| 0 | 44.00 | 43.59 |
| 500 | 41.22 | 45.09 |
| 1000 | 41.30 | 45.16 |
| 1500 | 41.34 | 43.35 |
| 2000 | 41.36 | 41.25 |
| 2500 | 41.39 | 41.27 |
| 3000 | 41.42 | 41.33 |

- `external`, `arrayBuffers`, listeners on `process`, and agent sockets stayed constant.
- The 512 KB series drifts up by about 0.08 KB per request between 500 and 3000, and we cannot tell whether that drift is related.

So the warning looks like noise rather than a leak. However, it is printed twice per download in production logs, and it hides real listener leaks.

## Possible direction

`@google-cloud/storage` and `teeny-request` each build a `pipeline()` from the same response stream. One of them could consume the stream without attaching another full set of `error` and `close` handlers. Alternatively, the library could call `setMaxListeners` on the internal stream it owns.
