import type { ReactNode } from "react";

// A white card of the edit page (panel-figma-v4 R13.1, K16; [turunan PF25];
// Figma 28:438, 86:744), named by its heading, so each part is a region.
// `section` is the part's name for the order checks of the tests:
// status, photos, data, facilities, price, verification, activity, source.
// The heading id is fixed per part: the edit page has one card of each.

export const EDIT_SECTIONS = [
  "status",
  "photos",
  "data",
  "facilities",
  "price",
  "verification",
  "activity",
  "source",
] as const;

export type EditSection = (typeof EDIT_SECTIONS)[number];

export const editHeadingId = (section: EditSection) => `edit-${section}-heading`;

export function EditCard({
  section,
  title,
  aside,
  children,
}: {
  section: EditSection;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const headingId = editHeadingId(section);
  return (
    <section
      aria-labelledby={headingId}
      data-edit-section={section}
      className="min-w-0 space-y-4 rounded-2xl border border-card-line bg-surface p-4 lg:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-[16px] leading-6 font-semibold text-ink">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
