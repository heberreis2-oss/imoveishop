"use client";

import { useState } from "react";

const formatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

function digits(value: string) {
  return value.replace(/\D/gu, "").replace(/^0+(?=\d)/u, "").slice(0, 12);
}

function formatted(value: string) {
  return value ? formatter.format(Number(value)) : "";
}

export function CurrencyInput({ name, label, defaultValue = "" }: { name: "minPrice" | "maxPrice"; label: string; defaultValue?: string }) {
  const [raw, setRaw] = useState(() => digits(defaultValue));
  return <label className="currency-filter-field"><span>{label}</span><input
    type="text"
    inputMode="numeric"
    autoComplete="off"
    placeholder="Sem limite"
    value={formatted(raw)}
    data-currency-input={name}
    onChange={(event) => { setRaw(digits(event.target.value)); event.target.setCustomValidity(""); }}
  /><input type="hidden" name={name} value={raw} /></label>;
}

export function validateCurrencyRange(form: HTMLFormElement) {
  const minimum = Number(new FormData(form).get("minPrice") || 0);
  const maximum = Number(new FormData(form).get("maxPrice") || 0);
  const maximumInput = form.querySelector<HTMLInputElement>('[data-currency-input="maxPrice"]');
  if (maximumInput) maximumInput.setCustomValidity(maximum && minimum && maximum < minimum ? "O valor máximo deve ser igual ou superior ao valor mínimo." : "");
  return maximumInput?.reportValidity() ?? true;
}
