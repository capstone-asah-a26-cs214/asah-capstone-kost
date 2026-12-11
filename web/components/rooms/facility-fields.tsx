"use client";

import { fieldErrorClass, fieldHintClass, fieldLabelClass, secondaryButtonClass, textFieldClass } from "@/components/ui/form-styles";
import { FACILITY_OPTIONS, OTHER_FACILITIES_MAX_COUNT, type FacilityKey } from "@/lib/schemas/facilities";
import type { RoomFormValues } from "@/lib/room-form";

// The facilities of the room form (room-management R11.1, R11.2, R11.9; K8,
// K11): a box for each standard facility, none ticked on a new room, and rows
// of "Fasilitas lainnya". AC is never a facility key: it is the "Pendingin"
// choice of the data card (panel-figma-v4 [turunan PF24], Figma 82:496),
// bound to `hasAc`. The boxes stand in two columns, each row at least 44 px.

type Props = {
  values: Pick<RoomFormValues, "facilities" | "otherFacilities">;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (change: Partial<Pick<RoomFormValues, "facilities" | "otherFacilities">>) => void;
  // The id of the card heading that names this group.
  labelledBy?: string;
};

const SMALL_OUTLINE_BUTTON =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-control-line bg-surface px-3 text-sm font-semibold text-ink hover:border-ink";

const boxRow ="flex min-h-11 items-center gap-3 text-[14px] leading-5 text-ink accent-primary";

export function FacilityFields({ values, errors, disabled, onChange, labelledBy }: Props) {
  const toggle = (key: FacilityKey, checked: boolean) =>
    onChange({
      facilities: checked ? [...values.facilities, key] : values.facilities.filter((value) => value !== key),
    });
  const setOther = (index: number, text: string) =>
    onChange({ otherFacilities: values.otherFacilities.map((value, at) => (at === index ? text : value)) });

  return (
    <fieldset className="space-y-4" disabled={disabled} aria-labelledby={labelledBy}>
      {labelledBy ? null : <legend className="sr-only">Fasilitas kamar</legend>}
      <div role="group" aria-label="Fasilitas baku" className="space-y-1">
        <div className="grid grid-cols-1 gap-x-4 min-[340px]:grid-cols-2">
          {FACILITY_OPTIONS.map((option) => (
            <label key={option.key} className={boxRow}>
              <input
                type="checkbox"
                name="facilities"
                value={option.key}
                checked={values.facilities.includes(option.key)}
                onChange={(event) => toggle(option.key, event.target.checked)}
                className="size-5 shrink-0"
              />
              {option.label}
            </label>
          ))}
        </div>
        {errors.facilities && (
          <p data-field-error="facilities" className={fieldErrorClass}>
            {errors.facilities}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <p className={fieldLabelClass}>Fasilitas lainnya</p>
        <p className={fieldHintClass}>
          Untuk fasilitas di luar daftar di atas. Paling banyak {OTHER_FACILITIES_MAX_COUNT} butir. AC diisi lewat pilihan
          Pendingin.
        </p>
        {values.otherFacilities.map((text, index) => (
          <div key={index} className="space-y-1">
            <div className="flex gap-2">
              <input
                type="text"
                aria-label={`Fasilitas lainnya ${index + 1}`}
                value={text}
                onChange={(event) => setOther(index, event.target.value)}
                className={`${textFieldClass} flex-1`}
              />
              <button
                type="button"
                onClick={() => onChange({ otherFacilities: values.otherFacilities.filter((_, at) => at !== index) })}
                className={SMALL_OUTLINE_BUTTON}
              >
                Hapus
              </button>
            </div>
            {errors[`otherFacilities.${index}`] && (
              <p data-field-error={`otherFacilities.${index}`} className={fieldErrorClass}>
                {errors[`otherFacilities.${index}`]}
              </p>
            )}
          </div>
        ))}
        {errors.otherFacilities && (
          <p data-field-error="otherFacilities" className={fieldErrorClass}>
            {errors.otherFacilities}
          </p>
        )}
        {values.otherFacilities.length < OTHER_FACILITIES_MAX_COUNT && (
          <button
            type="button"
            onClick={() => onChange({ otherFacilities: [...values.otherFacilities, ""] })}
            className={secondaryButtonClass}
          >
            Tambah fasilitas lainnya
          </button>
        )}
      </div>
    </fieldset>
  );
}
