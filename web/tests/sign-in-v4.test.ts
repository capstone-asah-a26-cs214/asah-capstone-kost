import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PasswordResetFields, RESET_BUTTON_LABEL } from "@/components/sign-in/password-reset-fields";
import { SIGN_IN_BUTTON_LABEL, SIGN_IN_SUBMIT_CLASS, SignInFields } from "@/components/sign-in/sign-in-fields";
import { buttonClass } from "@/components/ui/button-class";
import { textButtonClass } from "@/components/ui/form-styles";
import { PANEL_NAME_LABEL } from "@/lib/panel-nav";

// panel-figma-v4 Task 5 (R6.1, R6.5; design 6.6): the sign-in page in the v4
// look. The behaviour is tested by e2e/sign-in.spec.ts, unchanged.

const root = path.resolve(__dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const noop = () => undefined;

describe("the v4 sign-in card", () => {
  it("gives Masuk and Kirim tautan atur ulang the Biru Besar button, full width and grey while disabled (R6.1)", () => {
    expect(SIGN_IN_SUBMIT_CLASS.startsWith(buttonClass({ variant: "primary", size: "lg" }))).toBe(true);
    expect(SIGN_IN_SUBMIT_CLASS).toContain("w-full");
    expect(SIGN_IN_SUBMIT_CLASS).toContain("disabled:bg-ink-3");

    const signIn = renderToStaticMarkup(
      createElement(SignInFields, {
        ready: true,
        busy: false,
        email: "",
        password: "",
        onEmailChange: noop,
        onPasswordChange: noop,
        onSubmit: noop,
        fieldErrors: {},
        message: null,
      }),
    );
    expect(signIn).toContain(`class="${SIGN_IN_SUBMIT_CLASS}">${SIGN_IN_BUTTON_LABEL}</button>`);
    // One filled button in the form.
    expect(signIn.match(/bg-primary /g)).toHaveLength(1);

    const reset = renderToStaticMarkup(
      createElement(PasswordResetFields, {
        ready: true,
        busy: false,
        email: "",
        onEmailChange: noop,
        onSubmit: noop,
        onBack: noop,
        fieldError: null,
        success: null,
        failure: null,
      }),
    );
    expect(reset).toContain(`class="${SIGN_IN_SUBMIT_CLASS}">${RESET_BUTTON_LABEL}</button>`);
    expect(reset).toContain(`class="${textButtonClass}">Kembali ke masuk</button>`);
    expect(reset.match(/bg-primary /g)).toHaveLength(1);
  });

  it("puts the logo, the kost name, and Panel pengelola in the card, and no panel navigation (R6.1, R6.5)", () => {
    const page = read("app/pengelola/masuk/page.tsx");
    expect(PANEL_NAME_LABEL).toBe("Panel pengelola");
    expect(page).toContain("{PANEL_NAME_LABEL}");
    expect(page).toContain("{KOST_NAME}");
    expect(page).toContain('aria-hidden="true" className="flex h-12 w-12');
    expect(page).not.toMatch(/PanelNav|components\/panel\/panel-nav/);
    // The note and the catalogue link stay outside Suspense (admin-auth R1.10).
    expect(page.indexOf("{MANAGER_ONLY_NOTE}")).toBeGreaterThan(page.indexOf("</Suspense>"));
    expect(page).toContain("<noscript>");
  });
});
