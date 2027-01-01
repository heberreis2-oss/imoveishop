"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PropertyCard } from "@/components/property-card";
import type { Property } from "@/data/properties";

type StageFilter = "todos" | "em-obras" | "entregues";

// Ordem fixa das construtoras na página; nomes normalizados para agrupar
// variações do cadastro (ex.: "PRC" e "PRC Aruna" são a mesma construtora).
const builderOrder = ["BE", "Wegg", "PRC Aruna", "TRB", "OG3", "Evense", "HCR"];

function builderName(property: Property): string {
  const raw = (property.builder ?? "").trim();
  if (!raw) return "Outras construtoras";
  if (raw.startsWith("BE")) return "BE";
  if (raw.startsWith("PRC")) return "PRC Aruna";
  return raw;
}

export function builderSlug(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
}

export function LaunchesBrowser({ items, initialBuilder }: { items: Property[]; initialBuilder?: string }) {
  const [filter, setFilter] = useState<StageFilter>("todos");

  const scoped = useMemo(
    () => (initialBuilder ? items.filter((item) => builderSlug(builderName(item)) === initialBuilder) : items),
    [items, initialBuilder],
  );
  const counts = useMemo(
    () => ({
      todos: scoped.length,
      "em-obras": scoped.filter((item) => item.stage !== "Pronto").length,
      entregues: scoped.filter((item) => item.stage === "Pronto").length,
    }),
    [scoped],
  );

  const groups = useMemo(() => {
    const visible = items.filter((item) =>
      (filter === "todos" ? true : filter === "entregues" ? item.stage === "Pronto" : item.stage !== "Pronto") &&
      (!initialBuilder || builderSlug(builderName(item)) === initialBuilder),
    );
    const byBuilder = new Map<string, Property[]>();
    for (const item of visible) {
      const name = builderName(item);
      byBuilder.set(name, [...(byBuilder.get(name) ?? []), item]);
    }
    const ordered = builderOrder.filter((name) => byBuilder.has(name));
    const rest = [...byBuilder.keys()].filter((name) => !builderOrder.includes(name)).sort();
    return [...ordered, ...rest].map((name) => ({ name, items: byBuilder.get(name) ?? [] }));
  }, [items, filter, initialBuilder]);

  const visibleCount = groups.reduce((total, group) => total + group.items.length, 0);

  const options: Array<{ value: StageFilter; label: string }> = [
    { value: "todos", label: "Todos" },
    { value: "em-obras", label: "Em obras" },
    { value: "entregues", label: "Entregues" },
  ];

  return (
    <div className="catalog-results">
      <div className="results-bar launches-bar">
        <p>
          <strong>{visibleCount}</strong>{" "}
          {visibleCount === 1 ? "lançamento encontrado" : "lançamentos encontrados"}
          {initialBuilder ? <>{" "}· <Link href="/lancamentos">ver todas as construtoras</Link></> : null}
        </p>
        <div className="launches-filter" role="group" aria-label="Filtrar por estágio da obra">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={filter === option.value ? "is-active" : undefined}
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label} <span>{counts[option.value]}</span>
            </button>
          ))}
        </div>
      </div>
      {groups.length ? (
        groups.map((group) => (
          <section className="launches-group" key={group.name} aria-label={`Lançamentos ${group.name}`}>
            <div className="launches-group-head">
              <h2>{group.name}</h2>
              <p>
                {group.items.length}{" "}
                {group.items.length === 1 ? "empreendimento" : "empreendimentos"}
              </p>
            </div>
            <div className="launches-grid">
              {group.items.map((property) => (
                <Link href={`/imoveis/${property.slug}`} key={property.id}>
                  <PropertyCard property={property} />
                </Link>
              ))}
            </div>
          </section>
        ))
      ) : (
        <div className="empty-state">
          <h2>Novos lançamentos em breve</h2>
          <p>Estamos cadastrando os empreendimentos. Enquanto isso, consulte o catálogo atual.</p>
          <Link href="/imoveis">Ver imóveis disponíveis</Link>
        </div>
      )}
    </div>
  );
}
