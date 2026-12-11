// public-figma-v4 R2.1, R2.4, R2.5 (design.md 4.2, Figma v4/Tombol): the class
// strings of the public buttons. Since panel-figma-v4 Task 3 (R3.1, R17.3) the
// function lives in components/ui/button-class.ts, shared with the panel;
// this module keeps the public names with the exact same classes, so no
// public component changes. See button-class.ts for the four variants and two
// sizes.

import { buttonClass, FILLED_VARIANTS, type ButtonSize, type ButtonVariant } from "@/components/ui/button-class";

export type PublicButtonVariant = ButtonVariant;
export type PublicButtonSize = ButtonSize;

export const FILLED_BUTTON_VARIANTS: readonly PublicButtonVariant[] = FILLED_VARIANTS;

// public-figma-v4 R2.4, R5.1 (design.md 6.2): the yellow fact pill of the blue
// banner ("N kamar tersedia"). Yellow is allowed here only as the ground of a
// pill on blue (3.34:1), with ink text and no edge; it is text, never a link
// or a button, and is not used on white or on the page ground.
export const ACCENT_ON_PRIMARY_PILL =
  "inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[13px] leading-[18px] font-semibold text-ink";

export const publicButtonClass = buttonClass;
