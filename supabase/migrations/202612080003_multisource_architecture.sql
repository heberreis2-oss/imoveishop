-- Heber Reis Imóveis — Fase 04.3, bloco 1
-- Arquitetura multifonte desacoplada. Não conecta fornecedores nem importa dados.
begin;

create type public.data_source_kind as enum ('manual', 'api', 'feed');
create type public.integration_status as enum ('idle', 'syncing', 'healthy', 'degraded', 'disabled');
create type public.source_record_status as enum ('pending', 'synchronized', 'modified', 'unavailable', 'error');
create type public.sync_run_status as enum ('running', 'completed', 'partial', 'failed', 'cancelled');
create type public.sync_item_outcome as enum ('created', 'updated', 'unchanged', 'unavailable', 'skipped', 'failed');

create table public.data_sources (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check (code ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
 name text not null,
 kind public.data_source_kind not null,
 adapter_key text check (adapter_key is null or adapter_key ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
 status public.integration_status not null default 'idle',
 is_enabled boolean not null default true,
 public_config jsonb not null default '{}'::jsonb check (jsonb_typeof(public_config) = 'object'),
 secret_reference text,
 last_sync_at timestamptz,
 last_success_at timestamptz,
 last_error_at timestamptz,
 last_error text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((kind = 'manual' and adapter_key is null and secret_reference is null) or kind <> 'manual')
);

insert into public.data_sources (id, code, name, kind, status)
values ('00000000-0000-4000-8000-000000000001', 'manual', 'Cadastro manual', 'manual', 'healthy');

alter table public.properties
 add column primary_source_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.data_sources(id) on delete restrict;

create table public.property_source_records (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete cascade,
 source_id uuid not null references public.data_sources(id) on delete restrict,
 external_id text,
 source_revision text,
 imported_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(imported_payload) = 'object'),
 imported_hash text,
 manual_override_fields text[] not null default '{}',
 status public.source_record_status not null default 'pending',
 source_updated_at timestamptz,
 first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz,
 last_synced_at timestamptz,
 unavailable_since timestamptz,
 last_error text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (property_id, source_id),
 check (external_id is null or btrim(external_id) <> ''),
 check (array_position(manual_override_fields, null) is null),
 check ((status = 'unavailable') = (unavailable_since is not null))
);

create unique index property_source_external_identity_idx
 on public.property_source_records(source_id, external_id)
 where external_id is not null;
create index property_source_sync_queue_idx
 on public.property_source_records(source_id, status, last_synced_at);
create index properties_primary_source_idx on public.properties(primary_source_id);

insert into public.property_source_records (property_id, source_id, status, last_seen_at, last_synced_at)
select id, '00000000-0000-4000-8000-000000000001', 'synchronized', created_at, updated_at
from public.properties;

create table public.integration_sync_runs (
 id uuid primary key default gen_random_uuid(),
 source_id uuid not null references public.data_sources(id) on delete restrict,
 status public.sync_run_status not null default 'running',
 trigger_kind text not null check (trigger_kind in ('manual', 'scheduled', 'webhook')),
 cursor_started text,
 cursor_finished text,
 records_read integer not null default 0 check (records_read >= 0),
 records_created integer not null default 0 check (records_created >= 0),
 records_updated integer not null default 0 check (records_updated >= 0),
 records_failed integer not null default 0 check (records_failed >= 0),
 error_summary text,
 started_at timestamptz not null default now(),
 finished_at timestamptz,
 created_by uuid references auth.users(id) on delete set null,
 check ((status = 'running' and finished_at is null) or (status <> 'running' and finished_at is not null))
);

create table public.integration_sync_items (
 id bigint generated always as identity primary key,
 run_id uuid not null references public.integration_sync_runs(id) on delete cascade,
 source_record_id uuid references public.property_source_records(id) on delete set null,
 external_id text,
 outcome public.sync_item_outcome not null,
 message text,
 occurred_at timestamptz not null default now(),
 check (external_id is null or btrim(external_id) <> '')
);

create index integration_sync_runs_source_idx on public.integration_sync_runs(source_id, started_at desc);
create index integration_sync_items_run_idx on public.integration_sync_items(run_id, occurred_at);

create trigger data_sources_updated before update on public.data_sources for each row execute function public.set_updated_at();
create trigger property_source_records_updated before update on public.property_source_records for each row execute function public.set_updated_at();

alter table public.data_sources enable row level security;
alter table public.property_source_records enable row level security;
alter table public.integration_sync_runs enable row level security;
alter table public.integration_sync_items enable row level security;

revoke all on table public.data_sources, public.property_source_records, public.integration_sync_runs, public.integration_sync_items from anon, authenticated;
grant select, insert, update, delete on table public.data_sources, public.property_source_records, public.integration_sync_runs, public.integration_sync_items to authenticated;
grant usage, select on sequence public.integration_sync_items_id_seq to authenticated;

create policy data_sources_admin_all on public.data_sources for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy property_source_records_admin_all on public.property_source_records for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy integration_sync_runs_admin_all on public.integration_sync_runs for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy integration_sync_items_admin_all on public.integration_sync_items for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

comment on column public.data_sources.public_config is 'Configuração não sigilosa. Credenciais nunca devem ser armazenadas nesta coluna.';
comment on column public.data_sources.secret_reference is 'Referência opaca para futuro cofre de segredos; nunca o valor da credencial.';
comment on column public.property_source_records.imported_payload is 'Último espelho bruto recebido da fonte; não é publicado diretamente.';
comment on column public.property_source_records.manual_override_fields is 'Campos canônicos protegidos contra sobrescrita por sincronizações futuras.';
comment on column public.properties.primary_source_id is 'Origem principal para identificação administrativa; publicação continua controlada por publication_status.';

commit;
