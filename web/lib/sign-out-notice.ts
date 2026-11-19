// The notice the sign-in page shows after a sign-out that ended the session
// on this device only (8.17, 8.18, design T26). The page belongs to spec
// admin-auth; it reads its `keluar` search parameter with signOutNoticeFor()
// and shows only what that returns.
//
// Only one value is recognised, and the text is the application's own. The
// value of the parameter is never shown: anything else, including a value in
// other letters, with spaces, or the parameter given twice, gives no notice.

export const SIGN_OUT_NOTICE_PARAM = "keluar";
export const SIGNED_OUT_THIS_DEVICE = "perangkat-ini";

export const SIGNED_OUT_THIS_DEVICE_NOTICE =
  "Anda sudah keluar di perangkat ini. Sesi di perangkat lain belum bisa diakhiri; masuk lalu keluar lagi nanti untuk mengakhirinya.";

export function signOutNoticeFor(value: string | string[] | undefined): string | null {
  return value === SIGNED_OUT_THIS_DEVICE ? SIGNED_OUT_THIS_DEVICE_NOTICE : null;
}
