// Social preview card, rendered once at build time.
import { ImageResponse } from "next/og";

export const alt = "Common Ground: warm cold emails to Indian startup founders";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#ffffff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 72, height: 72, borderRadius: 18, background: "#4f39f6", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 30, height: 30, borderRadius: 15, border: "4px solid white", marginRight: -10 }} />
            <div style={{ width: 30, height: 30, borderRadius: 15, border: "4px solid white" }} />
          </div>
          <div style={{ fontSize: 44, fontWeight: 600, color: "#111" }}>Common Ground</div>
        </div>
        <div style={{ marginTop: 48, fontSize: 64, fontWeight: 600, color: "#111", lineHeight: 1.15, maxWidth: 1000 }}>
          Cold emails to Indian startup founders, built on what you share.
        </div>
        <div style={{ marginTop: 32, fontSize: 30, color: "#555" }}>Add background · Find founders · Review and send · Track</div>
      </div>
    ),
    size,
  );
}
