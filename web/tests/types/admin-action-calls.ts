// Type checks of how a panel action may be called (9.19). This file is never
// run; tests/admin-action-types.test.ts compiles it and expects no errors,
// and `tsc --noEmit` checks it as well. Each `@ts-expect-error` line must
// stay an error: if the rule breaks so that the line compiles, TypeScript
// reports the unused directive and the test fails.

import { z } from "zod";
import { signOut } from "@/app/pengelola/(panel)/actions";
import { adminAction } from "@/lib/server/admin-action";

const nothingToRevalidate = () => {};

const withoutInput = adminAction(z.unknown(), async () => "selesai", nothingToRevalidate);
const optionalInput = adminAction(z.string().optional(), async (input) => input ?? "", nothingToRevalidate);
const withInput = adminAction(z.object({ code: z.string() }), async (input) => input.code, nothingToRevalidate);

export async function callsThatCompile(form: FormData): Promise<void> {
  // An action without input is called without an argument (owner, 20 November 2026).
  await signOut();
  await withoutInput();
  await optionalInput();
  // A form still passes its FormData, and the input type stays unknown.
  await signOut(form);
  await withoutInput({ apa: "saja" });
  await withInput({ code: "A-01" });
  await withInput("tidak dicek tipe; skema yang memeriksa saat berjalan");
}

export async function callsThatMustNotCompile(): Promise<void> {
  // @ts-expect-error An action that needs input must be given an argument.
  await withInput();
}
