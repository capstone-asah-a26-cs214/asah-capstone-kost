import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { publicButtonClass, type PublicButtonSize, type PublicButtonVariant } from "@/components/catalog/public-button";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button-class";
import { webRoot } from "./helpers/repo-files";

// panel-figma-v4 Task 3 (R3.1, R17.3; [turunan PF9]): the class strings of the
// v4 buttons live in components/ui/button-class.ts, so the panel never imports
// components/catalog. publicButtonClass keeps the exact same classes, so the
// public pages do not change.

const VARIANTS: ButtonVariant[] = ["primary", "accent", "outline", "soft"];
const SIZES: ButtonSize[] = ["lg", "md"];

describe("buttonClass (components/ui/button-class.ts)", () => {
  it.each(
    VARIANTS.flatMap((variant) => SIZES.flatMap((size) => [false, true].map((onPrimary) => [variant, size, onPrimary] as const))),
  )("%s %s (onPrimary %s) equals publicButtonClass", (variant, size, onPrimary) => {
    expect(buttonClass({ variant, size, onPrimary })).toBe(
      publicButtonClass({ variant: variant as PublicButtonVariant, size: size as PublicButtonSize, onPrimary }),
    );
  });

  it("defaults to the large size like the public function", () => {
    expect(buttonClass({ variant: "soft" })).toBe(buttonClass({ variant: "soft", size: "lg" }));
    expect(buttonClass({ variant: "soft" })).toBe(publicButtonClass({ variant: "soft" }));
  });

  it("is at least 44 px tall in every variant and size", () => {
    for (const variant of VARIANTS) {
      expect(buttonClass({ variant, size: "md" }).split(/\s+/)).toContain("min-h-11");
      expect(buttonClass({ variant, size: "lg" }).split(/\s+/)).toContain("min-h-12");
    }
  });

  it("is plain code: the public module re-exports it and the ui module imports nothing from the catalog", () => {
    const ui = readFileSync(path.join(webRoot, "components", "ui", "button-class.ts"), "utf8");
    expect(ui).not.toMatch(/from\s+"[^"]*components\/catalog/);
    const publicModule = readFileSync(path.join(webRoot, "components", "catalog", "public-button.ts"), "utf8");
    expect(publicModule).toMatch(/from "@\/components\/ui\/button-class"/);
  });
});
