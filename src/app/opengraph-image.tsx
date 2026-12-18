import { ImageResponse } from "next/og";

export const alt = "CINEBOX — filmes e séries";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Imagem que aparece quando o link do CINEBOX é compartilhado (WhatsApp, Telegram etc.). */
export default function Image() {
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
          background: "radial-gradient(circle at 50% 35%, #2a2210 0%, #050505 65%)",
          color: "#fff",
        }}
      >
        <div style={{ display: "flex", fontSize: 150, fontWeight: 700, letterSpacing: 24 }}>
          <span>CINE</span>
          <span style={{ color: "#e8c266" }}>BOX</span>
        </div>
        <div style={{ marginTop: 28, fontSize: 40, color: "#d4d4d8" }}>Filmes e séries no celular e na TV</div>
        <div
          style={{
            marginTop: 48,
            display: "flex",
            padding: "18px 48px",
            borderRadius: 999,
            background: "linear-gradient(90deg,#e8c266,#a8801f)",
            color: "#000",
            fontSize: 36,
            fontWeight: 700,
          }}
        >
          Baixe o app
        </div>
      </div>
    ),
    size,
  );
}
