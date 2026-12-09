import type { ReactNode } from "react";

// public-redesign R6.6 (design.md 6.1, 6.4): every information panel of the
// catalogue starts with one pictogram and its title. The pictogram is a navy
// sign square with a white line icon; it is decorative, so the heading reads
// as its text only.

export const PANEL_PICTOGRAM_CLASS =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sign text-surface";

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
