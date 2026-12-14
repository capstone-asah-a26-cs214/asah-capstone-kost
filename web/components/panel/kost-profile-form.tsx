"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { saveKostProfileAction } from "@/app/pengelola/(panel)/actions";
import { Notice } from "@/components/rooms/notice";
import {
  choiceRowClass,
  fieldLabelClass,
  narrowChoiceRowClass,
  primaryButtonClass,
  textFieldClass,
} from "@/components/ui/form-styles";
import { callAction } from "@/lib/action-client";
import { formatWibCalendarDate } from "@/lib/business-indicators";
import { firstComparisonDay } from "@/lib/promotion-channel-insights";
import { formatWibDateTime } from "@/lib/room-format";
import { fieldMessages } from "@/lib/room-form";
import { toFieldErrors } from "@/lib/schemas/errors";
import {
  formValuesFromKostProfile,
  KOST_CAMPUS_OPTIONS,
  KOST_ELECTRICITY_OPTIONS,
  KOST_GENDER_OPTIONS,
  KOST_PROFILE_FACILITY_OPTIONS,
  KOST_PROFILE_SAVE_LABEL,
  KOST_PROFILE_SAVED_MESSAGE,
  kostProfileInputFromForm,
  kostProfileSchema,
  OFFICIAL_DATA_FROM_INVALID_MESSAGE,
  OFFICIAL_DATA_FROM_LABEL,
  type KostCampus,
  type KostProfileFacilityKey,
  type KostProfileFormValues,
  type StoredKostProfile,
} from "@/lib/schemas/kost-profile";

const FIX_FIELDS_MESSAGE = "Ada isian profil kost yang perlu diperbaiki. Lihat pesan di setiap kolom.";
const inputClass = `mt-1 ${textFieldClass}`;

type Status = "idle" | "saving" | "saved" | "failed";

