// Class names of the form controls of docs/tampilan.md, "Bentuk" (admin-auth
// A14; room-management K19). One place, so the sign-in page and the room
// forms look the same. The colour pairs they make are in the table "Pasangan
// warna" of docs/tampilan.md and checked by web/tests/design-tokens.test.ts:
// - text fields and outlined buttons: border `control-line` (3:1, R7.8);
// - a disabled primary button: `surface` text on `ink-3`;
// - a field error: `error-ink` on `surface`, or in a box on `error-bg`.
// panel-figma-v4 R4.4, R12 (design.md 4, Task 3): v4 sizes. Label 13/18
// weight 500; hint 12/16 `ink-3`; text field 48 px, corner 12, `page` ground
// (`ink` 16,65:1 and `control-line` 3,26:1 on it), a `primary` edge while
// focused, on top of the root focus ring.

export const fieldLabelClass = "block text-[13px] leading-[18px] font-medium text-ink";

export const fieldHintClass = "block text-[12px] leading-4 text-ink-3";

export const textFieldClass =
  "min-h-12 w-full min-w-0 rounded-xl border border-control-line bg-page px-3.5 text-base text-ink focus:border-primary disabled:bg-inactive-bg disabled:text-ink-3";

export const fieldErrorClass = "mt-1 text-sm text-error-ink";

// The main action: `primary` blue (panel-figma-v4 R1.4; was the teal accent),
// 48 px high (target 48 to 52 px).
export const primaryButtonClass =
  "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-bold text-surface hover:bg-primary-strong disabled:bg-ink-3";

// A second action: outlined with `control-line`, at least 44 px high.
export const secondaryButtonClass =
  "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink hover:border-ink disabled:text-ink-3";

// A text action such as "Lupa kata sandi?", still at least 44 px high.
export const textButtonClass =
  "inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-primary hover:text-primary-strong disabled:text-ink-3";

// A radio button or checkbox row: the whole row is the label (R10.1). A
// chosen row gets a `primary` outline, never the colours of "Tersedia", so a
// chosen "Belum terkonfirmasi" never looks available (room-management R1.4).
export const choiceRowClass =
  "flex min-h-11 items-center gap-3 rounded-xl border border-control-line bg-surface px-3 text-base accent-primary has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary";

export const errorBoxClass = "rounded-xl bg-error-bg p-3 text-sm text-error-ink";

export const successBoxClass = "rounded-xl bg-available-bg p-3 text-sm text-available-ink";
