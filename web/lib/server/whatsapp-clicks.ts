import "server-only";

import { wibDate } from "./day";
import { getDb, increment, serverTimestamp } from "./firebase";
import { firestoreWrite } from "./firestore-call";

// WhatsApp click counts (requirement 15, design.md "Klik WhatsApp dan
// 'Paling banyak ditanyakan'"). One document per WIB day,
// whatsappClickDays/{YYYY-MM-DD}, with only `counts` (room code to number)
// and `updatedAt`. Nothing about the visitor is stored (15.9).

export const WHATSAPP_CLICK_DAYS_COLLECTION = "whatsappClickDays";

// [turunan] T46: the body is one small JSON object; anything larger is not a
// valid click.
export const MAX_CLICK_BODY_BYTES = 1024;

// Adds one click for a public room to the document of today (WIB). The
// increment is atomic on the server, so clicks that arrive together are all
// counted (15.8), and only the document of today is ever written (15.10).
// The caller has already checked that the code is a public room. `now` is
// for tests; the route always counts the click on the day it arrives.
export async function recordWhatsappClick(code: string, now: Date = new Date()): Promise<void> {
  const ref = getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc(wibDate(now));
  await firestoreWrite(() =>
    ref.set({ counts: { [code]: increment(1) }, updatedAt: serverTimestamp() }, { merge: true }),
  );
}
