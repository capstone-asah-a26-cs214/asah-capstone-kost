"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { catalogSearchHref } from "@/lib/room-filter";
import {
  catalogQuerySchema, criteriaSchema, INVALID_QUERY, MAX_QUERY_CHARS, SEARCH_UNAVAILABLE, SEARCH_UNCLEAR,
} from "@/lib/schemas/catalog-search";
import { publicButtonClass } from "./public-button";

const noSubscription = () => () => {};

// Keep the ordinary GET form independent. The input deliberately has no
// name so the browser can never serialize free text into a navigation.
export function CatalogSearch() {
  const ready = useSyncExternalStore(noSubscription, () => true, () => false);
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const query = catalogQuerySchema.safeParse({ query: input.current?.value });
    if (!query.success) {
      setMessage(INVALID_QUERY);
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/parse-room-query", {
        method: "POST", credentials: "omit", redirect: "error", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(query.data),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        setMessage(response.status === 422 ? INVALID_QUERY : SEARCH_UNAVAILABLE);
        return;
      }
      const body = await response.json();
      const criteria = criteriaSchema.safeParse(body?.data);
      if (!criteria.success) {
        setMessage(SEARCH_UNAVAILABLE);
        return;
      }
      const href = catalogSearchHref(criteria.data);
      if (!href) {
        setMessage(SEARCH_UNCLEAR);
        return;
      }
      if (input.current) input.current.value = "";
      window.location.assign(href);
    } catch {
      setMessage(SEARCH_UNAVAILABLE);
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="group rounded-2xl border border-card-line bg-surface px-4 text-sm md:col-span-2 lg:col-span-12">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-primary-strong">Cari dengan kalimat</summary>
      <form onSubmit={search} className="hidden space-y-2 pb-4 group-open:block" aria-busy={pending}>
        <label className="block font-semibold text-ink" htmlFor="catalog-query">Kebutuhan kamar</label>
        <p id="catalog-query-help" className="text-ink-2">
          Coba “kamar tersedia, toilet dalam di bawah 1 juta”. Pencarian ini mengganti saringan.
          Jangan masukkan kontak pribadi.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            ref={input} id="catalog-query" type="search" autoComplete="off" maxLength={MAX_QUERY_CHARS}
            aria-describedby="catalog-query-help" disabled={!ready || pending}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-control-line px-3 text-base text-ink"
          />
          <button type="submit" disabled={!ready || pending} className={publicButtonClass({ variant: "outline" })}>
            {pending ? "Memahami pencarian…" : "Terapkan kalimat"}
          </button>
        </div>
        {!ready && <p className="text-ink-2">Gunakan saringan biasa selama pencarian belum siap.</p>}
        {message && <p role="alert" className="font-medium text-ink">{message}</p>}
      </form>
    </details>
  );
}
