import { buildDailyRecapCsv, buildStatusHistoryCsv } from "@/lib/indicators-csv";
import { requireAdminRequest } from "@/lib/server/admin-action";
import { wibDate } from "@/lib/server/day";
import { AppError } from "@/lib/server/errors";
import { errorResponse } from "@/lib/server/http";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { listAdminRooms } from "@/lib/server/rooms";
import { listAllVisitDays } from "@/lib/server/visits";
import { listAllWhatsappClickDays } from "@/lib/server/whatsapp-clicks";

// GET /pengelola/indikator/unduh?jenis=status|harian (spec business-indicators
// R3.1 to R3.3, R4.1 to R4.4; docs/api-contract.md 3.2; BI6, BI7).
// Admin-only CSV download checked via requireAdminRequest (allowing same-origin
// GET without Origin while still refusing foreign Origin and cross-site
// Sec-Fetch-Site). Always responds with Cache-Control: no-store.

const INVALID_KIND_MESSAGE = "Parameter jenis harus bernilai status atau harian.";

function csvResponse(body: string, filename: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  const auth = await requireAdminRequest(request, { allowMissingOriginOnGet: true });
  if (!auth.ok) return auth.response;

  const jenis = new URL(request.url).searchParams.get("jenis");
  if (jenis !== "status" && jenis !== "harian") {
    return errorResponse(422, "VALIDATION_ERROR", INVALID_KIND_MESSAGE, [
      { field: "jenis", message: INVALID_KIND_MESSAGE },
    ]);
  }

  const today = wibDate();
  try {
    if (jenis === "status") {
      const [events, rooms] = await Promise.all([listRoomStatusEvents(), listAdminRooms()]);
      const csv = buildStatusHistoryCsv(events, rooms);
      return csvResponse(csv, `kost-umik-susi-riwayat-status-${today}.csv`);
    }

    const [visitDays, clickDays] = await Promise.all([
      listAllVisitDays(),
      listAllWhatsappClickDays(),
    ]);
    const csv = buildDailyRecapCsv(visitDays, clickDays);
    return csvResponse(csv, `kost-umik-susi-rekap-harian-${today}.csv`);
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return errorResponse(503, "SERVICE_UNAVAILABLE", error.message);
    }
    throw error;
  }
}
