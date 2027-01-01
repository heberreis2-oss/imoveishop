import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import { SiteFooter } from "@/components/site-footer";
import { PropertyCard } from "@/components/property-card";
import { CatalogFilters } from "@/components/catalog-filters";
import { filterAndSortProperties, propertyRepository, type PropertyFilters } from "@/lib/property-repository";
import { BASE_CITY_OPTIONS, mergeFilterOptions, PROPERTY_TYPE_OPTIONS } from "@/lib/property-filter-options";

export const metadata: Metadata = { title: "Imóveis em Maringá e região", description: "Consulte imóveis publicados e receba atendimento direto de Heber Reis, corretor de imóveis em Maringá e região.", alternates: { canonical: "/imoveis" }, openGraph: { title: "Imóveis em Maringá e região | Heber Reis", description: "Consulte imóveis publicados e receba atendimento imobiliário personalizado.", url: "/imoveis" }, robots: { index: true, follow: true } };
type Query = Record<string, string | string[] | undefined>;
const str = (query: Query, key: string) => typeof query[key] === "string" ? query[key] as string : undefined;
const positiveNumber = (query: Query, key: string) => { const parsed = Number(str(query, key)); return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined; };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const business = str(query, "business");
  const minPrice = positiveNumber(query, "minPrice");
  const maxPrice = positiveNumber(query, "maxPrice");
  const rangeError = Boolean(minPrice && maxPrice && maxPrice < minPrice);
  const filters: PropertyFilters = {
    ...(business === "Compra" ? { purpose: "sale" } : {}),
    ...(["Investimentos imobiliários", "Imóveis de terceiros"].includes(business ?? "") ? { category: business } : {}),
    type: str(query, "type"), city: str(query, "city"), neighborhood: str(query, "neighborhood"), stage: str(query, "stage"),
    minPrice, maxPrice, bedrooms: positiveNumber(query, "bedrooms"), suites: positiveNumber(query, "suites"),
    parkingSpaces: positiveNumber(query, "parkingSpaces"), minArea: positiveNumber(query, "minArea"), sort: str(query, "sort")
  };
  const publishedItems = await propertyRepository.list();
  const items = rangeError ? [] : filterAndSortProperties(publishedItems, filters);
  const locations = {
    cities: mergeFilterOptions(BASE_CITY_OPTIONS, publishedItems.map((item) => item.city)),
    neighborhoods: [...new Set(publishedItems.map((item) => item.neighborhood))].sort((a, b) => a.localeCompare(b, "pt-BR"))
  };
  const types = mergeFilterOptions(PROPERTY_TYPE_OPTIONS, publishedItems.map((item) => item.type));
  return <><div className="inner-header"><Header /></div><main className="catalog-page"><section className="catalog-hero shell"><p className="eyebrow">Curadoria imobiliária</p><h1>Encontre o imóvel<br /><em>certo para você.</em></h1><p>Explore os imóveis publicados em Maringá e região com filtros atualizados pelos dados reais do catálogo.</p></section><section className="shell catalog-body"><CatalogFilters query={query} locations={locations} types={types} rangeError={rangeError} /><div className="catalog-results"><div className="results-bar"><p><strong>{items.length}</strong> {items.length === 1 ? "imóvel encontrado" : "imóveis encontrados"}</p><form action="/imoveis">{Object.entries(query).filter(([key, item]) => key !== "sort" && typeof item === "string").map(([key, item]) => <input key={key} type="hidden" name={key} value={item as string} />)}<label>Ordenar por <select name="sort" defaultValue={filters.sort ?? "recent"}><option value="recent">Mais recentes</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option></select></label><button>Ordenar</button></form></div>{items.length ? <div className="catalog-grid">{items.map((property) => <Link href={`/imoveis/${property.slug}`} key={property.id}><PropertyCard property={property} /></Link>)}</div> : <div className="empty-state"><h2>{rangeError ? "Revise a faixa de valores" : "Nenhum imóvel encontrado"}</h2><p>{rangeError ? "O valor máximo não pode ser inferior ao valor mínimo." : "Tente remover um ou mais filtros para ampliar sua busca."}</p><Link href="/imoveis">Limpar filtros</Link></div>}</div></section></main><SiteFooter /></>;
}
