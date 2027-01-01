export type DataSourceKind = "manual" | "api" | "feed";
export type IntegrationStatus = "idle" | "syncing" | "healthy" | "degraded" | "disabled";
export type SourceRecordStatus = "pending" | "synchronized" | "modified" | "unavailable" | "error";
export type SyncRunStatus = "running" | "completed" | "partial" | "failed" | "cancelled";

export type CanonicalPropertyField =
  | "title" | "description" | "price" | "price_prefix" | "bedrooms" | "suites"
  | "bathrooms" | "parking_spaces" | "private_area" | "total_area" | "construction_stage"
  | "availability" | "location_id" | "development_id";

export type ExternalPropertyRecord = {
  externalId: string;
  revision?: string;
  updatedAt?: string;
  payload: Readonly<Record<string, unknown>>;
};

export type IntegrationPage = {
  records: ExternalPropertyRecord[];
  nextCursor?: string;
};

export type NormalizedPropertyPatch = Partial<Record<CanonicalPropertyField, string | number | null>>;

export interface PropertySourceAdapter {
  readonly adapterKey: string;
  validateConfiguration(config: Readonly<Record<string, unknown>>): Promise<void>;
  fetchPage(cursor?: string): Promise<IntegrationPage>;
  normalize(record: ExternalPropertyRecord): Promise<NormalizedPropertyPatch>;
}

export type ReconciliationInput = {
  imported: NormalizedPropertyPatch;
  current: NormalizedPropertyPatch;
  manualOverrideFields: ReadonlySet<CanonicalPropertyField>;
};

export function reconcilePropertyFields({ imported, current, manualOverrideFields }: ReconciliationInput) {
  const reconciled: NormalizedPropertyPatch = { ...current };
  for (const [field, value] of Object.entries(imported) as Array<[CanonicalPropertyField, string | number | null]>) {
    if (!manualOverrideFields.has(field)) reconciled[field] = value;
  }
  return reconciled;
}
