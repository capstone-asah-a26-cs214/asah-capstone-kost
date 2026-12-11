// panel-figma-v4 R3.2, R4.6, R12.2 (Q1; design.md 4; Figma v4/Chip): the chip
// of the panel status filter and of the choice radios (Letak, Pendingin). At
// least 44 px tall. Not chosen: white, a 1 px `control-line` edge (3.50:1),
// ink text. Chosen: "Lembut", light blue ground with strong blue text and a
// 1.5 px strong blue edge (5.81:1), never a blue fill (owner, Q1). Never
// yellow (R3.5). The focus ring comes from globals.css.

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[14px] leading-5 font-medium transition-colors";

export function chipClass({ active }: { active: boolean }): string {
  return active
    ? `${BASE} border-[1.5px] border-primary-strong bg-primary-soft text-primary-strong`
    : `${BASE} border border-control-line bg-surface text-ink hover:border-ink`;
}
