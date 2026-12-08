"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { createMaintenanceLogAction, updateMaintenanceStatusAction } from "@/app/pengelola/(panel)/actions";
import { Notice } from "@/components/rooms/notice";
import {
  fieldErrorClass,
  fieldHintClass,
  fieldLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
  textFieldClass,
} from "@/components/ui/form-styles";
import { callAction } from "@/lib/action-client";
import { formatWibCalendarDate } from "@/lib/business-indicators";
import { fieldMessages } from "@/lib/room-form";
import { toFieldErrors } from "@/lib/schemas/errors";
import {
  ALL_FILTER_VALUE,
  createMaintenanceLogSchema,
  MAINTENANCE_ADD_BUTTON_LABEL,
  MAINTENANCE_ADD_TITLE,
  MAINTENANCE_CATEGORY_OPTIONS,
  MAINTENANCE_CREATED_MESSAGE,
  MAINTENANCE_EMPTY_TEXT,
  MAINTENANCE_FILTER_BUTTON_LABEL,
  MAINTENANCE_FILTER_PARAMS,
  MAINTENANCE_INVALID_FILTER_MESSAGE,
  MAINTENANCE_NO_MATCH_TEXT,
  MAINTENANCE_NOTE_HINT,
  MAINTENANCE_ROUTE,
  MAINTENANCE_STATUS_BUTTON_LABEL,
  MAINTENANCE_STATUS_FILTER_OPTIONS,
  MAINTENANCE_STATUS_OPTIONS,
  MAINTENANCE_STATUS_SAVED_MESSAGE,
  maintenanceCategoryLabel,
  maintenanceLocationLabel,
  maintenanceStatusLabel,
  MAX_MAINTENANCE_NOTE_LENGTH,
  SHARED_FILTER_VALUE,
  SHARED_LOCATION,
  SHARED_LOCATION_LABEL,
  updateMaintenanceStatusSchema,
  type MaintenanceCategory,
  type MaintenanceFilter,
  type MaintenanceLog,
  type MaintenanceStatus,
} from "@/lib/schemas/maintenance-log";

// The maintenance notes of /pengelola/perawatan (spec maintenance-log R1 to
// R4). Mobile-first single column, touch targets of at least 44 px, no new
// colour tokens. The filter is a plain GET form, so the server filters.

const FIX_FIELDS_MESSAGE = "Ada isian catatan perawatan yang perlu diperbaiki. Lihat pesan di setiap kolom.";
const textareaClass =
  "min-h-24 w-full min-w-0 rounded-xl border border-control-line bg-surface p-3.5 text-base text-ink disabled:bg-page disabled:text-ink-3";
const CHIP_CLASS =
  "inline-flex items-center rounded-full border border-card-line bg-page px-2.5 py-1 text-xs font-bold text-ink-2";

const STATUS_CHIP_CLASS: Record<MaintenanceStatus, string> = {
  reported:
    "inline-flex items-center rounded-full border-[1.5px] border-dashed border-unconfirmed-line bg-unconfirmed-bg px-2.5 py-1 text-xs font-bold text-unconfirmed-ink",
  in_progress:
    "inline-flex items-center rounded-full border border-control-line bg-surface px-2.5 py-1 text-xs font-bold text-ink",
  done: "inline-flex items-center rounded-full bg-available-bg px-2.5 py-1 text-xs font-bold text-available-ink",
};

type FormValues = {
  location: string;
  category: MaintenanceCategory;
  note: string;
  reportedDay: string;
};

type BannerState = { tone: "success" | "error"; text: string } | null;

