// public-figma-v4 R2.1, R2.4, R2.5 (design.md 4.2, Figma v4/Tombol): the class
// strings of the public buttons. A plain function, no package. Four variants:
//   primary  "Biru"   blue fill, white text           (a filled button)
//   accent   "Kuning" yellow fill, ink text           (a filled button)
//   outline  "Garis"  white with a 1.5 px blue edge, blue text
//   soft     "Lembut" light blue, strong blue text (never plain blue on light
//                     blue, 4.48:1; R3.2)
// At most one filled button (primary or accent) is visible on a screen (R2.2);
// the others take outline or soft. Two sizes: "lg" 48 px and "md" 44 px (Figma
// 40 px, raised to the 44 px touch target, R2.5). The yellow fill keeps a 2 px
// ink edge on a light ground (1.55:1 against white) and drops it only on the
// blue ground (`onPrimary`, 3.34:1). The focus ring comes from globals.css.

export type PublicButtonVariant = "primary" | "accent" | "outline" | "soft";
export type PublicButtonSize = "lg" | "md";

export const FILLED_BUTTON_VARIANTS: readonly PublicButtonVariant[] = ["primary", "accent"];

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-xl text-[14px] leading-5 font-semibold transition-colors";

const SIZE: Record<PublicButtonSize, string> = {
  lg: "min-h-12 px-[22px]",
  md: "min-h-11 px-4",
};

function variantClass(variant: PublicButtonVariant, onPrimary: boolean): string {
  switch (variant) {
    case "primary":
      return "bg-primary text-surface hover:bg-primary-strong";
    case "accent":
      return onPrimary
        ? "bg-accent text-ink hover:bg-accent-hover"
        : "border-2 border-ink bg-accent text-ink hover:bg-accent-hover";
    case "outline":
      return "border-[1.5px] border-primary bg-surface text-primary hover:bg-primary-soft";
    case "soft":
      return "border-[1.5px] border-transparent bg-primary-soft text-primary-strong hover:border-primary-strong";
  }
}

// public-figma-v4 R2.4, R5.1 (design.md 6.2): the yellow fact pill of the blue
// banner ("N kamar tersedia"). Yellow is allowed here only as the ground of a
// pill on blue (3.34:1), with ink text and no edge; it is text, never a link
// or a button, and is not used on white or on the page ground.
export const ACCENT_ON_PRIMARY_PILL =
  "inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[13px] leading-[18px] font-semibold text-ink";

export function publicButtonClass({
  variant,
  size = "lg",
  onPrimary = false,
}: {
  variant: PublicButtonVariant;
  size?: PublicButtonSize;
  onPrimary?: boolean;
}): string {
  return `${BASE} ${SIZE[size]} ${variantClass(variant, onPrimary)}`;
}