export function KostProfileForm({ initial, today }: { initial: StoredKostProfile | null; today: string }) {
  const router = useRouter();
  const campusId = useId();
  const distId = useId();
  const officialId = useId();
  const [values, setValues] = useState<KostProfileFormValues>(() => formValuesFromKostProfile(initial));
  const [updatedAt, setUpdatedAt] = useState<string | null>(initial?.updatedAt ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const saving = useRef(false);

  const change = (update: Partial<KostProfileFormValues>) =>
    setValues((current) => ({ ...current, ...update }));

  function toggleFacility(key: KostProfileFacilityKey) {
    setValues((current) => {
      const exists = current.sharedFacilities.includes(key);
      return {
        ...current,
        sharedFacilities: exists
          ? current.sharedFacilities.filter((item) => item !== key)
          : [...current.sharedFacilities, key],
      };
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const dateField = event.currentTarget.elements.namedItem("officialDataFrom");
    if (dateField instanceof HTMLInputElement && dateField.validity.badInput) {
      setErrors({ officialDataFrom: OFFICIAL_DATA_FROM_INVALID_MESSAGE });
      setStatus("failed");
      setMessage(FIX_FIELDS_MESSAGE);
      return;
    }
    const payload = kostProfileInputFromForm(values);
    const checked = kostProfileSchema.safeParse(payload);
    if (!checked.success) {
      setErrors(fieldMessages(toFieldErrors(checked.error)));
      setStatus("failed");
      setMessage(FIX_FIELDS_MESSAGE);
      return;
    }
    saving.current = true;
    setStatus("saving");
    setMessage("");
    setErrors({});
    const result = await callAction(saveKostProfileAction, payload);
    saving.current = false;
    if (result.ok) {
      setUpdatedAt(result.data.updatedAt);
      setValues(formValuesFromKostProfile(result.data));
      setStatus("saved");
      setMessage(KOST_PROFILE_SAVED_MESSAGE);
      router.refresh();
      return;
    }
    setStatus("failed");
    setErrors(fieldMessages(result.error.details));
    setMessage(result.error.message);
  }

  const busy = status === "saving";
  const formattedUpdatedAt = formatWibDateTime(updatedAt);
  const firstComparison = firstComparisonDay(values.officialDataFrom, today);

  return (
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-6">
      {formattedUpdatedAt && (
        <p className="text-sm text-ink-2">
          Terakhir diperbarui: <span className="font-semibold text-ink">{formattedUpdatedAt}</span>
        </p>
      )}

      <fieldset className="space-y-2" disabled={busy}>
        <legend className="text-base font-semibold text-ink">Jenis kost</legend>
        <div className="grid grid-cols-3 gap-2">
          {KOST_GENDER_OPTIONS.map((option) => (
            <label
              key={option.key}
              className={narrowChoiceRowClass}
            >
              <input
                type="radio"
                name="gender"
                value={option.key}
                checked={values.gender === option.key}
                onChange={() => change({ gender: option.key })}
                className="size-5 shrink-0"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {errors.gender && (
          <p data-field-error="gender" className="text-sm text-error-ink">
            {errors.gender}
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-2" disabled={busy}>
        <legend className="text-base font-semibold text-ink">Listrik termasuk harga kamar</legend>
        <div className="space-y-2">
          {KOST_ELECTRICITY_OPTIONS.map((option) => (
            <label
              key={option.key}
              className={choiceRowClass}
            >
              <input
                type="radio"
                name="electricityIncluded"
                value={option.key}
                checked={values.electricityIncluded === option.key}
                onChange={() => change({ electricityIncluded: option.key })}
                className="size-5 shrink-0"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {errors.electricityIncluded && (
          <p data-field-error="electricityIncluded" className="text-sm text-error-ink">
            {errors.electricityIncluded}
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-3 rounded-2xl border border-card-line bg-surface p-4" disabled={busy}>
        <legend className="px-1 text-base font-semibold text-ink">Kampus terdekat dan jarak</legend>
        <p className="text-sm text-ink-2">
          Dipakai oleh model perkiraan harga aktif. Ukur jarak garis lurus dari lokasi kost ke kampus memakai fitur{" "}
          <span className="font-semibold text-ink">Ukur jarak</span> di Google Maps (0–20 km).
        </p>

        <div>
          <label htmlFor={campusId} className={fieldLabelClass}>
            Kampus terdekat
          </label>
          <select
            id={campusId}
            name="nearestCampus"
            value={values.nearestCampus}
            disabled={busy}
            aria-invalid={errors.nearestCampus ? true : undefined}
            onChange={(event) => change({ nearestCampus: event.target.value as KostCampus | "" })}
            className={inputClass}
          >
            <option value="">Belum diisi</option>
            {KOST_CAMPUS_OPTIONS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.nearestCampus && (
            <p data-field-error="nearestCampus" className="mt-1 text-sm text-error-ink">
              {errors.nearestCampus}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={distId} className={fieldLabelClass}>
            Jarak garis lurus (km)
          </label>
          <p id={`${distId}-hint`} className="text-sm text-ink-2">
            Contoh: 1,5 atau 2.35 (maksimal 2 angka di belakang koma).
          </p>
          <input
            id={distId}
            name="distNearestCampusKm"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={values.distNearestCampusKm}
            disabled={busy}
            aria-invalid={errors.distNearestCampusKm ? true : undefined}
            aria-describedby={`${distId}-hint`}
            onChange={(event) => change({ distNearestCampusKm: event.target.value })}
            className={inputClass}
          />
          {errors.distNearestCampusKm && (
            <p data-field-error="distNearestCampusKm" className="mt-1 text-sm text-error-ink">
              {errors.distNearestCampusKm}
            </p>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-2" disabled={busy}>
        <legend className="text-base font-semibold text-ink">Fasilitas bersama, parkir, dan sekitar</legend>
        <p className="text-sm text-ink-2">
          Centang fasilitas yang tersedia di kost. Fasilitas yang tidak dipilih dianggap tidak ada saat perkiraan
          dihitung.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {KOST_PROFILE_FACILITY_OPTIONS.map((option) => {
            const checked = values.sharedFacilities.includes(option.key);
            return (
              <label
                key={option.key}
                className={choiceRowClass}
              >
                <input
                  type="checkbox"
                  name="sharedFacilities"
                  value={option.key}
                  checked={checked}
                  onChange={() => toggleFacility(option.key)}
                  className="size-5 shrink-0"
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
        {errors.sharedFacilities && (
          <p data-field-error="sharedFacilities" className="text-sm text-error-ink">
            {errors.sharedFacilities}
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-2 rounded-2xl border border-card-line bg-surface p-4" disabled={busy}>
        <legend className="px-1 text-base font-semibold text-ink">Data resmi</legend>
        <label htmlFor={officialId} className={fieldLabelClass}>
          {OFFICIAL_DATA_FROM_LABEL} (boleh dikosongkan)
        </label>
        <p id={`${officialId}-hint`} className="text-sm text-ink-2">
          Setelah aplikasi dipakai untuk kegiatan sehari-hari, sepakati tanggal mulai bersama pemilik.
          Jika belum disepakati, biarkan kosong. Untuk presentasi, gunakan demo tanpa mengubah tanggal.
          {" "}
          Data sebelum tanggal ini ditandai &quot;masa uji coba&quot; di ringkasan bulanan dan berkas CSV indikator.
        </p>
        <input
          id={officialId}
          name="officialDataFrom"
          type="date"
          value={values.officialDataFrom}
          disabled={busy}
          aria-invalid={errors.officialDataFrom ? true : undefined}
          aria-describedby={`${officialId}-hint ${officialId}-preview${errors.officialDataFrom ? ` ${officialId}-error` : ""}`}
          onChange={(event) => {
            change({ officialDataFrom: event.target.value });
            if (errors.officialDataFrom) setErrors({ ...errors, officialDataFrom: "" });
          }}
          className={inputClass}
        />
        <p id={`${officialId}-preview`} aria-live="polite" data-testid="official-preview" className="text-sm font-medium text-ink">
          {firstComparison && (
            <>Dengan tanggal ini, dua periode 28 hari lengkap paling awal pada {formatWibCalendarDate(firstComparison)} (WIB).</>
          )}
        </p>
        {errors.officialDataFrom && (
          <p id={`${officialId}-error`} data-field-error="officialDataFrom" className="mt-1 text-sm text-error-ink">
            {errors.officialDataFrom}
          </p>
        )}
      </fieldset>

      <p className="text-xs text-ink-3">
        Kecamatan kost ditentukan otomatis di server dari konfigurasi koordinat lokasi kost; koordinat tidak disimpan di
        profil ini.
      </p>

      {message && <Notice tone={status === "failed" ? "error" : "success"}>{message}</Notice>}

      <button
        type="submit"
        disabled={busy}
        className={primaryButtonClass}
      >
        {busy ? "Menyimpan…" : KOST_PROFILE_SAVE_LABEL}
      </button>
    </form>
  );
}
