-- Heber Reis Imóveis — Fase 03
-- Execute manualmente no SQL Editor. Não contém dados demonstrativos.
begin;

create extension if not exists pgcrypto;

create type public.publication_status as enum ('draft','review','published','archived');
create type public.availability_status as enum ('available','reserved','sold','unavailable','on_request');
create type public.media_kind as enum ('photo','floor_plan','document');

create table public.categories (id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'), created_at timestamptz not null default now());
create table public.property_types (id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'));
create table public.builders (id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique, website_url text, created_at timestamptz not null default now());
create table public.locations (id uuid primary key default gen_random_uuid(), city text not null, state char(2) not null default 'PR', neighborhood text, address_public text, latitude numeric(9,6) check (latitude between -90 and 90), longitude numeric(9,6) check (longitude between -180 and 180), unique(city,state,neighborhood,address_public));
create table public.developments (id uuid primary key default gen_random_uuid(), builder_id uuid references public.builders(id) on delete set null, name text not null, slug text not null unique, description text, delivery_date date, publication_status public.publication_status not null default 'draft', is_demo boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.properties (
 id uuid primary key default gen_random_uuid(), development_id uuid references public.developments(id) on delete set null,
 category_id uuid not null references public.categories(id), property_type_id uuid not null references public.property_types(id), location_id uuid references public.locations(id) on delete set null,
 reference_code text not null unique, slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'), title text not null, description text not null,
 price numeric(14,2) check (price is null or price >= 0), price_prefix text, bedrooms smallint check (bedrooms >= 0), suites smallint check (suites >= 0), bathrooms smallint check (bathrooms >= 0), parking_spaces smallint check (parking_spaces >= 0),
 private_area numeric(10,2) check (private_area > 0), total_area numeric(10,2) check (total_area > 0), construction_stage text,
 availability public.availability_status not null default 'available', publication_status public.publication_status not null default 'draft', featured boolean not null default false, is_demo boolean not null default false,
 published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (publication_status <> 'published' or published_at is not null)
);
create table public.commercial_terms (id uuid primary key default gen_random_uuid(), property_id uuid not null unique references public.properties(id) on delete cascade, down_payment numeric(14,2) check (down_payment >= 0), installment_count smallint check (installment_count > 0), installment_amount numeric(14,2) check (installment_amount >= 0), reinforcement_count smallint check (reinforcement_count > 0), reinforcement_amount numeric(14,2) check (reinforcement_amount >= 0), financing_balance numeric(14,2) check (financing_balance >= 0), notes text, is_public boolean not null default false);
create table public.property_media (id uuid primary key default gen_random_uuid(), property_id uuid not null references public.properties(id) on delete cascade, kind public.media_kind not null, storage_bucket text not null check (storage_bucket in ('property-photos','property-floor-plans','property-materials')), storage_path text not null, alt_text text, sort_order smallint not null default 0, is_public boolean not null default false, unique(storage_bucket,storage_path));
create table public.property_videos (id uuid primary key default gen_random_uuid(), property_id uuid not null references public.properties(id) on delete cascade, external_url text not null check (external_url ~ '^https://'), title text, sort_order smallint not null default 0);
create table public.features (id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique, kind text not null check (kind in ('feature','differential','infrastructure')));
create table public.property_features (property_id uuid references public.properties(id) on delete cascade, feature_id uuid references public.features(id) on delete cascade, primary key(property_id,feature_id));
create table public.floor_plan_options (id uuid primary key default gen_random_uuid(), development_id uuid not null references public.developments(id) on delete cascade, name text not null, private_area numeric(10,2) check (private_area > 0), bedrooms smallint check (bedrooms >= 0), suites smallint check (suites >= 0), parking_spaces smallint check (parking_spaces >= 0), base_price numeric(14,2) check (base_price >= 0), availability public.availability_status not null default 'on_request', is_public boolean not null default false);
create table public.units (id uuid primary key default gen_random_uuid(), floor_plan_id uuid not null references public.floor_plan_options(id) on delete cascade, property_id uuid unique references public.properties(id) on delete set null, unit_label text not null, floor_label text, price numeric(14,2) check (price >= 0), availability public.availability_status not null default 'available', is_public boolean not null default false, unique(floor_plan_id,unit_label));
create table public.site_settings (key text primary key, value jsonb not null, is_public boolean not null default false, updated_at timestamptz not null default now());

create index properties_public_catalog_idx on public.properties(publication_status,availability,created_at desc);
create index properties_filters_idx on public.properties(category_id,property_type_id,price,bedrooms,suites,parking_spaces,private_area);
create index properties_location_idx on public.properties(location_id);
create index property_media_property_idx on public.property_media(property_id,kind,sort_order);
create index property_features_feature_idx on public.property_features(feature_id);
create index developments_public_idx on public.developments(publication_status);

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at=now(); return new; end $$;
create trigger properties_updated before update on public.properties for each row execute function public.set_updated_at();
create trigger developments_updated before update on public.developments for each row execute function public.set_updated_at();

alter table public.categories enable row level security; alter table public.property_types enable row level security; alter table public.builders enable row level security; alter table public.locations enable row level security; alter table public.developments enable row level security; alter table public.properties enable row level security; alter table public.commercial_terms enable row level security; alter table public.property_media enable row level security; alter table public.property_videos enable row level security; alter table public.features enable row level security; alter table public.property_features enable row level security; alter table public.floor_plan_options enable row level security; alter table public.units enable row level security; alter table public.site_settings enable row level security;

revoke all on table
 public.categories,public.property_types,public.builders,public.locations,public.developments,public.properties,
 public.commercial_terms,public.property_media,public.property_videos,public.features,public.property_features,
 public.floor_plan_options,public.units,public.site_settings
from anon,authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.categories,public.property_types,public.builders,public.locations,public.developments,public.properties,public.commercial_terms,public.property_media,public.property_videos,public.features,public.property_features,public.floor_plan_options,public.units,public.site_settings to anon,authenticated;

create policy categories_public_read on public.categories for select to anon,authenticated using (true);
create policy property_types_public_read on public.property_types for select to anon,authenticated using (true);
create policy properties_published_read on public.properties for select to anon,authenticated using (
 publication_status='published' and not is_demo and (
  development_id is null or exists(select 1 from public.developments d where d.id=development_id and d.publication_status='published' and not d.is_demo)
 )
);
create policy developments_published_read on public.developments for select to anon,authenticated using (publication_status='published' and not is_demo);
create policy builders_published_read on public.builders for select to anon,authenticated using (exists(select 1 from public.developments d where d.builder_id=builders.id and d.publication_status='published' and not d.is_demo));
create policy locations_published_read on public.locations for select to anon,authenticated using (exists(select 1 from public.properties p left join public.developments d on d.id=p.development_id where p.location_id=locations.id and p.publication_status='published' and not p.is_demo and (p.development_id is null or (d.publication_status='published' and not d.is_demo))));
create policy terms_public_read on public.commercial_terms for select to anon,authenticated using (is_public and exists(select 1 from public.properties p left join public.developments d on d.id=p.development_id where p.id=property_id and p.publication_status='published' and not p.is_demo and (p.development_id is null or (d.publication_status='published' and not d.is_demo))));
create policy media_public_read on public.property_media for select to anon,authenticated using (is_public and exists(select 1 from public.properties p left join public.developments d on d.id=p.development_id where p.id=property_id and p.publication_status='published' and not p.is_demo and (p.development_id is null or (d.publication_status='published' and not d.is_demo))));
create policy videos_public_read on public.property_videos for select to anon,authenticated using (exists(select 1 from public.properties p left join public.developments d on d.id=p.development_id where p.id=property_id and p.publication_status='published' and not p.is_demo and (p.development_id is null or (d.publication_status='published' and not d.is_demo))));
create policy features_public_read on public.features for select to anon,authenticated using (exists(select 1 from public.property_features pf join public.properties p on p.id=pf.property_id left join public.developments d on d.id=p.development_id where pf.feature_id=features.id and p.publication_status='published' and not p.is_demo and (p.development_id is null or (d.publication_status='published' and not d.is_demo))));
create policy property_features_public_read on public.property_features for select to anon,authenticated using (exists(select 1 from public.properties p left join public.developments d on d.id=p.development_id where p.id=property_id and p.publication_status='published' and not p.is_demo and (p.development_id is null or (d.publication_status='published' and not d.is_demo))));
create policy floor_plans_public_read on public.floor_plan_options for select to anon,authenticated using (is_public and exists(select 1 from public.developments d where d.id=development_id and d.publication_status='published' and not d.is_demo));
create policy units_public_read on public.units for select to anon,authenticated using (
 is_public and exists(
  select 1 from public.floor_plan_options fp join public.developments d on d.id=fp.development_id
  where fp.id=floor_plan_id and fp.is_public and d.publication_status='published' and not d.is_demo
 ) and (
  property_id is null or exists(
   select 1 from public.properties p left join public.developments pd on pd.id=p.development_id
   where p.id=property_id and p.publication_status='published' and not p.is_demo
    and (p.development_id is null or (pd.publication_status='published' and not pd.is_demo))
  )
 )
);
create policy site_settings_public_read on public.site_settings for select to anon,authenticated using (is_public);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('property-photos','property-photos',false,10485760,array['image/jpeg','image/png','image/webp','image/avif']),
 ('property-floor-plans','property-floor-plans',false,15728640,array['image/jpeg','image/png','image/webp','application/pdf']),
 ('property-materials','property-materials',false,20971520,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy published_property_files_read on storage.objects for select to anon,authenticated using (
 exists(
  select 1 from public.property_media m
  join public.properties p on p.id=m.property_id
  left join public.developments d on d.id=p.development_id
  where m.storage_bucket=storage.objects.bucket_id and m.storage_path=storage.objects.name and m.is_public
   and p.publication_status='published' and not p.is_demo
   and (p.development_id is null or (d.publication_status='published' and not d.is_demo))
 )
);
-- Nenhuma policy INSERT/UPDATE/DELETE: uploads e mutações permanecem bloqueados.

commit;
