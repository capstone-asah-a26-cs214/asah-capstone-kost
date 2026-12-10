import { HomeIcon } from "@/components/ui/icons";

// The stand-in for a room photo (public-catalog R2.6, R2.7; C16): diagonal
// stripes of placeholder-a and placeholder-b with the label and icon in
// placeholder-ink, at the size of the photo it replaces, so the page does not
// shift. Used for a room without photos and for a photo that failed to load.

export const NO_PHOTO_TEXT = "Foto belum tersedia";
export const PHOTO_FAILED_TEXT = "Foto belum bisa dimuat.";

export const PLACEHOLDER_PATTERN_CLASS =
  "bg-[repeating-linear-gradient(135deg,var(--color-placeholder-a)_0_8px,var(--color-placeholder-b)_8px_16px)]";

type Props = {
  // The main line: "Foto belum tersedia", or the photo's alternative text.
  label: string;
  // A second line, such as "Foto belum bisa dimuat."
  detail?: string;
  // Size of the box, the same as the photo's.
  className: string;
  testId?: string;
  // public-redesign R6.1: the 96 px photo of a catalogue row on a phone. Smaller
  // padding, icon, and text below 768 px, so the label fits the box.
  compact?: boolean;
  // public-figma-v4 R8.7: the v4 room card uses a plain `photo` field with
  // `photo-ink` text (6.85:1) instead of the stripes.
  tone?: "stripes" | "photo";
};

export function PhotoPlaceholder({
  label,
  detail,
  className,
  testId = "photo-placeholder",
  compact = false,
  tone = "stripes",
}: Props) {
  const toneClass = tone === "photo" ? "bg-photo text-photo-ink" : `text-placeholder-ink ${PLACEHOLDER_PATTERN_CLASS}`;
  return (
    <div
      data-testid={testId}
      className={`flex flex-col items-center justify-center text-center ${compact ? "gap-1 p-1.5 md:gap-1.5 md:p-3" : "gap-1.5 p-3"} ${toneClass} ${className}`}
    >
      <HomeIcon className={compact ? "h-5 w-5 shrink-0 md:h-6 md:w-6" : "h-6 w-6 shrink-0"} />
      <p className={compact ? "text-xs leading-tight font-bold md:text-sm" : "text-sm font-bold"}>{label}</p>
      {detail ? <p className={compact ? "text-[11px] leading-tight md:text-[13px]" : "text-[13px]"}>{detail}</p> : null}
    </div>
  );
}
