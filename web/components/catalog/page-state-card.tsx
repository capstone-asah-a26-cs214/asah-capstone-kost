import type { ReactNode } from "react";
import { InfoIcon, LoadingIcon } from "@/components/ui/icons";
import { BackLink } from "./back-link";
import { publicButtonClass } from "./public-button";

// The v4 card of a page that failed to load or was not found (public-figma-v4
// Task 17, Figma 67:306 and 67:339; design.md 9.3 (a)): a white card with a
// light blue info circle, a title, a body, an outlined full-width "Muat ulang"
// that is a plain link to the same URL (a new request, no JavaScript), and the
// v4 way back. The title and the body keep the old wording, with a space
// between them, so the text of the card reads as before.

export const RETRY_LABEL = "Muat ulang";

type Props = {
  testId: string;
  title: string;
  body: string;
  headingLevel: 1 | 2;
  alert?: boolean;
  retryHref?: string;
  back?: { href: string; label: string };
  className?: string;
};

export function PageStateCard({ testId, title, body, headingLevel, alert = false, retryHref, back, className = "" }: Props) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <section
      role={alert ? "alert" : undefined}
      data-testid={testId}
      className={`space-y-4 rounded-[20px] bg-surface px-5 py-6 shadow-card ${className}`}
    >
      <span
        aria-hidden="true"
        className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-strong"
      >
        <InfoIcon className="h-6 w-6" />
      </span>
      <div className="space-y-1.5">
        <Heading className="text-[18px] leading-[26px] font-semibold text-ink">{title}</Heading>{" "}
        <p className="max-w-[60ch] text-[15px] leading-6 text-ink-2">{body}</p>
      </div>
      {(retryHref || back) && (
        <div className="space-y-2">
          {retryHref && (
            <a href={retryHref} data-testid="page-state-retry" className={`${publicButtonClass({ variant: "outline", size: "lg" })} w-full`}>
              {RETRY_LABEL}
            </a>
          )}
          {back && (
            <BackLink href={back.href} testId="page-state-back">
              {back.label}
            </BackLink>
          )}
        </div>
      )}
    </section>
  );
}

// The still loading line (Figma 67:238): the half ring and the text. It never
// moves (owner, 11 December 2026).
export function LoadingLine({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p role="status" className={`flex items-center gap-2 text-[13px] leading-5 text-ink-2 ${className}`}>
      <LoadingIcon className="h-4 w-4 shrink-0 text-primary" />
      {children}
    </p>
  );
}
