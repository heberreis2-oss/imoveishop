import type { Metadata } from "next";
import { Header } from "@/components/header";
import { LegalDocument } from "@/components/legal-document";
import { SiteFooter } from "@/components/site-footer";
import { readLegalDocument } from "@/lib/legal-documents";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description: "Termos de Uso do site Heber Reis Imóveis.",
  alternates: { canonical: "/termos-de-uso" },
};

export default function TermsOfUsePage() {
  return <><div className="inner-header"><Header /></div><main className="legal-page shell"><LegalDocument markdown={readLegalDocument("termos-de-uso.md")} /></main><SiteFooter /></>;
}
