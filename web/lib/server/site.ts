import "server-only";

import { getConfig } from "./config";

// Facts about the kost shown on public pages and sent to kost-ml as `site`.
//
// The kost name is one constant here, never an environment variable (18.11),
// so page titles and the chatbot always use the same name. The address, the
// map point, and the WhatsApp number come from the configuration, read on
// every call so one build follows whatever values the service was given.

export const KOST_NAME = "Kost Umik Susi";

export type SiteInfo = {
  name: string;
  address: string;
  // Only set when both coordinates are configured [turunan].
  mapLocation: { lat: number; lng: number } | null;
  whatsappNumber: string | null;
};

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
    whatsappNumber: config.whatsappNumber,
  };
}
