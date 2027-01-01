"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { type FormEvent } from "react";
import { CurrencyInput, validateCurrencyRange } from "@/components/currency-input";
import { BUSINESS_OPTIONS } from "@/lib/property-filter-options";

type Query = Record<string, string | string[] | undefined>;
const value = (query: Query, key: string) => typeof query[key] === "string" ? query[key] as string : "";

export function CatalogFilters({ query, locations, types, rangeError = false }: { query: Query; locations: { cities: string[]; neighborhoods: string[] }; types: string[]; rangeError?: boolean }) {
  const select = (label: string, name: string, options: readonly string[], placeholder = "Todos") => <label><span>{label}</span><select name={name} defaultValue={value(query, name)}><option value="">{placeholder}</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
  function submit(event: FormEvent<HTMLFormElement>) { if (!validateCurrencyRange(event.currentTarget)) event.preventDefault(); }
  return <form className="catalog-filters" action="/imoveis" onSubmit={submit}><div className="filter-title"><SlidersHorizontal /><strong>Refine sua busca</strong></div>
    <div className="filter-grid">
      {select("Negócio", "business", BUSINESS_OPTIONS, "Todos os negócios")}
      {select("Tipo", "type", types, "Todos os tipos")}
      {select("Cidade", "city", locations.cities, "Todas as cidades")}
      {select("Bairro / região", "neighborhood", locations.neighborhoods)}
      <CurrencyInput name="minPrice" label="Valor mínimo" defaultValue={value(query, "minPrice")} />
      <CurrencyInput name="maxPrice" label="Valor máximo" defaultValue={value(query, "maxPrice")} />
      {[['Dormitórios','bedrooms'],['Suítes','suites'],['Vagas','parkingSpaces']].map(([label, name]) => <label key={name}><span>{label}</span><select name={name} defaultValue={value(query, name)}><option value="">Todos</option><option value="1">1+</option><option value="2">2+</option><option value="3">3+</option><option value="4">4+</option></select></label>)}
      <label><span>Área mínima</span><select name="minArea" defaultValue={value(query, "minArea")}><option value="">Todas</option><option value="80">80 m²</option><option value="150">150 m²</option><option value="250">250 m²</option><option value="350">350 m²</option></select></label>
      {select("Estágio", "stage", ["Lançamento", "Em obras", "Pronto", "Terreno"])}
    </div>
    {rangeError && <p className="filter-range-error" role="alert">O valor máximo deve ser igual ou superior ao valor mínimo.</p>}
    <div className="filter-actions"><button><Search />Aplicar filtros</button><Link href="/lancamentos" className="filter-launch-link">Ver lançamentos</Link><Link href="/imoveis">Limpar filtros</Link></div>
  </form>;
}
