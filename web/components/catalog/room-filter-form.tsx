import type { ComponentType } from "react";
import { BathIcon, ChevronDownIcon, CloseIcon, HousesIcon, SlidersIcon, SnowflakeIcon } from "@/components/ui/icons";
import {
  AC_FILTER_VALUES,
  activeRoomFilterChips,
  countActiveRoomFilters,
  FILTER_PARAMS,
  FLAG_ENABLED_VALUE,
  HOUSE_FILTER_VALUES,
  roomFilterQuery,
  type RoomFilter,
} from "@/lib/room-filter";
import { publicButtonClass } from "./public-button";

// Server-rendered GET filter form for the public catalogue / (spec room-filter
// R2.1–R2.3, R3.3, R5.1–R5.4; public-figma-v4 R7, design.md 6.2, Figma 24:33
// and 25:346). Pure Server Component: no "use client" and no JS handlers, so
// submission, the native selects, the phone <details>/<summary>, and the
// removable active chips all work via standard HTML GET navigation without
// JavaScript (R7.3).
//
// The "Cari kamar" card uses ordinary GET parameters (R7.1, R7.2):
// three native <select> rows (pendingin `ac`, rumah `rumah`, kamar mandi
// `kmd`) with a visible label, a decorative icon, and the `control-line`
// edge, and one checkbox `tersedia`. There is no room-type select and no
// Semua/Tersedia/AC/Non-AC chip row (K4, R7.6). An empty or unknown value is
// still ignored by parseRoomFilter (R7.4). On a phone the card folds into
// <details>, open by default while no filter is active (FV4, R7.8); its
// button is outlined there and at 768 px (Figma 73:620, no filled button on
// the first tablet screen), and blue from 1024 px, where it is the one filled
// button of the first screen (design.md 5 and 9.5 (g)). Active filters are soft chips
// (primary-soft, primary-strong text, 44 px), not blue fills, so the bottom
// bar keeps the only filled button of a phone screen (owner, 11 Dec 2026).

export const FILTER_FORM_TITLE = "Cari kamar";
export const APPLY_FILTER_LABEL = "Cari kamar";
export const CLEAR_FILTER_LABEL = "Reset";

const SUBMIT_CLASS = `${publicButtonClass({ variant: "outline" })} w-full md:w-auto lg:border-transparent lg:bg-primary lg:text-surface lg:hover:bg-primary-strong lg:hover:text-surface`;

type Option = { value: string; label: string };

type Props = {
  filter: RoomFilter;
  className?: string;
};

