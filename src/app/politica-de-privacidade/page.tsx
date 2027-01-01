import type { Metadata } from "next";
import { Header } from "@/components/header";
import { LegalDocument } from "@/components/legal-document";
import { SiteFooter } from "@/components/site-footer";
import { readLegalDocument } from "@/lib/legal-documents";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: "Política de Privacidade do site Heber Reis Imóveis.",
  alternates: { canonical: "/politica-de-privacidade" },
};

export default function PrivacyPolicyPage() {
  return <><div className="inner-header"><Header /></div><main className="legal-page shell"><LegalDocument markdown={readLegalDocument("politica-de-privacidade.md")} /></main><SiteFooter /></>;
}
