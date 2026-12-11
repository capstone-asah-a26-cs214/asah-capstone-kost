import type { ReactNode } from "react";

// public-redesign R6.6 (design.md 6.1, 6.4): every information panel of the
// catalogue starts with one pictogram and its title. public-figma-v4 Task 21
// (owner, 11 December 2026; Figma 72:73): the pictogram is a 36 px light-blue
// `primary-soft` square with corners of 10 px and a `primary-strong` line
// icon (5.81:1, above the 3:1 of a component). It is decorative, so the
// heading reads as its text only.

export const PANEL_PICTOGRAM_CLASS =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary-strong";

export function PanelTitle({ id, icon, children }: { id: string; icon: ReactNode; children: ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2.5 text-lg leading-tight font-bold text-ink">
      <span aria-hidden="true" data-testid="panel-pictogram" className={PANEL_PICTOGRAM_CLASS}>
        {icon}
      </span>
      {children}
    </h2>
  );
}
