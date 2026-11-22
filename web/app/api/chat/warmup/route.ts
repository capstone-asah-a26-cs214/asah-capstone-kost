import { warmKostMl } from "@/lib/server/ml-client";

// POST /api/chat/warmup (requirement 14.1 to 14.3, docs/api-contract.md
// section 2.3). The chat widget sends it when it opens, so an instance of
// kost-ml is running when the first message comes.
//
// [turunan] T52:
// - GET /health of kost-ml through ml-client, within WARMUP_TIMEOUT_MS; the
//   answer is ignored. With http in ML_BASE_URL no ID token is asked for or
//   sent (14.6); with ML_BASE_URL empty nothing is called (14.2).
// - The call is awaited before the answer goes out, so the instance of
//   kost-web still has the request while it waits.
// - Always 204 without a body, never cached, whatever happened (14.2),
//   including a configuration that cannot be read.
// - No Firestore, no Gemini, no chat quota (14.3): only ml-client is used.
// - The body of the request is not read.

export async function POST(): Promise<Response> {
  try {
    await warmKostMl();
  } catch {
    console.error("Chat warm-up failed (unexpected).");
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