export function MaintenanceManager({
  logs,
  totalCount,
  roomCodes,
  filter,
  today,
}: {
  // Already filtered by the server.
  logs: readonly MaintenanceLog[];
  // All records read, before filtering.
  totalCount: number;
  roomCodes: readonly string[];
  filter: MaintenanceFilter;
  today: string;
}) {
  const router = useRouter();
  const emptyForm: FormValues = { location: SHARED_LOCATION, category: "electricity", note: "", reportedDay: today };
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);
  const inFlight = useRef(false);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const checked = createMaintenanceLogSchema.safeParse(form);
    if (!checked.success) {
      setFormErrors(fieldMessages(toFieldErrors(checked.error)));
      setBanner({ tone: "error", text: FIX_FIELDS_MESSAGE });
      return;
    }
    inFlight.current = true;
    setCreating(true);
    setFormErrors({});
    setBanner(null);
    const result = await callAction(createMaintenanceLogAction, checked.data);
    inFlight.current = false;
    setCreating(false);
    if (result.ok) {
      setForm({ ...emptyForm, location: form.location });
      setBanner({ tone: "success", text: MAINTENANCE_CREATED_MESSAGE });
      router.refresh();
      return;
    }
    setFormErrors(fieldMessages(result.error.details));
    setBanner({ tone: "error", text: result.error.message });
  }

  const filterLocationKnown =
    filter.location === ALL_FILTER_VALUE ||
    filter.location === SHARED_FILTER_VALUE ||
    roomCodes.includes(filter.location);

  return (
    <div className="space-y-6">
      {banner && <Notice tone={banner.tone}>{banner.text}</Notice>}

      <section aria-labelledby="add-maintenance-heading" className="rounded-2xl border border-card-line bg-surface p-4">
        <h2 id="add-maintenance-heading" className="text-lg font-extrabold text-ink">
          {MAINTENANCE_ADD_TITLE}
        </h2>
        <form
          onSubmit={handleCreate}
          noValidate
          aria-busy={creating}
          data-testid="maintenance-form"
          className="mt-4 space-y-4"
        >
          <div className="space-y-1">
            <label htmlFor="maintenance-location" className={fieldLabelClass}>
              Lokasi
            </label>
            <select
              id="maintenance-location"
              value={form.location}
              disabled={creating}
              onChange={(event) => setForm((cur) => ({ ...cur, location: event.target.value }))}
              className={textFieldClass}
            >
              <option value={SHARED_LOCATION}>{SHARED_LOCATION_LABEL}</option>
              {roomCodes.map((code) => (
                <option key={code} value={code}>
                  {maintenanceLocationLabel(code)}
                </option>
              ))}
            </select>
            {formErrors.location && <p className={fieldErrorClass}>{formErrors.location}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="maintenance-category" className={fieldLabelClass}>
              Kategori
            </label>
            <select
              id="maintenance-category"
              value={form.category}
              disabled={creating}
              onChange={(event) =>
                setForm((cur) => ({ ...cur, category: event.target.value as MaintenanceCategory }))
              }
              className={textFieldClass}
            >
              {MAINTENANCE_CATEGORY_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
            {formErrors.category && <p className={fieldErrorClass}>{formErrors.category}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="maintenance-note" className={fieldLabelClass}>
              Keterangan
            </label>
            <textarea
              id="maintenance-note"
              maxLength={MAX_MAINTENANCE_NOTE_LENGTH}
              value={form.note}
              disabled={creating}
              aria-describedby="maintenance-note-hint"
              onChange={(event) => setForm((cur) => ({ ...cur, note: event.target.value }))}
              placeholder="Contoh: Lampu kamar mandi mati."
              className={textareaClass}
            />
            <span id="maintenance-note-hint" className={fieldHintClass}>
              {MAINTENANCE_NOTE_HINT}
            </span>
            {formErrors.note && (
              <p data-testid="maintenance-note-error" className={fieldErrorClass}>
                {formErrors.note}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="maintenance-reported-day" className={fieldLabelClass}>
              Tanggal lapor
            </label>
            <input
              id="maintenance-reported-day"
              type="date"
              max={today}
              value={form.reportedDay}
              disabled={creating}
              onChange={(event) => setForm((cur) => ({ ...cur, reportedDay: event.target.value }))}
              className={textFieldClass}
            />
            {formErrors.reportedDay && <p className={fieldErrorClass}>{formErrors.reportedDay}</p>}
          </div>

          <button type="submit" disabled={creating} className={primaryButtonClass}>
            {creating ? "Menyimpan…" : MAINTENANCE_ADD_BUTTON_LABEL}
          </button>
        </form>
      </section>

      <section aria-labelledby="maintenance-list-heading" className="space-y-3">
        <h2 id="maintenance-list-heading" className="text-lg font-extrabold text-ink">
          Daftar catatan ({logs.length})
        </h2>

        <form
          method="get"
          action={MAINTENANCE_ROUTE}
          data-testid="maintenance-filter"
          className="grid grid-cols-1 gap-3 rounded-2xl border border-card-line bg-surface p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <div className="space-y-1">
            <label htmlFor="maintenance-filter-status" className={fieldLabelClass}>
              Status
            </label>
            <select
              id="maintenance-filter-status"
              name={MAINTENANCE_FILTER_PARAMS.status}
              defaultValue={filter.status}
              className={textFieldClass}
            >
              {MAINTENANCE_STATUS_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="maintenance-filter-location" className={fieldLabelClass}>
              Lokasi
            </label>
            <select
              id="maintenance-filter-location"
              name={MAINTENANCE_FILTER_PARAMS.location}
              defaultValue={filter.location}
              className={textFieldClass}
            >
              <option value={ALL_FILTER_VALUE}>Semua lokasi</option>
              <option value={SHARED_FILTER_VALUE}>{SHARED_LOCATION_LABEL}</option>
              {roomCodes.map((code) => (
                <option key={code} value={code}>
                  {maintenanceLocationLabel(code)}
                </option>
              ))}
              {!filterLocationKnown && <option value={filter.location}>{maintenanceLocationLabel(filter.location)}</option>}
            </select>
          </div>
          <button type="submit" className={secondaryButtonClass}>
            {MAINTENANCE_FILTER_BUTTON_LABEL}
          </button>
        </form>

        {filter.invalid && (
          <p role="note" data-testid="maintenance-invalid-filter" className="text-sm font-semibold text-error-ink">
            {MAINTENANCE_INVALID_FILTER_MESSAGE}
          </p>
        )}

        {logs.length === 0 ? (
          <p
            data-testid="maintenance-empty"
            className="rounded-2xl border border-card-line bg-surface p-4 text-sm text-ink-2"
          >
            {totalCount === 0 ? MAINTENANCE_EMPTY_TEXT : MAINTENANCE_NO_MATCH_TEXT}
          </p>
        ) : (
          <ul data-testid="maintenance-list" className="space-y-3">
            {logs.map((log) => (
              <MaintenanceItem
                key={log.id}
                log={log}
                today={today}
                onSaved={() => {
                  setBanner({ tone: "success", text: MAINTENANCE_STATUS_SAVED_MESSAGE });
                  router.refresh();
                }}
                onFailed={(text) => setBanner({ tone: "error", text })}
                inFlightRef={inFlight}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function MaintenanceItem({
  log,
  today,
  onSaved,
  onFailed,
  inFlightRef,
}: {
  log: MaintenanceLog;
  today: string;
  onSaved: () => void;
  onFailed: (text: string) => void;
  // One save at a time across the whole list.
  inFlightRef: RefObject<boolean>;
}) {
  const [status, setStatus] = useState<MaintenanceStatus>(log.status);
  const [doneDay, setDoneDay] = useState<string>(log.doneDay ?? today);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current) return;
    const payload = { id: log.id, status, doneDay: status === "done" ? doneDay : null };
    const checked = updateMaintenanceStatusSchema.safeParse(payload);
    if (!checked.success) {
      setError(fieldMessages(toFieldErrors(checked.error)).doneDay ?? FIX_FIELDS_MESSAGE);
      return;
    }
    if (status === "done" && doneDay < log.reportedDay) {
      setError("Tanggal selesai tidak boleh lebih awal dari tanggal lapor.");
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    setError(null);
    const result = await callAction(updateMaintenanceStatusAction, payload);
    inFlightRef.current = false;
    setBusy(false);
    if (result.ok) {
      onSaved();
      return;
    }
    const fieldError = fieldMessages(result.error.details).doneDay;
    setError(fieldError ?? result.error.message);
    onFailed(result.error.message);
  }

  return (
    <li
      data-testid="maintenance-item"
      data-id={log.id}
      data-status={log.status}
      data-location={log.location}
      className="space-y-3 rounded-2xl border border-card-line bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base font-bold text-ink">{maintenanceLocationLabel(log.location)}</p>
        <div className="flex flex-wrap gap-2">
          <span className={CHIP_CLASS}>{maintenanceCategoryLabel(log.category)}</span>
          <span data-testid="maintenance-status" className={STATUS_CHIP_CLASS[log.status]}>
            {maintenanceStatusLabel(log.status)}
          </span>
        </div>
      </div>
      <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-ink">{log.note}</p>
      <p className="text-xs text-ink-3">
        Dilaporkan {formatWibCalendarDate(log.reportedDay)}
        {log.doneDay ? ` · Selesai ${formatWibCalendarDate(log.doneDay)}` : ""}
      </p>

      <form onSubmit={handleSave} noValidate aria-busy={busy} className="space-y-3">
        <div className="space-y-1">
          <label htmlFor={`maintenance-status-${log.id}`} className={fieldLabelClass}>
            Ubah status
          </label>
          <select
            id={`maintenance-status-${log.id}`}
            value={status}
            disabled={busy}
            onChange={(event) => setStatus(event.target.value as MaintenanceStatus)}
            className={textFieldClass}
          >
            {MAINTENANCE_STATUS_OPTIONS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        {status === "done" && (
          <div className="space-y-1">
            <label htmlFor={`maintenance-done-${log.id}`} className={fieldLabelClass}>
              Tanggal selesai
            </label>
            <input
              id={`maintenance-done-${log.id}`}
              type="date"
              min={log.reportedDay}
              max={today}
              value={doneDay}
              disabled={busy}
              onChange={(event) => setDoneDay(event.target.value)}
              className={textFieldClass}
            />
          </div>
        )}
        {error && (
          <p role="alert" className={fieldErrorClass}>
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={secondaryButtonClass}>
          {busy ? "Menyimpan…" : MAINTENANCE_STATUS_BUTTON_LABEL}
        </button>
      </form>
    </li>
  );
}
