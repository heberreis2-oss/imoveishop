begin;

alter table public.properties
  add column built_area numeric(10,2) check (built_area is null or built_area > 0),
  add column land_area numeric(10,2) check (land_area is null or land_area > 0),
  add column frontage numeric(10,2) check (frontage is null or frontage > 0),
  add column depth numeric(10,2) check (depth is null or depth > 0),
  add column floor_number smallint check (floor_number is null or floor_number >= 0),
  add column half_bathrooms smallint check (half_bathrooms is null or half_bathrooms >= 0),
  add column furnished boolean,
  add column deeded boolean,
  add column registered boolean,
  add column terrain_profile text check (terrain_profile is null or char_length(terrain_profile) <= 80),
  add column documentation_notes text check (documentation_notes is null or char_length(documentation_notes) <= 1000);

alter table public.features add column section text;
update public.features set section = case kind
  when 'infrastructure' then 'condominium'
  when 'differential' then 'other'
  else 'private'
end where section is null;
alter table public.features alter column section set not null;
alter table public.features add constraint features_section_check
  check (section in ('private','condominium','room','other','proximity'));

create table public.feature_property_types (
  feature_id uuid not null references public.features(id) on delete cascade,
  property_type_id uuid not null references public.property_types(id) on delete cascade,
  primary key(feature_id,property_type_id)
);

create table public.property_proximities (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  distance text check (distance is null or char_length(btrim(distance)) <= 60),
  sort_order smallint not null default 0,
  unique(property_id,name)
);

create index property_proximities_property_idx on public.property_proximities(property_id,sort_order);
create index feature_property_types_type_idx on public.feature_property_types(property_type_id,feature_id);

alter table public.feature_property_types enable row level security;
alter table public.property_proximities enable row level security;

grant select on public.feature_property_types,public.property_proximities to anon,authenticated;
grant insert,update,delete on public.feature_property_types,public.property_proximities to authenticated;

create policy feature_property_types_public_read on public.feature_property_types for select to anon,authenticated
  using (exists(select 1 from public.features f where f.id=feature_id));
create policy feature_property_types_admin_all on public.feature_property_types for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy property_proximities_public_read on public.property_proximities for select to anon,authenticated
  using (exists(select 1 from public.properties p left join public.developments d on d.id=p.development_id
    where p.id=property_id and p.publication_status='published' and not p.is_demo
      and (p.development_id is null or (d.publication_status='published' and not d.is_demo))));
create policy property_proximities_admin_all on public.property_proximities for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

comment on column public.features.section is 'Seção pública: privativa, condomínio, cômodo, outras informações ou proximidade.';
comment on table public.feature_property_types is 'Aplicabilidade opcional de características por tipo; ausência de vínculo significa opção geral.';
comment on table public.property_proximities is 'Proximidades informadas manualmente, com distância textual opcional e sem geolocalização privada.';

commit;
