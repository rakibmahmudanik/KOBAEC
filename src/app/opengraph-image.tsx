import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          background: "#0f2942",
          color: "#ffffff",
          padding: "64px 72px",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: "24px",
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "#b7cce4",
          }}
        >
          KOBAEC · Korea Bangladesh Education Council
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 700,
              lineHeight: 1.15,
              maxWidth: "960px",
            }}
          >
            Verified Education Consultancies &amp; Published Standards
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#d9e4f1",
              maxWidth: "880px",
            }}
          >
            Confirm live KOBAEC agency membership, review governing policies, or lodge a
            formal complaint.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.2)",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#b7cce4",
          }}
        >
          <span>www.kobaec.com</span>
          <span>Dhaka, Bangladesh</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
