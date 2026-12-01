import { describe, expect, it } from "vitest";
import { sortCatalogRooms } from "@/lib/catalog";
import {
  EMPTY_ROOM_FILTER,
  FILTER_PARAMS,
  PRIVATE_BATHROOM_LABEL,
  activeRoomFilterChips,
  countActiveRoomFilters,
  filterPublicRooms,
  filterResultCountText,
  hasActiveRoomFilter,
  parseRoomFilter,
  roomFilterQuery,
  type FilterableRoom,
} from "@/lib/room-filter";
import { facilityLabel } from "@/lib/schemas/facilities";

// room-filter task 1: URL parameter parsing and pure room filtering logic
// (R1.1–R1.5, R1.7, R2.1, R2.4, R2.5, R3.1; F1, F2, F3).

type SampleRoom = FilterableRoom & { code: string };

const SAMPLE_ROOMS: readonly SampleRoom[] = [
  {
    code: "R-01",
    hasAc: true,
    facilities: ["Kasur", PRIVATE_BATHROOM_LABEL, "Wi-Fi"],
    houseLocation: "front",
    status: "available",
  },
  {
    code: "R-02",
    hasAc: false,
    facilities: ["Kasur", "Lemari"],
    houseLocation: "front",
    status: "unconfirmed",
  },
  {
    code: "R-03",
    hasAc: true,
    facilities: ["Kasur", "Lemari"],
    houseLocation: "back",
    status: "occupied",
  },
  {
    code: "R-04",
    hasAc: false,
    facilities: ["Kasur", PRIVATE_BATHROOM_LABEL],
    houseLocation: "back",
    status: "available",
  },
  {
    code: "R-05",
    hasAc: true,
    facilities: ["Kasur", PRIVATE_BATHROOM_LABEL],
    houseLocation: "back",
    status: "unconfirmed",
  },
  {
    code: "R-06",
    hasAc: true,
    facilities: ["Kasur", PRIVATE_BATHROOM_LABEL],
    houseLocation: "front",
    status: "unknown_status",
  },
];

const codes = (rooms: readonly { code: string }[]) => rooms.map((room) => room.code);

describe("parseRoomFilter (R2.1, R2.4, R2.5, F2)", () => {
  it("returns the empty default filter when no params are given", () => {
    expect(parseRoomFilter()).toEqual(EMPTY_ROOM_FILTER);
    expect(parseRoomFilter({})).toEqual(EMPTY_ROOM_FILTER);
    expect(hasActiveRoomFilter(EMPTY_ROOM_FILTER)).toBe(false);
  });

  it("parses each valid Indonesian URL parameter", () => {
    expect(parseRoomFilter({ [FILTER_PARAMS.ac]: "ya" })).toEqual({
      ac: true,
      privateBathroom: false,
      house: null,
      availableOnly: false,
    });
    expect(parseRoomFilter({ ac: "tidak" })).toEqual({
      ac: false,
      privateBathroom: false,
      house: null,
      availableOnly: false,
    });
    expect(parseRoomFilter({ kmd: "1" })).toEqual({
      ac: null,
      privateBathroom: true,
      house: null,
      availableOnly: false,
    });
    expect(parseRoomFilter({ rumah: "depan" })).toEqual({
      ac: null,
      privateBathroom: false,
      house: "front",
      availableOnly: false,
    });
    expect(parseRoomFilter({ rumah: "belakang" })).toEqual({
      ac: null,
      privateBathroom: false,
      house: "back",
      availableOnly: false,
    });
    expect(parseRoomFilter({ tersedia: "1" })).toEqual({
      ac: null,
      privateBathroom: false,
      house: null,
      availableOnly: true,
    });
  });

  it("parses all four parameters together", () => {
    const parsed = parseRoomFilter({ ac: "ya", kmd: "1", rumah: "belakang", tersedia: "1" });
    expect(parsed).toEqual({
      ac: true,
      privateBathroom: true,
      house: "back",
      availableOnly: true,
    });
    expect(hasActiveRoomFilter(parsed)).toBe(true);
  });

  it("treats empty values from an HTML GET select as all / inactive", () => {
    const parsed = parseRoomFilter({ ac: "", rumah: "", kmd: "", tersedia: "" });
    expect(parsed).toEqual(EMPTY_ROOM_FILTER);
    expect(hasActiveRoomFilter(parsed)).toBe(false);
  });

  it("safely ignores unknown parameters and invalid values without throwing", () => {
    const parsed = parseRoomFilter({
      ac: "xyz",
      kmd: "99",
      rumah: "samping",
      tersedia: "ya",
      asing: "1",
      harga: "500000",
      xss: "<script>alert(1)</script>",
      toString: "polluted",
    });
    expect(parsed).toEqual(EMPTY_ROOM_FILTER);
    expect(hasActiveRoomFilter(parsed)).toBe(false);
  });

  it("rejects uppercase or padded variants as invalid (strict exact values)", () => {
    expect(parseRoomFilter({ ac: "YA", kmd: "true", rumah: "Depan", tersedia: "0" })).toEqual(EMPTY_ROOM_FILTER);
    expect(parseRoomFilter({ ac: " ya ", rumah: " belakang " })).toEqual(EMPTY_ROOM_FILTER);
  });

  it("takes the first element when a parameter repeats as an array (R2.5)", () => {
    expect(parseRoomFilter({ ac: ["ya", "tidak"], rumah: ["belakang", "depan"], kmd: ["1", "0"] })).toEqual({
      ac: true,
      privateBathroom: true,
      house: "back",
      availableOnly: false,
    });
    // Invalid first element falls back to "all" rather than crashing or scanning later values.
    expect(parseRoomFilter({ ac: ["xyz", "ya"], tersedia: ["0", "1"], kmd: [] })).toEqual(EMPTY_ROOM_FILTER);
  });
});

