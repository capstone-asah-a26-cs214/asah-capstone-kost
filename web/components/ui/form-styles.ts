// Class names of the form controls of docs/tampilan.md, "Bentuk" (admin-auth
// A14; room-management K19). One place, so the sign-in page and the room
// forms look the same. The colour pairs they make are in the table "Pasangan
// warna" of docs/tampilan.md and checked by web/tests/design-tokens.test.ts:
// - text fields and choice rows: border `control-line` (3:1, R7.8);
// - outlined buttons: border and text `primary` (5.17:1 on `surface`);
// - a disabled primary button: `surface` text on `ink-3`;
// - a field error: `error-ink` on `surface`, or in a box on `error-bg`.
// panel-figma-v4 R4.4, R12 (design.md 4, Task 3): v4 sizes. Label 13/18
// weight 500; hint 12/16 `ink-3`; text field 48 px, corner 12, `page` ground
// (`ink` 16,65:1 and `control-line` 3,26:1 on it), a `primary` edge while
// focused, on top of the root focus ring.
// panel-figma-v4 Task 12 ([turunan PF26]): the headings and the outlined
// buttons of every panel page also come from here.

import { variantClass } from "./button-class";

// The H1 of a panel page: 26/34, and 30/38 from 1024 px.
export const pageTitleClass = "text-[26px] leading-[34px] font-bold text-ink lg:text-[30px] lg:leading-[38px]";

// The H2 of a part of a panel page: 18/26.
export const sectionTitleClass = "text-[18px] leading-[26px] font-semibold text-ink";

export const fieldLabelClass = "block text-[13px] leading-[18px] font-medium text-ink";

export const fieldHintClass = "block text-[12px] leading-4 text-ink-3";

export const textFieldClass =
  "min-h-12 w-full min-w-0 rounded-xl border border-control-line bg-page px-3.5 text-base text-ink focus:border-primary disabled:bg-inactive-bg disabled:text-ink-3";

// The same field for longer text.
export const textAreaClass =
  "min-h-24 w-full min-w-0 rounded-xl border border-control-line bg-page p-3.5 text-base text-ink focus:border-primary disabled:bg-inactive-bg disabled:text-ink-3";

export const fieldErrorClass = "mt-1 text-sm text-error-ink";

// The main action: `primary` blue (panel-figma-v4 R1.4; was the teal accent),
// 48 px high (target 48 to 52 px).
export const primaryButtonClass =
  "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-bold text-surface hover:bg-primary-strong disabled:bg-ink-3";

// The look of every second action in the panel: the v4 "Garis" variant, white
// with a 1.5 px blue edge and blue text (panel-figma-v4 K18; was the
// `control-line` edge with ink text). Disabled: `ink-3`.
export const outlineToneClass = `${variantClass("outline")} disabled:border-ink-3 disabled:bg-surface disabled:text-ink-3`;

// A second action, at least 44 px high.
export const secondaryButtonClass = `flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold ${outlineToneClass}`;

// A text action such as "Lupa kata sandi?", still at least 44 px high.
export const textButtonClass =
  "inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-primary hover:text-primary-strong disabled:text-ink-3";

// A radio button or checkbox row: the whole row is the label (R10.1). A
// chosen row gets a `primary` outline, never the colours of "Tersedia", so a
// chosen "Belum terkonfirmasi" never looks available (room-management R1.4).
const CHOICE_ROW =
  "flex min-h-11 items-center rounded-xl border border-control-line bg-surface accent-primary has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary";
export const choiceRowClass = `${CHOICE_ROW} gap-3 px-3 text-base`;

// The same row three abreast: smaller below 640 px, so that its text stays
// inside the box on a 360 px phone.
export const narrowChoiceRowClass = `${CHOICE_ROW} gap-1.5 px-1.5 text-sm sm:gap-3 sm:px-3 sm:text-base`;

export const errorBoxClass = "rounded-xl bg-error-bg p-3 text-sm text-error-ink";

export const successBoxClass = "rounded-xl bg-available-bg p-3 text-sm text-available-ink";
