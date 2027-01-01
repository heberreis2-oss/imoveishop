"use client";

import { useState } from "react";

export type InformationItem = { label: string; value?: string };

export function PropertyInformationList({ title, items, className = "" }: { title: string; items: InformationItem[]; className?: string }) {
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;
  const visible = expanded ? items : items.slice(0, 8);
  return <section className={`property-info-section ${className}`.trim()}>
    <h2>{title}</h2>
    <ul>{visible.map((item, index) => <li key={`${item.label}-${index}`}><span>{item.label}</span>{item.value && <strong>{item.value}</strong>}</li>)}</ul>
    {items.length > 8 && <button type="button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>{expanded ? "Ver menos" : `Ver mais (${items.length - 8})`}</button>}
  </section>;
}
