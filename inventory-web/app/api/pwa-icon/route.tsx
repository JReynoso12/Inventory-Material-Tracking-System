import { ImageResponse } from "next/og";

export const runtime = "nodejs";

/** PNG icons for the web app manifest (install / home screen). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = Number(searchParams.get("s"));
  const size = Number.isFinite(raw) ? Math.min(512, Math.max(64, Math.floor(raw))) : 192;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(155deg, #0e7490 0%, #164e63 42%, #09090b 100%)",
          borderRadius: size >= 256 ? "22%" : "18%",
        }}
      >
        <span
          style={{
            fontSize: Math.round(size * 0.46),
            fontWeight: 700,
            color: "#ecfeff",
            fontFamily: "ui-sans-serif, system-ui, sans-serif",
            letterSpacing: "-0.05em",
          }}
        >
          F
        </span>
      </div>
    ),
    { width: size, height: size }
  );
}
