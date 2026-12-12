// panel-figma-v4 R3.1, R17.3 ([turunan PF9]; design.md 4): the class strings
// of the v4 buttons (Figma v4/Tombol), shared by the public pages and the
// manager panel. Moved unchanged from components/catalog/public-button.ts
// (public-figma-v4 R2.1, R2.4, R2.5), which re-exports them under the old
// name, so the public pages do not change. A plain function, no package.
// Four variants:
//   primary  "Biru"   blue fill, white text           (a filled button)
//   accent   "Kuning" yellow fill, ink text           (a filled button)
//   outline  "Garis"  white with a 1.5 px blue edge, blue text; light blue
//                     with strong blue text under the pointer (5.81:1;
//                     panel-figma-v4 K20, T13-4, also on the public pages)
//   soft     "Lembut" light blue, strong blue text (never plain blue on light
//                     blue, 4.48:1; public-figma-v4 R3.2)
// At most one filled button (primary or accent) is visible on a screen; the
// others take outline or soft. Two sizes: "lg" 48 px and "md" 44 px (Figma
// 40 px, raised to the 44 px touch target). The yellow fill keeps a 2 px ink
// edge on a light ground (1.55:1 against white) and drops it only on the blue
// ground (`onPrimary`, 3.34:1). The focus ring comes from globals.css.

export type ButtonVariant = "primary" | "accent" | "outline" | "soft";
export type ButtonSize = "lg" | "md";

export const FILLED_VARIANTS: readonly ButtonVariant[] = ["primary", "accent"];

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-xl text-[14px] leading-5 font-semibold transition-colors";

const SIZE: Record<ButtonSize, string> = {
  lg: "min-h-12 px-[22px]",
  md: "min-h-11 px-4",
};

// The colours of a variant without its size, for a control whose size is set
// where it stands (the outlined panel buttons of form-styles.ts).
export function variantClass(variant: ButtonVariant, onPrimary = false): string {
  switch (variant) {
    case "primary":
      return "bg-primary text-surface hover:bg-primary-strong";
    case "accent":
      return onPrimary
        ? "bg-accent text-ink hover:bg-accent-hover"
        : "border-2 border-ink bg-accent text-ink hover:bg-accent-hover";
    case "outline":
      return "border-[1.5px] border-primary bg-surface text-primary hover:bg-primary-soft hover:text-primary-strong";
    case "soft":
      return "border-[1.5px] border-transparent bg-primary-soft text-primary-strong hover:border-primary-strong";
  }
}

export function buttonClass({
  variant,
  size = "lg",
  onPrimary = false,
}: {
  variant: ButtonVariant;
  size?: ButtonSize;
  onPrimary?: boolean;
}): string {
  return `${BASE} ${SIZE[size]} ${variantClass(variant, onPrimary)}`;
}
