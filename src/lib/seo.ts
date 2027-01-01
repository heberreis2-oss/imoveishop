import type { Property } from "@/data/properties";

export const SITE_URL = "https://heber-reis-imoveis.heberreis2.workers.dev";
export const SITE_NAME = "Heber Reis Imóveis";

export function absoluteUrl(path = "/") {
  return new URL(path, SITE_URL).toString();
}

export function propertyStructuredData(property: Property) {
  if (property.isDemo !== false) return null;
  const availability = property.availability === "Vendido" || property.availability === "Indisponível"
    ? "https://schema.org/OutOfStock" : "https://schema.org/InStock";
  return {
    "@context": "https://schema.org", "@type": "Product", name: property.title,
    description: property.description, url: absoluteUrl(`/imoveis/${property.slug}`),
    sku: property.reference, category: property.category,
    ...(property.photos[0] ? { image: property.photos[0] } : {}),
    additionalProperty: [
      { "@type": "PropertyValue", name: "Tipo", value: property.type },
      { "@type": "PropertyValue", name: "Cidade", value: property.city },
      { "@type": "PropertyValue", name: "Bairro", value: property.neighborhood },
      ...(property.privateArea ? [{ "@type": "PropertyValue", name: "Área privativa", value: property.privateArea, unitText: "m²" }] : []),
      ...(property.bedrooms ? [{ "@type": "PropertyValue", name: "Dormitórios", value: property.bedrooms }] : []),
      ...(property.parkingSpaces ? [{ "@type": "PropertyValue", name: "Vagas", value: property.parkingSpaces }] : []),
    ],
    offers: {
      "@type": "Offer", price: property.price, priceCurrency: "BRL", availability,
      url: absoluteUrl(`/imoveis/${property.slug}`),
      seller: { "@type": "RealEstateAgent", name: "Heber Reis", telephone: "+55 44 99956-9637" },
    },
  };
}

export function serializeJsonLd(value: object) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