export function RoomFilterForm({ filter, className }: Props) {
  const activeCount = countActiveRoomFilters(filter);
  const active = activeCount > 0;
  const activeChips = activeRoomFilterChips(filter);
  const query = roomFilterQuery(filter);
  const acValue =
    filter.ac === true ? AC_FILTER_VALUES.yes : filter.ac === false ? AC_FILTER_VALUES.no : "";
  const houseValue =
    filter.house === "front"
      ? HOUSE_FILTER_VALUES.front
      : filter.house === "back"
        ? HOUSE_FILTER_VALUES.back
        : "";

  const mobileSummaryLabel = active ? `${FILTER_FORM_TITLE} · ${activeCount}` : FILTER_FORM_TITLE;

  return (
    <div className={className}>
      <details className="filter-details group" open={!active}>
        <summary
          data-testid="mobile-filter-toggle"
          className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl border border-control-line bg-surface px-4 text-[14px] leading-5 font-semibold text-ink transition-colors hover:border-primary md:hidden [&::-webkit-details-marker]:hidden"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersIcon className="h-4 w-4 shrink-0 text-primary-strong" />
            <span>{mobileSummaryLabel}</span>
          </span>
          <ChevronDownIcon className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>

        <form
          key={query}
          method="get"
          action="/"
          aria-label={FILTER_FORM_TITLE}
          data-testid="room-filter-form"
          className="mt-3 rounded-[20px] border border-card-line bg-surface p-4 shadow-card md:mt-0 md:grid md:grid-cols-3 md:items-center md:gap-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto]"
        >
          {/* public-figma-v4 Task 21 (owner, 11 December 2026): an h2, since
              the search card follows the banner H1 directly (Lighthouse
              heading-order). */}
          <h2 className="sr-only">{FILTER_FORM_TITLE}</h2>
          {filter.budget && (
            <>
              <input type="hidden" name={FILTER_PARAMS.budget} value={filter.budget.limit} />
              <input type="hidden" name={FILTER_PARAMS.operator} value={filter.budget.operator} />
            </>
          )}

          <div className="space-y-2.5 md:contents">
            <SelectRow
              id="filter-ac"
              name={FILTER_PARAMS.ac}
              label="Pendingin"
              Icon={SnowflakeIcon}
              value={acValue}
              options={[
                { value: "", label: "Semua" },
                { value: AC_FILTER_VALUES.yes, label: "AC" },
                { value: AC_FILTER_VALUES.no, label: "Non-AC" },
              ]}
            />
            <SelectRow
              id="filter-rumah"
              name={FILTER_PARAMS.house}
              label="Rumah"
              Icon={HousesIcon}
              value={houseValue}
              options={[
                { value: "", label: "Semua" },
                { value: HOUSE_FILTER_VALUES.front, label: "Rumah depan" },
                { value: HOUSE_FILTER_VALUES.back, label: "Rumah belakang" },
              ]}
            />
            <SelectRow
              id="filter-kmd"
              name={FILTER_PARAMS.privateBathroom}
              label="Kamar mandi"
              Icon={BathIcon}
              value={filter.privateBathroom ? FLAG_ENABLED_VALUE : filter.outsideBathroom ? "luar" : ""}
              options={[
                { value: "", label: "Semua" },
                { value: FLAG_ENABLED_VALUE, label: "Kamar mandi dalam" },
                { value: "luar", label: "Kamar mandi luar" },
              ]}
            />

            <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-control-line bg-surface px-3 text-[13px] leading-[18px] font-medium text-ink transition-colors hover:border-primary">
              <input
                type="checkbox"
                name={FILTER_PARAMS.availableOnly}
                value={FLAG_ENABLED_VALUE}
                defaultChecked={filter.availableOnly}
                className="h-5 w-5 shrink-0 accent-primary"
              />
              <span>Hanya yang tersedia</span>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 md:col-span-2 md:mt-0 md:justify-end lg:col-span-1 lg:flex-nowrap">
            {active && (
              /* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */
              <a href="/" className={publicButtonClass({ variant: "soft", size: "md" })}>
                {CLEAR_FILTER_LABEL}
              </a>
            )}
            <button type="submit" className={`${SUBMIT_CLASS} ${active ? "flex-1 md:flex-none" : ""}`}>
              {APPLY_FILTER_LABEL}
            </button>
          </div>
        </form>
      </details>

      {activeChips.length > 0 && (
        <div data-testid="active-filter-chips" className="mt-2.5 flex flex-wrap gap-2 md:hidden">
          {activeChips.map((chip) => (
            <a
              key={chip.key}
              href={chip.removeHref}
              data-testid={`filter-chip-${chip.key}`}
              aria-label={`Hapus saringan ${chip.label}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-[13px] leading-[18px] font-medium text-primary-strong hover:underline"
            >
              <span>{chip.label}</span>
              <CloseIcon className="h-3.5 w-3.5 shrink-0" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// One Figma select row: a 32 px icon box (decorative), the visible label
// above the native select, and a chevron. The row draws the `control-line`
// edge and shows the focus line of its select (R3.4, R7.4).
function SelectRow({
  id,
  name,
  label,
  Icon,
  value,
  options,
}: {
  id: string;
  name: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
  value: string;
  options: Option[];
}) {
  return (
    <div className="relative flex min-h-14 items-center gap-3 rounded-xl border border-control-line bg-surface pr-9 pl-3 transition-colors hover:border-primary has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-strong"
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <label htmlFor={id} className="pt-1.5 text-[12px] leading-4 font-medium text-ink-3">
          {label}
        </label>
        <select
          id={id}
          name={name}
          defaultValue={value}
          className="-mt-1 min-h-11 w-full cursor-pointer appearance-none truncate bg-transparent text-[13px] leading-[18px] font-medium text-ink focus-visible:outline-none"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </span>
      <ChevronDownIcon
        className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink-2"
      />
    </div>
  );
}
