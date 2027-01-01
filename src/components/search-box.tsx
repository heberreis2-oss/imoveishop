"use client";

import Link from "next/link";
import { ChevronDown, Search, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent } from "react";
import { CurrencyInput, validateCurrencyRange } from "@/components/currency-input";
import { BASE_CITY_OPTIONS, BUSINESS_OPTIONS, PROPERTY_TYPE_OPTIONS } from "@/lib/property-filter-options";

export function SearchBox({ cities = [...BASE_CITY_OPTIONS], types = [...PROPERTY_TYPE_OPTIONS] }: { cities?: string[]; types?: string[] }) {
  const router = useRouter();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateCurrencyRange(event.currentTarget)) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget).entries()) if (value) params.set(key, String(value));
    router.push(`/imoveis?${params}`);
  }
  const field = (label: string, name: string, options: readonly string[], placeholder: string) => <label><span>{label}</span><span className="select-wrap"><select name={name} defaultValue=""><option value="">{placeholder}</option>{options.map((option) => <option value={option} key={option}>{option}</option>)}</select><ChevronDown /></span></label>;
  return <form className="search-box" onSubmit={submit} aria-label="Busca de imóveis">
    {field("Negócio", "business", BUSINESS_OPTIONS, "Todos os negócios")}
    {field("Tipo do imóvel", "type", types, "Todos os tipos")}
    <CurrencyInput name="minPrice" label="Valor mínimo" />
    <CurrencyInput name="maxPrice" label="Valor máximo" />
    {field("Localização", "city", cities, "Todas as cidades")}
    <button type="submit"><Search size={19} />Buscar imóveis</button>
    <Link className="launch-search-link" href="/lancamentos"><Sparkles />Lançamentos</Link>
  </form>;
}
