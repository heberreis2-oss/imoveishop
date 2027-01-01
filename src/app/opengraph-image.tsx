import { ImageResponse } from "next/og";

export const alt = "Heber Reis Imóveis — Curadoria imobiliária em Maringá e região";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#06291F", color: "#F5F1E8", padding: "72px" }}>
      <div style={{ display: "flex", fontSize: 28, color: "#C9A66B", letterSpacing: 5, textTransform: "uppercase" }}>Heber Reis Imóveis</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}><div style={{ display: "flex", fontSize: 72, lineHeight: 1.05 }}>Grandes escolhas.<br />Novos horizontes.</div><div style={{ display: "flex", fontSize: 28, color: "#C9A66B" }}>Curadoria imobiliária em Maringá e região</div></div>
      <div style={{ display: "flex", fontSize: 22 }}>Heber Reis · Corretor de Imóveis · CRECI-PR 55693</div>
    </div>, size,
  );
}
