import {
  AC_FILTER_VALUES,
  FILTER_PARAMS,
  FLAG_ENABLED_VALUE,
  HOUSE_FILTER_VALUES,
  hasActiveRoomFilter,
  roomFilterQuery,
  type RoomFilter,
} from "@/lib/room-filter";

// Server-rendered GET filter form for the public catalogue / (spec room-filter
// R2.1–R2.3, R3.3, R5.1–R5.4; F6). Pure Server Component: no "use client" and
// no JS handlers, so submission works via standard HTML GET navigation.

export const FILTER_FORM_TITLE = "Saring kamar";
export const APPLY_FILTER_LABEL = "Terapkan";
export const CLEAR_FILTER_LABEL = "Hapus saringan";

export function RoomFilterForm({ filter }: { filter: RoomFilter }) {
  const active = hasActiveRoomFilter(filter);
  const query = roomFilterQuery(filter);
  const acValue =
    filter.ac === true ? AC_FILTER_VALUES.yes : filter.ac === false ? AC_FILTER_VALUES.no : "";
  const houseValue =
    filter.house === "front"
      ? HOUSE_FILTER_VALUES.front
      : filter.house === "back"
        ? HOUSE_FILTER_VALUES.back
        : "";

  return (
    <form
      key={query}
      method="get"
      action="/"
      aria-label={FILTER_FORM_TITLE}
      data-testid="room-filter-form"
      className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 md:p-3.5 lg:p-4"
    >
      <h3 className="text-sm font-bold text-ink">{FILTER_FORM_TITLE}</h3>

      <div className="space-y-3 md:flex md:flex-wrap md:items-end md:gap-2 md:space-y-0 lg:gap-3">
        <div className="grid grid-cols-2 gap-3 md:flex md:items-end md:gap-2 lg:gap-3">
          <div className="space-y-1 md:w-[96px] lg:w-36">
            <label htmlFor="filter-ac" className="block text-xs font-semibold text-ink-2">
              AC
            </label>
            <select
              id="filter-ac"
              name={FILTER_PARAMS.ac}
              defaultValue={acValue}
              className="min-h-11 w-full rounded-xl border border-control-line bg-surface px-2 text-sm text-ink transition-colors hover:border-ink md:text-[13px] lg:px-3 lg:text-sm"
            >
              <option value="">Semua</option>
              <option value={AC_FILTER_VALUES.yes}>AC</option>
              <option value={AC_FILTER_VALUES.no}>Tanpa AC</option>
            </select>
          </div>

          <div className="space-y-1 md:w-[98px] lg:w-36">
            <label htmlFor="filter-rumah" className="block text-xs font-semibold text-ink-2">
              Rumah
            </label>
            <select
              id="filter-rumah"
              name={FILTER_PARAMS.house}
              defaultValue={houseValue}
              className="min-h-11 w-full rounded-xl border border-control-line bg-surface px-2 text-sm text-ink transition-colors hover:border-ink md:text-[13px] lg:px-3 lg:text-sm"
            >
              <option value="">Semua</option>
              <option value={HOUSE_FILTER_VALUES.front}>Depan</option>
              <option value={HOUSE_FILTER_VALUES.back}>Belakang</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 md:flex md:flex-wrap md:items-center md:gap-2 md:space-y-0 lg:gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-control-line bg-surface px-3 py-2 text-sm text-ink transition-colors hover:border-ink md:gap-1.5 md:px-2.5 md:text-[13px] md:whitespace-nowrap lg:gap-2.5 lg:px-3 lg:text-sm">
            <input
              type="checkbox"
              name={FILTER_PARAMS.privateBathroom}
              value={FLAG_ENABLED_VALUE}
              defaultChecked={filter.privateBathroom}
              className="h-5 w-5 shrink-0 accent-accent md:h-4 md:w-4 lg:h-5 lg:w-5"
            />
            <span>Kamar mandi dalam</span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-control-line bg-surface px-3 py-2 text-sm text-ink transition-colors hover:border-ink md:gap-1.5 md:px-2.5 md:text-[13px] md:whitespace-nowrap lg:gap-2.5 lg:px-3 lg:text-sm">
            <input
              type="checkbox"
              name={FILTER_PARAMS.availableOnly}
              value={FLAG_ENABLED_VALUE}
              defaultChecked={filter.availableOnly}
              className="h-5 w-5 shrink-0 accent-accent md:h-4 md:w-4 lg:h-5 lg:w-5"
            />
            <span>Hanya yang tersedia</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:ml-auto lg:gap-3">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-surface transition-colors hover:bg-accent-hover md:px-3.5 lg:px-5"
          >
            {APPLY_FILTER_LABEL}
          </button>
          {active && (
            /* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */
            <a
              href="/"
              className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink"
            >
              {CLEAR_FILTER_LABEL}
            </a>
          )}
        </div>
      </div>
    </form>
  );
}
