"use client";

import { useEffect } from "react";
import { watchSectionEntries } from "@/lib/section-entry";

// One observer for the page, with no wrapper around server content.
export function SectionEntries() {
  useEffect(() => watchSectionEntries(), []);
  return null;
}
