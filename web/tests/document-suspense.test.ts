import { isValidElement, Suspense } from "react";
import { describe, expect, it, vi } from "vitest";
import { DocumentSuspense } from "@/components/ui/document-suspense";

const request = vi.hoisted(() => vi.fn<() => Promise<Headers>>());
vi.mock("next/headers", () => ({ headers: request }));

describe("DocumentSuspense", () => {
  const props = { children: "Isi halaman", fallback: "Memuat…" };

  it("does not depend on a late script to reveal content in HTML documents", async () => {
    request.mockResolvedValue(new Headers({ accept: "text/html,application/xhtml+xml,*/*;q=0.8" }));
    expect(await DocumentSuspense(props)).toBe(props.children);
  });

  it("keeps the same parent on a refresh so a mounted form retains its status", async () => {
    request.mockResolvedValue(new Headers({ accept: "*/*", "sec-fetch-dest": "empty" }));
    expect(await DocumentSuspense(props)).toBe(props.children);
    request.mockResolvedValue(new Headers({ accept: "text/x-component" }));
    expect(await DocumentSuspense(props)).toBe(props.children);
  });

  it.each(["*/*", ""])("preserves independent loading boundaries for %s", async (accept) => {
    request.mockResolvedValue(new Headers(accept ? { accept } : {}));
    const view = await DocumentSuspense(props);
    if (!isValidElement(view)) throw new Error("Expected a React boundary");
    expect(view.type).toBe(Suspense);
    expect(view.props).toMatchObject(props);
  });
});
