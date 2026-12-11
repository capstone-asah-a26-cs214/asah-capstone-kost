import { describe, expect, it } from "vitest";
import { chipClass } from "@/components/ui/chip-class";

// panel-figma-v4 Task 3 (R3.2, R4.6, R12.2; Q1; design.md 4): the chip of the
// panel status filter and of the choice radios. 44 px tall; white with a
// `control-line` edge (3.50:1) when not chosen; "Lembut" (light blue ground,
// strong blue text and edge, 5.81:1) when chosen, never a blue fill.

const classes = (value: string) => value.split(/\s+/);

describe("chipClass", () => {
  it("is at least 44 px tall with 12 px or larger text, chosen or not", () => {
    for (const active of [false, true]) {
      const list = classes(chipClass({ active }));
      expect(list).toContain("min-h-11");
      expect(list.some((name) => /^text-\[(1[2-9]|[2-9]\d)px\]$/.test(name))).toBe(true);
      expect(list).toContain("rounded-full");
    }
  });

  it("is white with the control-line edge and ink text when not chosen", () => {
    const list = classes(chipClass({ active: false }));
    expect(list).toEqual(expect.arrayContaining(["bg-surface", "border", "border-control-line", "text-ink"]));
    expect(list).not.toContain("bg-primary-soft");
  });

  it("is Lembut when chosen: light blue ground, strong blue text and edge, never a blue fill (Q1)", () => {
    const list = classes(chipClass({ active: true }));
    expect(list).toEqual(expect.arrayContaining(["bg-primary-soft", "text-primary-strong", "border-primary-strong"]));
    expect(list).not.toContain("bg-primary");
    expect(list).not.toContain("text-primary");
    expect(list).not.toContain("text-surface");
  });

  it("never uses the yellow accent", () => {
    for (const active of [false, true]) expect(chipClass({ active })).not.toMatch(/accent/);
  });
});
