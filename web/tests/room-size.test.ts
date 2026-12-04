import { describe, expect, it } from "vitest";
import { formatMeters, formatRoomArea, formatRoomSize, roomSize } from "@/lib/room-size";

// public-catalog R2.12-R2.14 (C25): room size as shown to visitors. Sizes are
// made up for the tests.

describe("roomSize (R2.12, R2.13)", () => {
  it("needs both length and width", () => {
    expect(roomSize(3, 4)).toEqual({ lengthM: 3, widthM: 4, areaM2: 12 });
    expect(roomSize(null, 4)).toBeNull();
    expect(roomSize(3, null)).toBeNull();
    expect(roomSize(undefined, undefined)).toBeNull();
  });

  it("treats a zero, negative, or non-finite value as not recorded", () => {
    expect(roomSize(0, 4)).toBeNull();
    expect(roomSize(3, -1)).toBeNull();
    expect(roomSize(Number.NaN, 4)).toBeNull();
    expect(roomSize(3, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("rounds the area to two decimals", () => {
    expect(roomSize(3.33, 3.33)?.areaM2).toBe(11.09);
    expect(roomSize(2.5, 3)?.areaM2).toBe(7.5);
  });
});

describe("formatting (R2.12)", () => {
  it("uses a decimal comma without trailing zeros", () => {
    expect(formatMeters(3)).toBe("3");
    expect(formatMeters(2.5)).toBe("2,5");
    expect(formatMeters(7.25)).toBe("7,25");
    expect(formatMeters(13.12)).toBe("13,12");
  });

  it("writes the size and the area", () => {
    const size = roomSize(2.5, 3);
    expect(size).not.toBeNull();
    if (!size) return;
    expect(formatRoomSize(size)).toBe("2,5 x 3 m");
    expect(formatRoomArea(size)).toBe("7,5 m²");
    const whole = roomSize(3, 4);
    if (!whole) return;
    expect(formatRoomSize(whole)).toBe("3 x 4 m");
    expect(formatRoomArea(whole)).toBe("12 m²");
  });
});
