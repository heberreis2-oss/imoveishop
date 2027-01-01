import type { Metadata } from "next";
import { Header } from "@/components/header";
import { SiteFooter } from "@/components/site-footer";
import { LaunchesBrowser } from "@/components/launches-browser";
import { propertyRepository } from "@/lib/property-repository";

export const metadata: Metadata = {
  title: "Lançamentos em Maringá",
  description: "Lançamentos imobiliários em Maringá e região com atendimento direto de Heber Reis, corretor de imóveis.",
  alternates: { canonical: "/lancamentos" },
  openGraph: { title: "Lançamentos em Maringá | Heber Reis", description: "Empreendimentos na planta e em obras em Maringá, com valores e disponibilidade atualizados.", url: "/lancamentos" },
  robots: { index: true, follow: true }
};

export default async function LaunchesPage({ searchParams }: { searchParams: Promise<{ construtora?: string }> }) {
  const { construtora } = await searchParams;
  const publishedItems = await propertyRepository.list();
  const items = publishedItems.filter((item) => ["Lançamentos", "Imóveis na planta"].includes(item.category));
  return <><div className="inner-header"><Header /></div><main className="catalog-page"><section className="catalog-hero shell"><p className="eyebrow">Lançamentos</p><h1>Empreendimentos<br /><em>na planta e em obras.</em></h1><p>Conheça os lançamentos de Maringá e região com valores, plantas e previsão de entrega atualizados.</p></section><section className="shell launches-body"><LaunchesBrowser items={items} initialBuilder={construtora} /></section></main><SiteFooter /></>;
}
// Publicacao automatica via Cloudflare Builds
// build 1
// build 2
// build 3
// build 4
