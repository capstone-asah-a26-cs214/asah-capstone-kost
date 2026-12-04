// Room size as shown to visitors (public-catalog R2.12-R2.14, C25). Pure:
// no server or browser code, so the catalog, the room page, and tests share it.

export type RoomSize = {
  lengthM: number;
  widthM: number;
  areaM2: number;
};

function isDimension(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

// The size, or null unless both length and width are recorded (R2.13). The
// area is rounded to two decimals.
export function roomSize(lengthM: number | null | undefined, widthM: number | null | undefined): RoomSize | null {
  if (!isDimension(lengthM) || !isDimension(widthM)) return null;
  return { lengthM, widthM, areaM2: Math.round(lengthM * widthM * 100) / 100 };
}

// At most two decimals, without trailing zeros, and a comma as the decimal
// mark: 3 -> "3", 2.5 -> "2,5", 7.25 -> "7,25".
export function formatMeters(value: number): string {
  return (Math.round(value * 100) / 100).toString().replace(".", ",");
}

// "3 x 4 m", "2,5 x 3 m".
export function formatRoomSize(size: RoomSize): string {
  return `${formatMeters(size.lengthM)} x ${formatMeters(size.widthM)} m`;
}

// "12 m²", "7,5 m²".
export function formatRoomArea(size: RoomSize): string {
  return `${formatMeters(size.areaM2)} m²`;
}
