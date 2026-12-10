import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { FAQ_PUBLIC_LINK_LABEL, FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import { AppError } from "@/lib/server/errors";
import { loadPublicFaqEntries } from "@/lib/server/faq-page";

// Conditional public link to /biaya-dan-aturan (spec kost-faq R3.4).
// Renders NOTHING when there are 0 verified active FAQ entries or when
// Firestore is unavailable, so / and /kamar/[code] stay unaffected.

type Props = {
  variant: "catalog" | "room";
};

// The catalogue variant as plain markup. The catalogue opening renders it
// directly (public-refresh R1.12), because it reads the FAQ count together
// with the rooms and the kost profile before the page is sent. It sits on the
// blue banner (public-figma-v4 R3.5; the navy sign board before), so it is
// white and underlined.
export function CatalogFaqLink() {
  return (
    <div className="pt-1">
      <Link
        href={FAQ_PUBLIC_ROUTE}
        data-testid="catalog-faq-link"
        className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-bold text-surface underline underline-offset-4 transition-colors hover:decoration-2"
      >
        <span>{FAQ_PUBLIC_LINK_LABEL}</span>
        <ArrowRightIcon className="h-4 w-4 shrink-0" />
      </Link>
    </div>
  );
}

export async function PublicFaqLink({ variant }: Props) {
  let count = 0;
  try {
    const entries = await loadPublicFaqEntries();
    count = entries.length;
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return null;
    return null;
  }

  if (count === 0) return null;

  if (variant === "catalog") return <CatalogFaqLink />;

  return (
    <div className="order-7 md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1">
      <Link
        href={FAQ_PUBLIC_ROUTE}
        data-testid="room-faq-link"
        className="inline-flex min-h-11 items-center gap-2 rounded-md border-2 border-control-line bg-surface px-4 text-[15px] font-bold text-ink transition-colors hover:border-ink"
      >
        <span>{FAQ_PUBLIC_LINK_LABEL}</span>
        <ArrowRightIcon className="h-4 w-4 shrink-0 text-ink" />
      </Link>
    </div>
  );
}
