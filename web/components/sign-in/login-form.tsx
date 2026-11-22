"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { signInAndExchange } from "@/lib/firebase-client";
import { signInSchema } from "@/lib/schemas/sign-in";
import type { SignInClientConfig } from "@/lib/server/sign-in-config";
import { SIGN_IN_FAILED_MESSAGE } from "@/lib/sign-in-messages";
import { SignInFields, type SignInFieldErrors } from "./sign-in-fields";

// The sign-in form of /pengelola/masuk (spec admin-auth R2, design
// "Komponen"). The only module that imports lib/firebase-client, so the
// Firebase SDK is bundled for this page only (project-foundation 1.8, R1.9).
//
// States: idle, submitting, failed. While submitting the button is disabled
// and a second submit is ignored (R2.2). After a failure the email stays and
// the password is emptied (A7). Nothing the manager types is logged, put in
// a URL, or stored in the browser (R2.10, R2.11).

type Status = "idle" | "submitting" | "failed";

const noSubscription = () => () => {};

export function LoginForm({ config }: { config: SignInClientConfig }) {
  // false in the HTML from the server; true once React runs in the browser.
  const ready = useSyncExternalStore(noSubscription, () => true, () => false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<SignInFieldErrors>({});
  const busyRef = useRef(false);

  async function submit() {
    if (busyRef.current) return;
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: SignInFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === "email" || field === "password") && !errors[field]) errors[field] = issue.message;
      }
      setFieldErrors(errors);
      setMessage(null);
      setStatus("failed");
      return;
    }

    busyRef.current = true;
    setFieldErrors({});
    setMessage(null);
    setStatus("submitting");
    let failure: { message: string; field?: "email" | "password" } | null;
    try {
      const outcome = await signInAndExchange(config, parsed.data.email, parsed.data.password);
      failure = outcome.ok ? null : outcome;
    } catch {
      // For example kost-web itself could not be reached for the exchange.
      failure = { message: SIGN_IN_FAILED_MESSAGE };
    }
    if (failure === null) return; // The browser is on its way to the panel.

    busyRef.current = false;
    setPassword("");
    setStatus("failed");
    if (failure.field) setFieldErrors({ [failure.field]: failure.message });
    setMessage(failure.message);
  }

  return (
    <SignInFields
      ready={ready}
      busy={status === "submitting"}
      email={email}
      password={password}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onSubmit={submit}
      fieldErrors={fieldErrors}
      message={message}
    />
  );
}
