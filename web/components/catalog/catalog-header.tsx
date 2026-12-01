import { HomeIcon } from "@/components/ui/icons";
import { KOST_CITY, KOST_NAME } from "@/lib/server/site";

// The white header of the catalogue (public-catalog C14): the house icon in
// an accent box, the kost name and city, and an outlined "Tanya" link to the
// "Tanya pengelola" block further down. The link stays when the WhatsApp
// number is empty, because that block then holds the note of C7.

export const ASK_MANAGER_ANCHOR = "tanya-pengelola";

export function CatalogHeader() {
  return (
    <header className="border-b border-card-line bg-surface">
      <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-5 py-3 md:max-w-[960px] md:px-6 lg:max-w-[1200px] lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-surface">
            <HomeIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-base leading-tight font-extrabold text-ink">{KOST_NAME}</p>
            <p className="text-[13px] text-ink-3">{KOST_CITY}</p>
          </div>
        </div>
        <a
          href={`#${ASK_MANAGER_ANCHOR}`}
          className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink"
        >
          Tanya
        </a>
      </div>
    </header>
  );
}
