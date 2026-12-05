import { connect, type Socket } from "node:net";
import { expect, test } from "@playwright/test";
import { accountWithSession } from "./auth-helpers";
import { SERVERS } from "./env";
import { clearFirestore, seedRoom } from "./helpers";

// Task 38 (11.3, T40): bodies of more than 5 MB sent to the upload route of
// the built standalone server, over a raw TCP socket so that nothing on the
// client side fixes up the headers. Four cases:
//
// 1. an honest Content-Length of 6 MB;
// 2. chunked transfer without Content-Length, up to 64 MB made on the fly;
// 3. a Content-Length of 1000 that lies, with nothing after the 1000 bytes;
// 4. the same lie, followed by 6 MB.
//
// The 413 of cases 1 and 2 carries Connection: close (T42), and the server
// stops reading the rest of the body after it answers.
//
// Next.js 16.4.6 has no body limit for route handlers, and proxy.ts, whose
// buffering stops at 10 MB, never runs on /api (its matcher is
// /pengelola/:path*). The limit seen here is therefore the route's own.
// A "Request body exceeded" warning from proxy buffering would show in the
// server output of the run; the test run log is checked for it.

const PORT = SERVERS[0].port;
const HOST = `127.0.0.1:${PORT}`;
const MB = 1024 * 1024;
const BOUNDARY = "batas-uji-e2e";
const CHUNK = 64 * 1024;

type RawAnswer = {
  status: number | null;
  text: string;
  bodyBytesWritten: number;
  writeError: string | null;
  // With keepSending: body bytes the server still took in after its answer.
  bytesAfterAnswer: number;
  // catalog-reach R10.3: how the socket ended, so a run without an answer
  // shows why: the error code (such as ECONNRESET) and whether any byte of the
  // answer was read before it.
  socketError: string | null;
  bytesRead: number;
};

function describeAnswer(answer: RawAnswer): string {
  return `status ${answer.status}, ${answer.bytesRead} answer bytes read, socket error ${answer.socketError ?? "none"}`;
}

// How long a write may wait for the server to read before the server counts
// as no longer reading.
const STALL_MS = 2_000;

function head(lines: string[]): string {
  return `${lines.join("\r\n")}\r\n\r\n`;
}

function requestHead(cookie: string, extra: string[]): string {
  return head([
    "POST /api/admin/rooms/E2E-UNGGAH/photos HTTP/1.1",
    `Host: ${HOST}`,
    `Origin: http://${HOST}`,
    `Cookie: __session=${cookie}`,
    `Content-Type: multipart/form-data; boundary=${BOUNDARY}`,
    ...extra,
  ]);
}

function multipartStart(): Buffer {
  return Buffer.from(
    `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="foto.jpg"\r\n` +
      "Content-Type: image/jpeg\r\n\r\n",
  );
}

function write(socket: Socket, data: Buffer | string): Promise<void> {
  return new Promise((resolve, reject) => {
    const ok = socket.write(data, (error) => (error ? reject(error) : undefined));
    if (ok) resolve();
    else socket.once("drain", resolve);
  });
}

// Sends the head, then body pieces from `pieces` until they run out or the
// server answers. With keepSending, it goes on sending the rest after the
// answer and counts what the server still reads, until a write stalls for
// STALL_MS or fails. Returns what came back within a second of the first
// byte.
async function send(
  headText: string,
  pieces: () => Iterable<Buffer>,
  options: { keepSending?: boolean } = {},
): Promise<RawAnswer> {
  const socket = connect({ host: "127.0.0.1", port: PORT });
  socket.setNoDelay(true);
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("error", reject);
  });
  const answer: RawAnswer = {
    status: null,
    text: "",
    bodyBytesWritten: 0,
    writeError: null,
    bytesAfterAnswer: 0,
    socketError: null,
    bytesRead: 0,
  };
  let answered = false;
  let markAnswered: () => void = () => undefined;
  // Resolves at the first byte of the answer, so a write waiting for a server
  // that stopped reading does not wait forever.
  const firstByte = new Promise<void>((resolve) => (markAnswered = resolve));
  const settled = new Promise<void>((resolve) => {
    let timer: NodeJS.Timeout | null = null;
    socket.on("data", (chunk: Buffer) => {
      answer.text += chunk.toString("latin1");
      answer.bytesRead += chunk.length;
      answered = true;
      markAnswered();
      timer ??= setTimeout(resolve, 1_000);
    });
    socket.on("close", () => {
      markAnswered();
      resolve();
    });
    socket.on("error", (error: NodeJS.ErrnoException) => {
      answer.socketError ??= error.code ?? String(error);
      markAnswered();
      resolve();
    });
  });

  const iterator = pieces()[Symbol.iterator]();
  try {
    await write(socket, headText);
    for (let next = iterator.next(); !next.done; next = iterator.next()) {
      if (answered || socket.destroyed) break;
      await Promise.race([write(socket, next.value), firstByte]);
      if (answered) break;
      answer.bodyBytesWritten += next.value.length;
    }
    if (options.keepSending) {
      await firstByte;
      for (let next = iterator.next(); !next.done && !socket.destroyed; next = iterator.next()) {
        const stalled = new Promise<"stalled">((resolve) => setTimeout(() => resolve("stalled"), STALL_MS));
        if ((await Promise.race([write(socket, next.value), stalled])) === "stalled") break;
        answer.bytesAfterAnswer += next.value.length;
      }
    }
  } catch (error) {
    answer.writeError = (error as NodeJS.ErrnoException).code ?? String(error);
  }
  await Promise.race([settled, new Promise((resolve) => setTimeout(resolve, 20_000))]);
  socket.destroy();
  const match = /^HTTP\/1\.1 (\d{3})/.exec(answer.text);
  answer.status = match ? Number(match[1]) : null;
  return answer;
}

