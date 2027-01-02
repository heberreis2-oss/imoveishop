// Lançamentos adicionados manualmente pelo painel (aba Lançamentos).
//
// Diferente dos 33 do código (src/data/launches.ts), o lançamento manual
// nasce como registro real no Supabase: categoria "Lançamentos", modalidade
// "launch", vinculado a um empreendimento (developments) da construtora
// (builders). Assim ele reaproveita página de detalhe, fotos no Storage,
// formulário de lead (UUID estável) e edição/exclusão do painel.

export type ManualLaunchStage = "em-obras" | "entregue";

export const MANUAL_LAUNCH_STAGES: Record<ManualLaunchStage, string> = {
  "em-obras": "Em obras",
  entregue: "Pronto",
};

export function manualLaunchStageLabel(value: string): string | null {
  return value === "em-obras" || value === "entregue" ? MANUAL_LAUNCH_STAGES[value] : null;
}

export function slugifyLaunch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

// Primeiro slug livre a partir do nome: "residencial-x", "residencial-x-2", ...
export function uniqueLaunchSlug(title: string, taken: ReadonlySet<string>): string {
  const base = slugifyLaunch(title) || "lancamento";
  if (!taken.has(base)) return base;
  for (let suffix = 2; suffix < 1000; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export type ManualLaunchInput = {
  title: string;
  builder: string;
  price: number;
  description: string;
  neighborhood: string;
  city: string;
  stage: ManualLaunchStage;
  bedrooms?: number;
  suites?: number;
  parkingSpaces?: number;
  privateArea?: number;
};

export function validateManualLaunch(input: Partial<ManualLaunchInput>): string | null {
  if (!input.title?.trim()) return "Informe o nome do empreendimento.";
  if (!input.builder?.trim()) return "Informe a construtora.";
  if (!input.description?.trim()) return "Informe a descrição.";
  if (!input.city?.trim()) return "Informe a cidade.";
  if (!Number.isFinite(input.price) || (input.price ?? 0) <= 0) return "Informe um preço válido, ex.: 385.000";
  if (input.stage !== "em-obras" && input.stage !== "entregue") return "Selecione a etapa (em obras ou entregue).";
  for (const [label, value] of [
    ["dormitórios", input.bedrooms],
    ["suítes", input.suites],
    ["vagas", input.parkingSpaces],
  ] as const) {
    if (value !== undefined && (!Number.isInteger(value) || value < 0 || value > 30)) {
      return `Informe um número válido de ${label}.`;
    }
  }
  if (input.privateArea !== undefined && (!Number.isFinite(input.privateArea) || input.privateArea <= 0)) {
    return "Informe uma área válida em m².";
  }
  return null;
}
