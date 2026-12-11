import Link from "next/link";
import { BACK_TO_CATALOG_LABEL, NOT_FOUND_BODY, NOT_FOUND_TITLE } from "@/lib/not-found-text";

// The not-found page for every unmatched URL (18.5, 18.10). It sits outside
// the public layout; since panel-figma-v4 Task 1 the shared tokens are the
// v4 blue ones, so its link is `primary` (it was teal, public-redesign K6).
// /kamar/{code} with an unknown code, a draft, or an inactive room gets the
// same words in the public style from app/(public)/kamar/[code]/not-found.tsx
// (public-redesign R7.6).
export default function NotFound() {
  return (
    <main className="mx-auto max-w-[480px] px-5 py-8">
      <h1 className="text-[26px] leading-tight font-extrabold">{NOT_FOUND_TITLE}</h1>
      <p className="mt-2 max-w-[70ch] text-sm text-ink-2">{NOT_FOUND_BODY}</p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-primary underline hover:text-primary-strong">
        {BACK_TO_CATALOG_LABEL}
      </Link>
    </main>
  );
}
