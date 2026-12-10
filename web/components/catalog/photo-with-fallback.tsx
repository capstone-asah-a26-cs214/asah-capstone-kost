"use client";

import { useEffect, useRef, useState } from "react";
import { PHOTO_FAILED_TEXT, PLACEHOLDER_PATTERN_CLASS, PhotoPlaceholder } from "./photo-placeholder";

// A room photo of the public pages that turns into a stand-in box of the same
// size when it fails to load, with its alternative text and "Foto belum bisa
// dimuat." (public-catalog R2.6). The room's facts never wait for it.
//
// Uses native <img> instead of <Image unoptimized> because next/image strips
// `sizes` when `unoptimized` is true, whereas kost-web already serves
// pre-processed thumb.webp (480w) and large.webp (1280w) derivatives via sharp
// (spec responsive-public R4.1, R4.2; RP5). An error before hydration is not
// lost: if the SSR image already finished with naturalWidth === 0 before React
// attached onError, replaying src triggers onError cleanly.

type Props = {
  src: string;
  srcSet?: string;
  alt: string;
  width: number;
  height: number;
  // Size of the photo and of its stand-in box.
  className: string;
  // Responsive layout hint per viewport (spec responsive-public R4.1; RP5).
  sizes?: string;
  // The first photo of the room page.
  priority?: boolean;
  // Cards after the first three load lazily (C2).
  lazy?: boolean;
  // The stand-in box of a catalogue row (PhotoPlaceholder `compact`).
  compact?: boolean;
  // The ground of the box and of the stand-in (PhotoPlaceholder `tone`).
  tone?: "stripes" | "photo";
};

export function PhotoWithFallback({
  src,
  srcSet,
  alt,
  width,
  height,
  className,
  sizes,
  priority = false,
  lazy = false,
  compact = false,
  tone = "stripes",
}: Props) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const node = imgRef.current;
    if (node && node.complete && node.naturalWidth === 0) {
      node.src = src;
    }
  }, [src]);

  if (failed) {
    return <PhotoPlaceholder label={alt} detail={PHOTO_FAILED_TEXT} className={className} testId="photo-failed" compact={compact} tone={tone} />;
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- pre-resized sharp WebP derivatives with explicit sizes/srcSet */
    <img
      ref={imgRef}
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      width={width}
      height={height}
      decoding="async"
      loading={priority ? "eager" : lazy ? "lazy" : "eager"}
      fetchPriority={priority ? "high" : undefined}
      onError={() => setFailed(true)}
      className={`block object-cover ${tone === "photo" ? "bg-photo" : PLACEHOLDER_PATTERN_CLASS} ${className}`}
    />
  );
}
