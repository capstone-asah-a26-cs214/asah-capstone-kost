import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";

// The v4 way back (Figma 65:104, 66:179): a left arrow and a 13 px semibold
// `primary-strong` underlined text, at least 44 px high (public-figma-v4
// design.md 9.1 (a)).
export const BACK_LINK_CLASS =
  "min-h-11 items-center gap-1.5 text-[13px] leading-[18px] font-semibold text-primary-strong underline underline-offset-4 transition-colors hover:decoration-2";

export function BackLink({
  href,
  testId,
  className = "inline-flex",
  children,
}: {
  href: string;
  testId?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} data-testid={testId} className={`${BACK_LINK_CLASS} ${className}`}>
      <ArrowLeftIcon className="h-[18px] w-[18px] shrink-0" />
      {children}
    </Link>
  );
}
