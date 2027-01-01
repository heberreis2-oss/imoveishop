import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";
import { absoluteUrl, SITE_NAME, SITE_URL } from "@/lib/seo";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600"],
  display: "swap",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Heber Reis | Imóveis em Maringá e Região",
    template: "%s | Heber Reis",
  },
  description:
    "Curadoria imobiliária e atendimento personalizado em Maringá e região. Heber Reis, corretor de imóveis — CRECI-PR 55693.",
  keywords: [
    "imóveis em Maringá",
    "corretor de imóveis Maringá",
    "lançamentos imobiliários Maringá",
    "Heber Reis",
  ],
  openGraph: {
    title: "Heber Reis — Grandes escolhas. Novos horizontes.",
    description: "Curadoria imobiliária em Maringá e região.",
    locale: "pt_BR",
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
  },
  twitter: { card: "summary_large_image", title: "Heber Reis — Grandes escolhas. Novos horizontes.", description: "Curadoria imobiliária em Maringá e região." },
  alternates: { canonical: absoluteUrl("/") },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#06291F",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
