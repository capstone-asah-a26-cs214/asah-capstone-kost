"use client";

import { FACILITY_OPTIONS, OTHER_FACILITIES_MAX_COUNT, type FacilityKey } from "@/lib/schemas/facilities";
import type { RoomFormValues } from "@/lib/room-form";

// The facilities of the room form (room-management R11.1, R11.2, R11.9; K8,
// K11): a box for each standard facility, none ticked on a new room, the AC
// choice in the same group, and rows of "Fasilitas lainnya". AC is a choice
// between "Ada AC" and "Tanpa AC" that starts unpicked, bound to `hasAc`,
// because `hasAc` has no default value (6.12) and is never a facility key.

type Props = {
  values: Pick<RoomFormValues, "facilities" | "otherFacilities" | "hasAc">;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (change: Partial<Pick<RoomFormValues, "facilities" | "otherFacilities" | "hasAc">>) => void;
};

const choice =
  "flex min-h-11 items-center gap-3 rounded-xl border border-control-line bg-surface px-3 text-base accent-primary has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary";

export function FacilityFields({ values, errors, disabled, onChange }: Props) {
  const toggle = (key: FacilityKey, checked: boolean) =>
    onChange({
      facilities: checked ? [...values.facilities, key] : values.facilities.filter((value) => value !== key),
    });
  const setOther = (index: number, text: string) =>
    onChange({ otherFacilities: values.otherFacilities.map((value, at) => (at === index ? text : value)) });

  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="text-base font-semibold">Fasilitas</legend>

      <div role="group" aria-labelledby="ac-label" className="space-y-2">
        <p id="ac-label" className="text-sm font-medium">
          AC
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className={choice}>
            <input
              type="radio"
              name="hasAc"
              value="yes"
              checked={values.hasAc === "yes"}
              onChange={() => onChange({ hasAc: "yes" })}
              className="size-5"
            />
            Ada AC
          </label>
          <label className={choice}>
            <input
              type="radio"
              name="hasAc"
              value="no"
              checked={values.hasAc === "no"}
              onChange={() => onChange({ hasAc: "no" })}
              className="size-5"
            />
            Tanpa AC
          </label>
        </div>
        {errors.hasAc && (
          <p data-field-error="hasAc" className="text-sm text-error-ink">
            {errors.hasAc}
          </p>
        )}
      </div>

      <div role="group" aria-labelledby="standard-facilities-label" className="space-y-2">
        <p id="standard-facilities-label" className="text-sm font-medium">
          Fasilitas baku
        </p>
        <div className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
          {FACILITY_OPTIONS.map((option) => (
            <label key={option.key} className={choice}>
              <input
                type="checkbox"
                name="facilities"
                value={option.key}
                checked={values.facilities.includes(option.key)}
                onChange={(event) => toggle(option.key, event.target.checked)}
                className="size-5"
              />
              {option.label}
            </label>
          ))}
        </div>
        {errors.facilities && (
          <p data-field-error="facilities" className="text-sm text-error-ink">
            {errors.facilities}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Fasilitas lainnya</p>
        <p className="text-sm text-ink-2">
          Untuk fasilitas di luar daftar di atas. Paling banyak {OTHER_FACILITIES_MAX_COUNT} butir. AC diisi lewat pilihan
          AC.
        </p>
        {values.otherFacilities.map((text, index) => (
          <div key={index} className="space-y-1">
            <div className="flex gap-2">
              <input
                type="text"
                aria-label={`Fasilitas lainnya ${index + 1}`}
                value={text}
                onChange={(event) => setOther(index, event.target.value)}
                className="min-h-12 min-w-0 flex-1 rounded-xl border border-control-line bg-surface px-3.5 text-base text-ink"
              />
              <button
                type="button"
                onClick={() => onChange({ otherFacilities: values.otherFacilities.filter((_, at) => at !== index) })}
                className="min-h-11 shrink-0 rounded-xl border border-control-line bg-surface px-3 text-sm text-ink"
              >
                Hapus
              </button>
            </div>
            {errors[`otherFacilities.${index}`] && (
              <p data-field-error={`otherFacilities.${index}`} className="text-sm text-error-ink">
                {errors[`otherFacilities.${index}`]}
              </p>
            )}
          </div>
        ))}
        {errors.otherFacilities && (
          <p data-field-error="otherFacilities" className="text-sm text-error-ink">
            {errors.otherFacilities}
          </p>
        )}
        {values.otherFacilities.length < OTHER_FACILITIES_MAX_COUNT && (
          <button
            type="button"
            onClick={() => onChange({ otherFacilities: [...values.otherFacilities, ""] })}
            className="min-h-11 rounded-xl border border-control-line bg-surface px-3 text-sm text-ink"
          >
            Tambah fasilitas lainnya
          </button>
        )}
      </div>
    </fieldset>
  );
}
