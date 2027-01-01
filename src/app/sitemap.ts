import type { MetadataRoute } from "next";
import { propertyRepository } from "@/lib/property-repository";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const properties = (await propertyRepository.list()).filter((property) => property.isDemo === false);
  return [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/imoveis"), changeFrequency: "daily", priority: 0.9 },
    ...properties.map((property) => ({ url: absoluteUrl(`/imoveis/${property.slug}`), lastModified: new Date(property.updatedAt), changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
