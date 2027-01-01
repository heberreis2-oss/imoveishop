import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Header } from "@/components/header";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Lançamentos imobiliários",
  description: "Página de lançamentos imobiliários de Heber Reis em Maringá e região.",
  alternates: { canonical: "/lancamentos" }
};

export default function LaunchesPage() {
  return <><div className="inner-header"><Header /></div><main className="launches-placeholder"><section className="shell"><p className="eyebrow">Lançamentos</p><h1>Novas possibilidades<br />estão chegando.</h1><p>Esta área está sendo preparada para apresentar futuros lançamentos imobiliários em Maringá e região. Para conhecer as oportunidades disponíveis agora, consulte o catálogo atual.</p><Link href="/imoveis?business=Compra">Ver imóveis disponíveis <ArrowRight /></Link></section></main><SiteFooter /></>;
}
