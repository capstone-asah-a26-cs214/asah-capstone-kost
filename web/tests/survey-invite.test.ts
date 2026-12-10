import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { pickSurveyEntry, SURVEY_BUTTON_CLASS, SurveyInvite } from "@/components/catalog/survey-invite";
import type { PublicFaqEntry } from "@/lib/schemas/faq";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-figma-v4 Task 9 (R12.1 to R12.4; design.md 6.2 Ajakan survei
// [asumsi]): the survey invite of the home page. Made-up entries and an
// example number only.

const entry = (id: string, topic: PublicFaqEntry["topic"], question: string): PublicFaqEntry => ({
  id,
  topic,
  question,
  answer: `Jawaban ${question}`,
});
const SURVEY = entry("s1", "survei", "Survei uji?");
const URL = whatsappGeneralUrl("6281200000000", "Kost Contoh");

describe("pickSurveyEntry (R12.1)", () => {
  it("takes the first entry of the topic survei, or none", () => {
    expect(pickSurveyEntry(null)).toBeNull();
    expect(pickSurveyEntry([])).toBeNull();
    expect(pickSurveyEntry([entry("j", "jaminan", "Jaminan?")])).toBeNull();
    expect(pickSurveyEntry([entry("j", "jaminan", "Jaminan?"), SURVEY, entry("s2", "survei", "Lain?")])).toBe(SURVEY);
  });
});

describe("SurveyInvite (R12.1 to R12.4)", () => {
  it("renders nothing without a survey entry", () => {
    expect(renderToStaticMarkup(createElement(SurveyInvite, { entry: null, whatsappUrl: URL }))).toBe("");
  });

  it("takes its title and text from the entry, with the general WhatsApp link", () => {
    const html = renderToStaticMarkup(createElement(SurveyInvite, { entry: SURVEY, whatsappUrl: URL }));
    expect(html).toMatch(/^<section aria-labelledby="survey-invite-title" data-testid="survey-invite" class="on-primary [^"]*bg-primary/);
    expect(html).toContain(">Survei uji?</h2>");
    expect(html).toContain(">Jawaban Survei uji?</p>");
    expect(html).toContain(`href="${(URL ?? "").replace(/&/g, "&amp;")}"`);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Tanya pengelola</a>");
  });

  it("holds only its text without a WhatsApp number (R12.4)", () => {
    const html = renderToStaticMarkup(createElement(SurveyInvite, { entry: SURVEY, whatsappUrl: null }));
    expect(html).toContain("Survei uji?");
    expect(html).not.toContain("<a ");
  });

  it("is white with strong blue text below 1024 px and the yellow fill without an edge from 1024 px", () => {
    for (const name of ["min-h-12", "border-surface", "bg-surface", "text-primary-strong", "lg:bg-accent", "lg:text-ink", "lg:border-transparent"]) {
      expect(SURVEY_BUTTON_CLASS.split(" "), name).toContain(name);
    }
  });

  it("writes no survey schedule and no new WhatsApp message in the code (R12.2, R12.3)", () => {
    const source = stripComments(readFileSync(path.join(webRoot, "components", "catalog", "survey-invite.tsx"), "utf8"));
    expect(source).not.toMatch(/wa\.me|encodeURIComponent|text=|jam \d|pukul|Senin|Minggu/i);
    const page = stripComments(readFileSync(path.join(webRoot, "app", "(public)", "page.tsx"), "utf8"));
    expect(page).toContain("whatsappUrl={whatsappGeneralUrl(site.whatsappNumber, site.name)}");
  });
});
