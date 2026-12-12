import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// The parts call the panel's Server Actions and the App Router; a server
// render needs neither, so both are stood in for here.
vi.mock("@/app/pengelola/(panel)/actions", () => ({ setRoomStatusAction: vi.fn(), updateRoomAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
import { RoomEditStatus, SAVE_DATE_LABEL, STATUS_STILL_RIGHT_LABEL } from "@/components/rooms/room-edit-status";
import { VerificationControl } from "@/components/rooms/verification-control";
import { outlineToneClass } from "@/components/ui/form-styles";
import { AVAILABLE_FROM_FIELD_LABEL } from "@/lib/available-from";
import type { RoomStatus } from "@/lib/schemas/room";

// panel-figma-v4 Task 11 (R13.2 to R13.4, R13.6, R13.13, K15, Q4, Q5;
// [turunan PF25]): the status card and the verification segment of the edit
// page, read from the server render (no DOM; the markup is read as text).
// Before hydration every control is disabled (no JavaScript, R11.13).

function status(value: RoomStatus, availableFrom: string | null = null): string {
  return renderToStaticMarkup(
    createElement(RoomEditStatus, {
      code: "CONTOH-01",
      status: value,
      statusTime: "3 Desember 2026 10.20 WIB",
      availableFrom,
      minDate: "2026-12-12",
      maxDate: "2027-06-12",
    }),
  );
}

const radios = (html: string) => Array.from(html.matchAll(/<button[^>]*role="radio"[^>]*>/g), (match) => match[0]);

describe("the status card of the edit page", () => {
  it("is the segment of the room list, with the stored status chosen and every option disabled before hydration", () => {
    const html = status("available");
    expect(html).toContain('role="radiogroup" aria-label="Status kamar CONTOH-01"');
    const options = radios(html);
    expect(options).toHaveLength(3);
    for (const option of options) expect(option).toContain("disabled");
    expect(options.filter((option) => option.includes('aria-checked="true"'))).toHaveLength(1);
    expect(options.find((option) => option.includes('aria-checked="true"'))).toContain('data-status="available"');
    expect(html).toMatch(/data-testid="status-time"[^>]*>Diperbarui 3 Desember 2026 10.20 WIB</);
  });

  it('has the outlined "Status masih benar" button, 44 px, below the segment, disabled before hydration (K15)', () => {
    const html = status("available");
    const button = html.match(new RegExp(`<button[^>]*>${STATUS_STILL_RIGHT_LABEL}</button>`))?.[0] ?? "";
    expect(button).toContain('type="button"');
    expect(button).toContain("min-h-11");
    // The v4 outline (K18): blue edge and text on white, never a filled button.
    expect(button).toContain(outlineToneClass);
    expect(button).not.toMatch(/(^|[\s"])bg-primary[\s"]/);
    expect(button).toContain("disabled");
    expect(html.indexOf('role="radiogroup"')).toBeLessThan(html.indexOf(STATUS_STILL_RIGHT_LABEL));
  });

  it("shows the date and its own outlined save button only for an occupied room (Q4)", () => {
    for (const value of ["available", "unconfirmed"] as const) {
      const html = status(value);
      expect(html, value).not.toContain(AVAILABLE_FROM_FIELD_LABEL);
      expect(html, value).not.toContain(SAVE_DATE_LABEL);
      expect(html, value).not.toContain('type="date"');
    }
    const html = status("occupied", "2027-01-12");
    expect(html).toContain(AVAILABLE_FROM_FIELD_LABEL);
    const field = html.match(/<input[^>]*type="date"[^>]*>/)?.[0] ?? "";
    for (const attribute of ['value="2027-01-12"', 'min="2026-12-12"', 'max="2027-06-12"']) {
      expect(field).toContain(attribute);
    }
    expect(html).toMatch(/data-testid="stored-available-from"[^>]*>Tersedia mulai 12 Januari 2027</);
    const save = html.match(new RegExp(`<button[^>]*>${SAVE_DATE_LABEL}</button>`))?.[0] ?? "";
    expect(save).toContain('type="submit"');
    expect(save).toContain(outlineToneClass);
    expect(save).not.toMatch(/(^|[\s"])bg-primary[\s"]/);
    expect(html).toContain('aria-label="Tanggal tersedia"');
  });
});

describe("the verification segment of the edit page (R13.6, Q5)", () => {
  const html = (value: "draft" | "verified") =>
    renderToStaticMarkup(
      createElement(VerificationControl, {
        code: "CONTOH-01",
        verificationStatus: value,
        dataSource: "manager",
        statusSource: "manager",
      }),
    );

  it("is a radiogroup of Draf and Terverifikasi, 44 px each, disabled before hydration", () => {
    const markup = html("draft");
    expect(markup).toContain('role="radiogroup" aria-label="Verifikasi kamar CONTOH-01"');
    const options = radios(markup);
    expect(options).toHaveLength(2);
    for (const option of options) {
      expect(option).toContain("min-h-11");
      expect(option).toContain("disabled");
    }
    expect(markup).toMatch(/data-verification="draft" aria-checked="true"/);
    expect(markup).toMatch(/data-verification="verified" aria-checked="false"/);
    expect(markup).not.toContain("Tandai terverifikasi");
  });

  it('marks the chosen option "Lembut" with a check icon, never a blue fill', () => {
    const chosen = radios(html("verified")).find((option) => option.includes('aria-checked="true"')) ?? "";
    expect(chosen).toContain('data-verification="verified"');
    expect(chosen).toContain("bg-primary-soft");
    expect(chosen).toContain("border-primary-strong");
    expect(chosen).not.toMatch(/bg-primary(\s|")/);
    expect(html("verified")).toMatch(/aria-checked="true"[^>]*>(<svg[^>]*data-icon="check")/);
  });
});
