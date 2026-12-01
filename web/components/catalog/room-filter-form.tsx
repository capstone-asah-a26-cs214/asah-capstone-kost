import { ChevronDownIcon, CloseIcon, SlidersIcon } from "@/components/ui/icons";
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

// Server-rendered GET filter form for the public catalogue / (spec room-filter
// R2.1–R2.3, R3.3, R5.1–R5.4; responsive-public R2, RP9). Pure Server
// Component: no "use client" and no JS handlers, so submission, segmented
// radios, mobile <details>/<summary>, and removable active chips all work via
// standard HTML GET navigation without JavaScript.

export const FILTER_FORM_TITLE = "Saring kamar";
export const APPLY_FILTER_LABEL = "Terapkan";
export const CLEAR_FILTER_LABEL = "Reset";

const SEGMENT_LABEL_CLASS =
  "relative flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-control-line bg-surface px-2 text-center text-[13px] font-semibold text-ink transition-colors hover:border-ink has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent";

const CHECKBOX_LABEL_CLASS =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-control-line bg-surface px-3 py-2 text-sm text-ink transition-colors hover:border-ink";

type Props = {
  filter: RoomFilter;
  resultCountText?: string;
  className?: string;
};

export function RoomFilterForm({ filter, resultCountText, className }: Props) {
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

  const mobileSummaryLabel = activeCount > 0 ? `Saring · ${activeCount}` : "Saring";

  return (
    <div className={className}>
      <details className="filter-details group">
        <summary
          data-testid="mobile-filter-toggle"
          className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl border border-control-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink md:hidden [&::-webkit-details-marker]:hidden"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersIcon className="h-4 w-4 shrink-0 text-accent" />
            <span>{mobileSummaryLabel}</span>
          </span>
          <ChevronDownIcon className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
        </summary>

        <form
          key={query}
          method="get"
          action="/"
          aria-label={FILTER_FORM_TITLE}
          data-testid="room-filter-form"
          className="mt-3 space-y-4 rounded-2xl border border-card-line bg-surface p-4 md:mt-0"
        >
          <h3 className="text-sm font-extrabold text-ink">{FILTER_FORM_TITLE}</h3>

          <div className="space-y-3.5 md:grid md:grid-cols-2 md:gap-4 md:space-y-0 lg:flex lg:flex-col lg:gap-3.5">
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-semibold text-ink-2">Pendingin</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: "", label: "Semua" },
                  { value: AC_FILTER_VALUES.yes, label: "AC" },
                  { value: AC_FILTER_VALUES.no, label: "Non-AC" },
                ].map((option) => (
                  <label key={option.label} className={SEGMENT_LABEL_CLASS}>
                    <input
                      type="radio"
                      name={FILTER_PARAMS.ac}
                      value={option.value}
                      defaultChecked={acValue === option.value}
                      className="sr-only"
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-1.5">
              <legend className="text-xs font-semibold text-ink-2">Rumah</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: "", label: "Semua" },
                  { value: HOUSE_FILTER_VALUES.front, label: "Depan" },
                  { value: HOUSE_FILTER_VALUES.back, label: "Belakang" },
                ].map((option) => (
                  <label key={option.label} className={SEGMENT_LABEL_CLASS}>
                    <input
                      type="radio"
                      name={FILTER_PARAMS.house}
                      value={option.value}
                      defaultChecked={houseValue === option.value}
                      className="sr-only"
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-2 md:col-span-2 md:grid md:grid-cols-2 md:gap-3 md:space-y-0 lg:flex lg:flex-col lg:gap-2">
              <label className={CHECKBOX_LABEL_CLASS}>
                <input
                  type="checkbox"
                  name={FILTER_PARAMS.privateBathroom}
                  value={FLAG_ENABLED_VALUE}
                  defaultChecked={filter.privateBathroom}
                  className="h-5 w-5 shrink-0 accent-accent"
                />
                <span>Kamar mandi dalam</span>
              </label>

              <label className={CHECKBOX_LABEL_CLASS}>
                <input
                  type="checkbox"
                  name={FILTER_PARAMS.availableOnly}
                  value={FLAG_ENABLED_VALUE}
                  defaultChecked={filter.availableOnly}
                  className="h-5 w-5 shrink-0 accent-accent"
                />
                <span>Hanya yang tersedia</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-card-line pt-3 md:justify-between lg:flex-col lg:items-stretch lg:border-t-0 lg:pt-1">
            {resultCountText && (
              <p className="hidden text-sm font-medium text-ink-2 md:block lg:hidden">
                {resultCountText}
              </p>
            )}
            <div className="flex w-full flex-wrap items-center gap-2 md:w-auto lg:w-full lg:flex-col lg:items-stretch">
              {active && (
                /* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */
                <a
                  href="/"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink md:order-1 lg:order-2 lg:w-full"
                >
                  {CLEAR_FILTER_LABEL}
                </a>
              )}
              <button
                type="submit"
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-accent px-5 text-sm font-bold text-surface transition-colors hover:bg-accent-hover md:order-2 md:flex-none lg:order-1 lg:w-full"
              >
                {APPLY_FILTER_LABEL}
              </button>
            </div>
          </div>
        </form>
      </details>

      {activeChips.length > 0 && (
        <div
          data-testid="active-filter-chips"
          className="mt-2.5 flex flex-wrap gap-2 md:hidden"
        >
          {activeChips.map((chip) => (
            <a
              key={chip.key}
              href={chip.removeHref}
              data-testid={`filter-chip-${chip.key}`}
              aria-label={`Hapus saringan ${chip.label}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-control-line bg-surface px-3.5 text-sm font-semibold text-ink transition-colors hover:border-ink"
            >
              <span>{chip.label}</span>
              <CloseIcon className="h-3.5 w-3.5 shrink-0 text-ink-2" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
