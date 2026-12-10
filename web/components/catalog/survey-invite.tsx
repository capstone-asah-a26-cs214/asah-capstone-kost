import { MessageIcon } from "@/components/ui/icons";
import type { PublicFaqEntry } from "@/lib/schemas/faq";
import { ASK_MANAGER_LABEL } from "./ask-manager-link";

// public-figma-v4 R12 (design.md 6.2, Task 9 [asumsi] (a) to (e)): the blue
// "survey" invite of the home page. It is rendered only from the first
// verified, active FAQ entry of the topic `survei` (K4): its question is the
// title and its answer the text, so no visit schedule is written in the code
// (R12.1, R12.2). The button is the catalogue's general "Tanya pengelola"
// link (whatsappGeneralUrl, the existing general message; no new template,
// R12.3), and without a WhatsApp number the invite holds only its text
// (R12.4). Below 1024 px the button is white with strong blue text on the blue
// card; from 1024 px it is the yellow fill without an edge on blue, the one
// filled button of that screen (design.md 5). The card is `.on-primary`, so
// the focus ring is white.

export const SURVEY_TOPIC = "survei";

export function pickSurveyEntry(entries: readonly PublicFaqEntry[] | null): PublicFaqEntry | null {
  return entries?.find((entry) => entry.topic === SURVEY_TOPIC) ?? null;
}

export const SURVEY_BUTTON_CLASS =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-[1.5px] border-surface bg-surface px-[22px] text-[14px] leading-5 font-semibold text-primary-strong transition-colors hover:bg-primary-soft lg:border-transparent lg:bg-accent lg:text-ink lg:hover:bg-accent-hover";

type Props = { entry: PublicFaqEntry | null; whatsappUrl: string | null; className?: string };

export function SurveyInvite({ entry, whatsappUrl, className }: Props) {
  if (entry === null) return null;
  return (
    <section
      aria-labelledby="survey-invite-title"
      data-testid="survey-invite"
      className={`on-primary rounded-3xl bg-primary p-6 text-surface md:flex md:items-center md:justify-between md:gap-6 lg:p-8${className ? ` ${className}` : ""}`}
    >
      <div className="space-y-2">
        <h2 id="survey-invite-title" className="text-[20px] leading-7 font-bold text-surface lg:text-[24px] lg:leading-8">
          {entry.question}
        </h2>
        <p data-testid="survey-invite-text" className="max-w-[60ch] text-[13px] leading-5 whitespace-pre-line text-surface lg:text-[15px] lg:leading-6">
          {entry.answer}
        </p>
      </div>
      {whatsappUrl !== null && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="survey-invite-link"
          className={`mt-4 w-full shrink-0 md:mt-0 md:w-auto ${SURVEY_BUTTON_CLASS}`}
        >
          <MessageIcon className="h-5 w-5 shrink-0" />
          {ASK_MANAGER_LABEL}
        </a>
      )}
    </section>
  );
}