describe("roomFilterQuery (F2, F5, F6)", () => {
  it("returns an empty string when no filter is active", () => {
    expect(roomFilterQuery(EMPTY_ROOM_FILTER)).toBe("");
  });

  it("includes only active filter parameters in stable order", () => {
    expect(
      roomFilterQuery({ ac: true, privateBathroom: true, house: "back", availableOnly: true }),
    ).toBe("?ac=ya&kmd=1&rumah=belakang&tersedia=1");
    expect(
      roomFilterQuery({ ac: false, privateBathroom: false, house: "front", availableOnly: false }),
    ).toBe("?ac=tidak&rumah=depan");
  });
});

describe("filterPublicRooms (R1.1–R1.5, R1.7, F1)", () => {
  it("uses the exact label of facility key private_bathroom (F1)", () => {
    expect(PRIVATE_BATHROOM_LABEL).toBe(facilityLabel("private_bathroom"));
    expect(PRIVATE_BATHROOM_LABEL).toBe("Kamar mandi dalam");
  });

  it("returns all rooms without mutating the input when no filter is active", () => {
    const before = structuredClone(SAMPLE_ROOMS);
    const result = filterPublicRooms(SAMPLE_ROOMS, EMPTY_ROOM_FILTER);
    expect(codes(result)).toEqual(["R-01", "R-02", "R-03", "R-04", "R-05", "R-06"]);
    expect(result).not.toBe(SAMPLE_ROOMS);
    expect(SAMPLE_ROOMS).toEqual(before);
  });

  it("filters by AC (hasAc) for both ya and tidak (R1.1)", () => {
    expect(codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ ac: "ya" })))).toEqual([
      "R-01",
      "R-03",
      "R-05",
      "R-06",
    ]);
    expect(codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ ac: "tidak" })))).toEqual(["R-02", "R-04"]);
  });

  it("filters by private bathroom via private_bathroom facility label (R1.2)", () => {
    expect(codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ kmd: "1" })))).toEqual([
      "R-01",
      "R-04",
      "R-05",
      "R-06",
    ]);
  });

  it("filters by houseLocation for depan and belakang (R1.3)", () => {
    expect(codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ rumah: "depan" })))).toEqual([
      "R-01",
      "R-02",
      "R-06",
    ]);
    expect(codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ rumah: "belakang" })))).toEqual([
      "R-03",
      "R-04",
      "R-05",
    ]);
  });

  it("filters by availableOnly and never treats unconfirmed or unknown statuses as available (R1.4)", () => {
    const matched = filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ tersedia: "1" }));
    expect(codes(matched)).toEqual(["R-01", "R-04"]);
    expect(matched.every((room) => room.status === "available")).toBe(true);
  });

  it("combines multiple active filters with logical AND (R1.5)", () => {
    expect(
      codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ ac: "ya", kmd: "1", rumah: "depan", tersedia: "1" }))),
    ).toEqual(["R-01"]);
    expect(
      codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ ac: "tidak", kmd: "1", rumah: "belakang", tersedia: "1" }))),
    ).toEqual(["R-04"]);
    expect(
      codes(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ ac: "ya", rumah: "belakang", tersedia: "1" }))),
    ).toEqual([]);
  });

  it("keeps standard catalogue order when paired with sortCatalogRooms (R1.7)", () => {
    const filtered = sortCatalogRooms(filterPublicRooms(SAMPLE_ROOMS, parseRoomFilter({ ac: "ya" })));
    // available (R-01) -> unconfirmed & unknown (R-05, R-06) -> occupied (R-03)
    expect(codes(filtered)).toEqual(["R-01", "R-05", "R-06", "R-03"]);
  });
});

describe("filterResultCountText (R3.1, F3)", () => {
  it("formats unfiltered and filtered counts in Indonesian", () => {
    expect(filterResultCountText(5, 5, false)).toBe("Menampilkan 5 kamar.");
    expect(filterResultCountText(2, 5, true)).toBe("Menampilkan 2 dari 5 kamar.");
    expect(filterResultCountText(0, 5, true)).toBe("Menampilkan 0 dari 5 kamar.");
  });
});

describe("countActiveRoomFilters and activeRoomFilterChips (responsive-public RP9)", () => {
  it("counts active criteria and builds pure GET removal links per chip", () => {
    expect(countActiveRoomFilters(EMPTY_ROOM_FILTER)).toBe(0);
    expect(activeRoomFilterChips(EMPTY_ROOM_FILTER)).toEqual([]);

    const filter = parseRoomFilter({ ac: "tidak", rumah: "depan", kmd: "1", tersedia: "1" });
    expect(countActiveRoomFilters(filter)).toBe(4);
    expect(activeRoomFilterChips(filter)).toEqual([
      { key: "ac", label: "Non-AC", removeHref: "/?kmd=1&rumah=depan&tersedia=1#kamar" },
      { key: "house", label: "Rumah depan", removeHref: "/?ac=tidak&kmd=1&tersedia=1#kamar" },
      { key: "privateBathroom", label: "Kamar mandi dalam", removeHref: "/?ac=tidak&rumah=depan&tersedia=1#kamar" },
      { key: "availableOnly", label: "Tersedia", removeHref: "/?ac=tidak&kmd=1&rumah=depan#kamar" },
    ]);

    expect(activeRoomFilterChips(parseRoomFilter({ ac: "ya" }))).toEqual([
      { key: "ac", label: "AC", removeHref: "/#kamar" },
    ]);
  });
});
