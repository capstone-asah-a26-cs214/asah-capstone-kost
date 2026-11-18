import { ImageResponse } from "next/og";
import { KOST_NAME } from "@/lib/server/site";

// The fallback link preview image (18.3), used by rooms that have no photo
// yet. Rendered once at build time; it holds no room data.

export const alt = KOST_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#fef3c7",
          color: "#1c1917",
        }}
      >
        <div style={{ fontSize: 88, fontWeight: 700 }}>{KOST_NAME}</div>
        <div style={{ fontSize: 44, marginTop: 24 }}>Katalog kamar</div>
      </div>
    ),
    size,
  );
}
