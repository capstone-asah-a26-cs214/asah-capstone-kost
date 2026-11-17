import packageJson from "@/package.json";

// GET /health for kost-web (docs/api-contract.md, 2.1). The body is flat,
// without the usual `data` wrapper. The route touches no other service and
// imports nothing from lib/server, so it answers even when Firestore,
// Cloud Storage, Firebase Authentication, or kost-ml are unreachable.
const VERSION = packageJson.version;

export function GET(): Response {
  return Response.json(
    {
      status: "ok",
      service: "kost-web",
      version: VERSION,
      time: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
        // docs/api-contract.md, 1.2.
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}
