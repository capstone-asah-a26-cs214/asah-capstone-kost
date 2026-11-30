import "server-only";

import type { Metadata } from "next";
import { getConfig } from "./config";

// Facts about the kost shown on public pages and sent to kost-ml as `site`.
//
// The kost name is one constant here, never an environment variable (18.11),
// so page titles and the chatbot always use the same name. The address, the
// map point, and the WhatsApp number come from the configuration, read on
// every call so one build follows whatever values the service was given.

export const KOST_NAME = "Kost Umik Susi";

// [turunan C14] The city under the name in the catalogue header. A constant,
// not configuration: the city is not the address (KOST_ADDRESS).
export const KOST_CITY = "Surabaya";

export type SiteInfo = {
  name: string;
  address: string;
  // Only set when both coordinates are configured [turunan].
  mapLocation: { lat: number; lng: number } | null;
  mapsUrl: string | null;
  mapsEmbedUrl: string | null;
  whatsappNumber: string | null;
};

export const SITE_DESCRIPTION = "Katalog kamar Kost Umik Susi, Surabaya.";

// Metadata of the root layout (18.12). metadataBase turns relative metadata
// URLs, such as the fallback preview image app/opengraph-image on / and on
// the not-found page, into full URLs under PUBLIC_BASE_URL. The base URL is
// passed in, read at request time by the caller, so one build serves any
// PUBLIC_BASE_URL (2.7). The trailing slash keeps a base path, if any.
export function siteMetadata(baseUrl: string): Metadata {
  return {
    metadataBase: new URL(`${baseUrl}/`),
    title: KOST_NAME,
    description: SITE_DESCRIPTION,
  };
}

export function getSiteInfo(): SiteInfo {
  const config = getConfig();
  const mapLocation =
    config.kostMapLat !== null && config.kostMapLng !== null
      ? { lat: config.kostMapLat, lng: config.kostMapLng }
      : null;
  return {
    name: KOST_NAME,
    address: config.kostAddress,
    mapLocation,
    mapsUrl: config.kostMapsUrl,
    mapsEmbedUrl: config.kostMapsEmbedUrl,
    whatsappNumber: config.whatsappNumber,
  };
}
