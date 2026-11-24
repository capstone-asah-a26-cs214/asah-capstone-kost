"use client";

import Image from "next/image";
import { useState } from "react";
import { PHOTO_FAILED_TEXT, PhotoPlaceholder } from "./photo-placeholder";

// A room photo of the public pages that turns into a stand-in box of the same
// size when it fails to load, with its alternative text and "Foto belum bisa
// dimuat." (public-catalog R2.6). The room's facts never wait for it.
//
// The width and height of the stored photo are given, and the box has a fixed
// height, so the page does not shift when the photo arrives (R7.4). An error
// before hydration is not lost: next/image sets the src again once mounted
// when onError is given, so the error fires again (design, "Foto dengan
// pengganti").

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  // Size of the photo and of its stand-in box.
  className: string;
  // The first photo of the room page.
  priority?: boolean;
  // Cards after the first three load lazily (C2).
  lazy?: boolean;
};

export function PhotoWithFallback({ src, alt, width, height, className, priority = false, lazy = false }: Props) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <PhotoPlaceholder label={alt} detail={PHOTO_FAILED_TEXT} className={className} testId="photo-failed" />;
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      priority={priority}
      loading={priority ? undefined : lazy ? "lazy" : "eager"}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