function* zeros(total: number, wrap: (piece: Buffer) => Buffer = (piece) => piece): Iterable<Buffer> {
  for (let sent = 0; sent < total; sent += CHUNK) {
    yield wrap(Buffer.alloc(Math.min(CHUNK, total - sent)));
  }
}

let cookie = "";

test.beforeAll(async () => {
  await clearFirestore();
  await seedRoom("E2E-UNGGAH", { verificationStatus: "draft" });
  cookie = (await accountWithSession({ admin: true })).sessionCookie;
});

test.describe("upload route body limit in the built server (11.3, T40)", () => {
  test("answers 413 to an honest Content-Length of 6 MB", async () => {
    const body = Buffer.concat([multipartStart(), Buffer.alloc(6 * MB)]);
    const answer = await send(
      requestHead(cookie, [`Content-Length: ${body.length}`]),
      function* () {
        for (let offset = 0; offset < body.length; offset += CHUNK) yield body.subarray(offset, offset + CHUNK);
      },
      { keepSending: true },
    );
    console.info(
      `honest Content-Length: ${describeAnswer(answer)}, ${answer.bodyBytesWritten} body bytes written, ` +
        `${answer.bytesAfterAnswer} more taken in after the answer`,
    );
    expect(answer.status).toBe(413);
    expect(answer.text).toContain("PAYLOAD_TOO_LARGE");
    // T42: without Connection: close, Node.js went on reading the rest of the
    // body after the answer, 5.9 of 6 MB (task 38). With it, it stops.
    expect(answer.text).toMatch(/\r\nconnection: close\r\n/i);
    expect(answer.bytesAfterAnswer).toBeLessThan(MB);
  });

  test("answers 413 to a chunked body and stops long before 64 MB", async () => {
    const total = 64 * MB;
    const answer = await send(
      requestHead(cookie, ["Transfer-Encoding: chunked"]),
      function* () {
        yield chunked(multipartStart());
        yield* zeros(total, chunked);
      },
      { keepSending: true },
    );
    console.info(
      `chunked: ${describeAnswer(answer)}, ${answer.bodyBytesWritten} of ${total} body bytes written, ` +
        `${answer.bytesAfterAnswer} more taken in after the answer, write error ${answer.writeError ?? "none"}`,
    );
    expect(answer.status).toBe(413);
    expect(answer.text).toContain("PAYLOAD_TOO_LARGE");
    expect(answer.bodyBytesWritten).toBeLessThan(total / 2);
    expect(answer.text).toMatch(/\r\nconnection: close\r\n/i);
    expect(answer.bytesAfterAnswer).toBeLessThan(MB);
  });

  test("gives the route only the 1000 bytes a lying Content-Length announces", async () => {
    const first = Buffer.concat([multipartStart(), Buffer.alloc(1000 - multipartStart().length)]);
    const answer = await send(requestHead(cookie, ["Content-Length: 1000"]), function* () {
      yield first;
    });
    console.info(`lying Content-Length, nothing after it: ${describeAnswer(answer)}`);
    // The route sees a multipart body cut off after 1000 bytes and refuses it
    // as broken, after reading all of it.
    expect(answer.status).toBe(400);
    expect(answer.text).toContain("BAD_REQUEST");
    expect(answer.text).not.toMatch(/\r\nconnection: close\r\n/i);
  });

  test("never treats the bytes after a lying Content-Length as part of the upload", async () => {
    const answer = await send(requestHead(cookie, ["Content-Length: 1000"]), function* () {
      yield multipartStart();
      yield* zeros(6 * MB);
    });
    console.info(
      `lying Content-Length, then 6 MB: ${describeAnswer(answer)}, ${answer.bodyBytesWritten} body bytes written`,
    );
    // Node.js reads the bytes after the 1000 as a next request, which is not
    // HTTP, and answers it with its own bare 400 and Connection: close. Which
    // of the two 400s comes first is a race (task 38). Neither is a success
    // or a server error.
    expect(answer.status).toBe(400);
    expect(answer.text).not.toMatch(/HTTP\/1\.1 (201|5\d\d)/);
  });
});

function chunked(piece: Buffer): Buffer {
  return Buffer.concat([Buffer.from(`${piece.length.toString(16)}\r\n`), piece, Buffer.from("\r\n")]);
}
