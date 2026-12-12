import type { ReactNode } from "react";

// panel-figma-v4 R16.6 (K20, T13-10; [turunan PF33]): a room code of the
// manager panel always stays on one line, "-" included, because a code broken
// in two reads as two things. Codes have at most 20 characters
// (ROOM_CODE_MAX_LENGTH); a place too narrow for a long one gives `longClass`,
// a smaller type (12 px at least) used from 15 characters. The text of the
// page does not change, so a search and a copy give the same as before.

export const LONG_ROOM_CODE = 15;

export function RoomCode({ code, longClass = "" }: { code: string; longClass?: string }) {
  return <span className={`whitespace-nowrap ${code.length >= LONG_ROOM_CODE ? longClass : ""}`.trim()}>{code}</span>;
}

// A sentence with a room code in it. `code` may be missing or not in the text
// (a notice without a room); the text is then shown as it is.
export function TextWithRoomCode({ text, code, longClass }: { text: string; code?: string; longClass?: string }): ReactNode {
  const at = code ? text.indexOf(code) : -1;
  if (!code || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <RoomCode code={code} longClass={longClass} />
      {text.slice(at + code.length)}
    </>
  );
}
