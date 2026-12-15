import { headers } from "next/headers";
import { Suspense as Stream, type SuspenseProps } from "react";

function acceptsHtml(request: Pick<Headers, "get">) {
  return request.get("accept")?.includes("text/html") ?? false;
}

// A browser requesting an HTML document may have scripting turned off.
// React's late HTML fragments need script to replace the loading state,
// so wait for readable content in the document.
export async function isHtmlDocument() {
  return acceptsHtml(await headers());
}

export async function DocumentSuspense({ children, fallback }: SuspenseProps) {
  // A browser's fetch (including router.refresh after a save) must return
  // the same tree as its original document. Inserting a new Suspense parent
  // there would remount the form and lose its focus, edits and live status.
  // Clients requesting the generic stream keep independent loading views.
  const request = await headers();
  if (
    request.get("sec-fetch-dest") === "empty" ||
    request.get("accept")?.includes("text/x-component") ||
    acceptsHtml(request)
  ) return children;
  return <Stream fallback={fallback}>{children}</Stream>;
}
