import { describe, expect, it } from "vitest";
import {
  ACCENT_ON_PRIMARY_PILL,
  FILLED_BUTTON_VARIANTS,
  publicButtonClass,
  type PublicButtonSize,
  type PublicButtonVariant,
} from "@/components/catalog/public-button";

// public-figma-v4 Task 3 (R2.1, R2.4, R2.5; design.md 4.2): the four v4 button
// variants and two sizes.

const VARIANTS: PublicButtonVariant[] = ["primary", "accent", "outline", "soft"];
const SIZES: PublicButtonSize[] = ["lg", "md"];
const classes = (value: string) => value.split(/\s+/);

describe("publicButtonClass", () => {
  it.each(VARIANTS.flatMap((variant) => SIZES.map((size) => [variant, size] as const)))(
    "%s %s is at least 44 px tall, rounded 12 px, with the 14/20 semibold button type",
    (variant, size) => {
      const list = classes(publicButtonClass({ variant, size }));
      expect(list).toContain(size === "lg" ? "min-h-12" : "min-h-11");
      expect(list).toContain("rounded-xl");
      expect(list).toContain("font-semibold");
      expect(list).toContain("text-[14px]");
      expect(list).toContain("leading-5");
    },
  );

  it("defaults to the large size", () => {
    expect(publicButtonClass({ variant: "primary" })).toBe(publicButtonClass({ variant: "primary", size: "lg" }));
  });

  it("gives each variant its Figma colours", () => {
    expect(classes(publicButtonClass({ variant: "primary" }))).toEqual(
      expect.arrayContaining(["bg-primary", "text-surface", "hover:bg-primary-strong"]),
    );
    expect(classes(publicButtonClass({ variant: "outline" }))).toEqual(
      expect.arrayContaining(["border-[1.5px]", "border-primary", "bg-surface", "text-primary"]),
    );
    expect(classes(publicButtonClass({ variant: "soft" }))).toEqual(
      expect.arrayContaining(["bg-primary-soft", "text-primary-strong"]),
    );
    expect(classes(publicButtonClass({ variant: "accent" }))).toEqual(expect.arrayContaining(["bg-accent", "text-ink"]));
  });

  it("never puts plain blue text on the light blue soft fill (4.48:1, R3.2)", () => {
    const list = classes(publicButtonClass({ variant: "soft" }));
    expect(list).not.toContain("text-primary");
  });

  // panel-figma-v4 K20, T13-4 ([turunan PF30]): the outline variant gets the
  // light blue ground under the pointer, so its text turns strong blue there.
  it("turns the outline text strong blue on its light blue hover ground (5.81:1)", () => {
    const list = classes(publicButtonClass({ variant: "outline" }));
    expect(list).toEqual(expect.arrayContaining(["hover:bg-primary-soft", "hover:text-primary-strong"]));
  });

  it("gives the yellow fill an ink edge on a light ground, and drops it only on blue (R2.4)", () => {
    const light = classes(publicButtonClass({ variant: "accent" }));
    expect(light).toEqual(expect.arrayContaining(["border-2", "border-ink"]));
    const onBlue = classes(publicButtonClass({ variant: "accent", onPrimary: true }));
    expect(onBlue).not.toContain("border-ink");
    expect(onBlue).toEqual(expect.arrayContaining(["bg-accent", "text-ink"]));
  });

  it("never colours text, borders, or rings with the yellow accent, and never puts white text on it", () => {
    for (const variant of VARIANTS) {
      for (const onPrimary of [false, true]) {
        const value = publicButtonClass({ variant, onPrimary });
        expect(value, variant).not.toMatch(/(^|\s)(text|border|ring|outline)-accent(\s|$)/);
        if (classes(value).includes("bg-accent")) expect(classes(value), variant).not.toContain("text-surface");
      }
    }
  });

  it("names exactly the blue and yellow variants as filled buttons (R2.2)", () => {
    expect([...FILLED_BUTTON_VARIANTS].sort()).toEqual(["accent", "primary"]);
  });
});

// public-figma-v4 Task 5 (R2.4, R5.1): the yellow pill of the blue banner.
describe("ACCENT_ON_PRIMARY_PILL", () => {
  const list = classes(ACCENT_ON_PRIMARY_PILL);

  it("is yellow with ink text, never white text, and has no edge (it only sits on blue)", () => {
    expect(list).toContain("bg-accent");
    expect(list).toContain("text-ink");
    expect(list).not.toContain("text-surface");
    expect(list.filter((name) => /^border/.test(name))).toEqual([]);
  });

  it("is a pill with caption type of at least 12 px, not a button", () => {
    expect(list).toContain("rounded-full");
    expect(list).toContain("text-[13px]");
    expect(list.some((name) => name.startsWith("hover:"))).toBe(false);
    expect(list.some((name) => name.startsWith("min-h-"))).toBe(false);
  });
});
