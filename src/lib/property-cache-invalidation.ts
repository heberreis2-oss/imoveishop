export type PathRevalidator = (
  path: string,
  type?: "page" | "layout",
) => void;

export const publicPropertyRevalidationTargets = [
  { path: "/" },
  { path: "/imoveis" },
  { path: "/lancamentos" },
  { path: "/imoveis/[slug]", type: "page" as const },
] as const;

export function revalidatePublicPropertyPages(revalidate: PathRevalidator) {
  for (const target of publicPropertyRevalidationTargets) {
    revalidate(target.path, "type" in target ? target.type : undefined);
  }
}
