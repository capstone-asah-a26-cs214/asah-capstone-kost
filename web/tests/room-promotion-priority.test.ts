import { describe, expect, it } from "vitest";
import type { IndicatorStatusEvent } from "@/lib/business-indicators";
import { buildAvailableRoomsShareText, type PromotionRoom } from "@/lib/room-promotion";
import { computePromotionPriority, promotionCandidates } from "@/lib/room-promotion-priority";
import { SETTLED_FAILED, settledOk } from "@/lib/settled";

const now = new Date("2026-12-12T17:01:00.000Z"); // 13 December, 00:01 WIB
type Room = PromotionRoom & {
  statusUpdatedAt: string | null;
  roomLengthM: number | null;
  roomWidthM: number | null;
  photos: unknown[];
  availableFrom: string | null;
};

function room(code: string, fields: Partial<Room> = {}): Room {
  return {
    code, roomType: "Standar", hasAc: true, monthlyPrice: 850000,
    status: "available", statusUpdatedAt: now.toISOString(), availableFrom: null,
    isDataSimulated: false, isStatusSimulated: false,
    photos: [{}], facilities: ["Rak"], roomLengthM: 3, roomWidthM: 4,
    ...fields,
  };
}

function event(id: string, at: string | null, fields: Partial<IndicatorStatusEvent> = {}): IndicatorStatusEvent {
  return {
    id, roomCode: "B", kind: "status", from: "occupied", to: "available", at, isSimulated: false, ...fields,
  };
}

describe("promotionCandidates (R1)", () => {
  it("keeps only available, non-simulated public rooms and leaves the manual message intact", () => {
    const rooms = [
      room("Z"), room("Y", { status: "occupied", availableFrom: "2026-12-13" }),
      room("B", { isDataSimulated: true }), room("A", { isStatusSimulated: true }),
      room("U", { status: "unconfirmed" }), room("X", { status: "unknown" }), room("C"),
    ];
    const snapshot = structuredClone(rooms);
    const text = () => buildAvailableRoomsShareText(rooms, "Kost", "https://example.test", now);
    const before = text();
    const candidates = promotionCandidates(rooms);
    expect(candidates.map(({ code }) => code)).toEqual(["C", "Z"]);
    computePromotionPriority(candidates, settledOk([{ location: "Z", status: "reported" }]), settledOk([]), now);
    expect(rooms).toEqual(snapshot);
    expect(text()).toBe(before);
    expect(before?.match(/\[Simulasi\]/g)).toHaveLength(2);
    expect(before).toContain("dari=bagikan");
    expect(promotionCandidates([])).toEqual([]);
    expect(promotionCandidates(rooms.slice(1, 6))).toEqual([]);
  });
});

describe("computePromotionPriority (R2, R3)", () => {
  it("counts open room reports, preserves all missing details and assigns one group per room in code order", () => {
    const candidates = promotionCandidates([
      room("Z", { roomLengthM: null }), room("D"), room("B"), room("Y", { facilities: [] }),
      room("A", { photos: [], roomWidthM: null, facilities: [] }),
    ]);
    const result = computePromotionPriority(candidates, settledOk([
      { location: "B", status: "in_progress" }, { location: "A", status: "reported" },
      { location: "A", status: "in_progress" }, { location: "A", status: "done" },
      { location: "D", status: "done" }, { location: "shared", status: "reported" },
      { location: "other", status: "reported" },
    ]), settledOk([]), now);
    expect(result.groups).toEqual({
      inspect: [
        { code: "A", openCount: 2, missing: ["no_photo", "no_size", "no_facilities"], vacantDays: null },
        { code: "B", openCount: 1, missing: [], vacantDays: null },
      ],
      complete: [
        { code: "Y", openCount: 0, missing: ["no_facilities"], vacantDays: null },
        { code: "Z", openCount: 0, missing: ["no_size"], vacantDays: null },
      ],
      ready: [{ code: "D", openCount: 0, missing: [], vacantDays: 0 }],
    });
  });

  it("sorts by recorded WIB days, then code, with invalid, missing and future timestamps last", () => {
    const candidates = promotionCandidates([
      room("Z", { statusUpdatedAt: "2026-12-02T17:00:00.000Z" }),
      room("F", { statusUpdatedAt: "2026-12-12T17:02:00.000Z" }),
      room("D", { statusUpdatedAt: "2026-12-12T16:59:59.000Z" }),
      room("C", { statusUpdatedAt: "invalid" }), room("B"), room("A", { statusUpdatedAt: null }), room("E"),
    ]);
    const history = [
      event("6", "2026-12-12T17:01:00.100Z"), event("5", "invalid"), event("4", null),
      event("3", now.toISOString(), { from: "available" }),
      event("2", "2026-12-12T16:59:59.500Z", { isSimulated: true, to: "occupied" }),
      event("1", "2026-12-12T16:59:59.000Z"),
    ];
    const copy = structuredClone({ candidates, history });
    const { groups } = computePromotionPriority(candidates, settledOk([]), settledOk(history), now);
    expect(groups?.ready.map(({ code, vacantDays }) => [code, vacantDays])).toEqual([
      ["Z", 10], ["B", 1], ["D", 1], ["E", 0], ["A", null], ["C", null], ["F", null],
    ]);
    expect({ candidates, history }).toEqual(copy);
  });

  it("withholds the groups on maintenance failure, even if both reads failed", () => {
    const candidates = promotionCandidates([room("A")]);
    expect(computePromotionPriority(candidates, SETTLED_FAILED, settledOk([]), now))
      .toEqual({ groups: null, historyFailed: false });
    expect(computePromotionPriority(candidates, SETTLED_FAILED, SETTLED_FAILED, now))
      .toEqual({ groups: null, historyFailed: true });
  });

  it("preserves groups in code order without inferring any durations if history failed", () => {
    const candidates = promotionCandidates([
      room("B", { statusUpdatedAt: "2026-10-10T00:00:00.000Z" }), room("A"), room("C", { photos: [] }), room("D"),
    ]);
    const result = computePromotionPriority(candidates, settledOk([{ location: "D", status: "reported" }]), SETTLED_FAILED, now);
    expect(result.historyFailed).toBe(true);
    expect(result.groups?.ready.map(({ code, vacantDays }) => [code, vacantDays])).toEqual([["A", null], ["B", null]]);
    expect(result.groups?.complete[0].code).toBe("C");
    expect(result.groups?.inspect[0].code).toBe("D");
  });
});
