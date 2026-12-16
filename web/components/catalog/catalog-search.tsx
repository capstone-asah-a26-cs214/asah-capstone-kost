"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowRightIcon, InfoIcon } from "@/components/ui/icons";
import { catalogSearchHref } from "@/lib/room-filter-url";
import {
  catalogQuerySchema, criteriaSchema, INVALID_QUERY, SEARCH_UNAVAILABLE, SEARCH_UNCLEAR,
} from "@/lib/schemas/catalog-search";
import { publicButtonClass } from "./public-button";
import searchIcon from "./search.svg";

const EXAMPLE_QUERY = "AC, kamar mandi dalam";
const noSubscription = () => () => {};

// Keep the ordinary GET form independent. The input deliberately has no
// name so the browser can never serialize free text into a navigation.
export function CatalogSearch() {
  const ready = useSyncExternalStore(noSubscription, () => true, () => false);
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  // The catalogue streams in separately from the floating chat button.
  // On narrow desktops the launcher drops its label beside the forms.
  useEffect(() => {
    const card = input.current?.closest("#catalog-search-card");
    if (!card || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      card.toggleAttribute("data-in-view", entry.isIntersecting);
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  function fillExample() {
    const field = input.current;
    if (!field) return;
    field.value = EXAMPLE_QUERY;
    setMessage("");
    field.focus();
  }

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
    <form onSubmit={search} aria-labelledby="catalog-query-title" aria-busy={pending} className="space-y-2.5">
      <h2 id="catalog-query-title" className="text-[18px] leading-[26px] font-semibold text-ink">
        Cari dengan kalimat
      </h2>
      <div className="flex items-center gap-2">
        <div className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-control-line px-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink">
          <span
            aria-hidden="true"
            className="hidden h-5 w-5 shrink-0 bg-contain bg-no-repeat md:block"
            style={{ backgroundImage: `url("${searchIcon.src}")` }}
          />
          <label className="sr-only" htmlFor="catalog-query">Kebutuhan kamar</label>
          <div className="relative min-w-0 flex-1">
            <input
              ref={input}
              id="catalog-query"
              type="search"
              autoComplete="off"
              placeholder="Mis. kamar AC di bawah 1 juta"
              aria-describedby="catalog-query-help"
              disabled={!ready || pending}
              onInput={() => setMessage("")}
              className="peer min-h-11 w-full text-base text-ink placeholder:text-transparent focus-visible:outline-none md:placeholder:text-ink-3"
            />
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 hidden items-center truncate text-base text-ink-3 max-md:peer-placeholder-shown:flex">
              <span>Mis. <span className="max-[22rem]:hidden">kamar </span>AC</span>
            </span>
          </div>
        </div>
        <button
          type="submit"
          disabled={!ready || pending}
          className={`${publicButtonClass({ variant: "outline" })} w-[74px] shrink-0 disabled:cursor-wait lg:w-32 lg:border-transparent lg:bg-primary lg:text-surface lg:hover:bg-primary-strong lg:hover:text-surface`}
        >
          Cari
        </button>
      </div>
      <div className="flex flex-col gap-2 text-[13px] leading-5 text-ink-2 md:flex-row md:items-center md:justify-between md:gap-5">
        <div className="flex flex-wrap items-center gap-2 md:shrink-0">
          <span>Coba</span>
          <button
            type="button"
            onClick={fillExample}
            disabled={!ready || pending}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary-soft px-3.5 font-medium text-primary-strong hover:underline max-[24rem]:px-2.5"
          >
            {EXAMPLE_QUERY}
            <ArrowRightIcon className="h-4 w-4 shrink-0 max-[24rem]:hidden" />
          </button>
        </div>
        <p id="catalog-query-help" className="md:text-right">
          {ready ? "Kalimat mengganti saringan. Jangan masukkan kontak pribadi." : "Gunakan saringan biasa selama pencarian belum siap."}
        </p>
      </div>
      <p role="status" className="text-sm text-ink-2 empty:hidden">{pending ? "Memahami pencarian…" : ""}</p>
      {message && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-unconfirmed-bg p-3 text-[13px] leading-5 text-unconfirmed-ink">
          <InfoIcon className="h-[18px] w-[18px] shrink-0" />
          {message}
        </p>
      )}
    </form>
  );
}
