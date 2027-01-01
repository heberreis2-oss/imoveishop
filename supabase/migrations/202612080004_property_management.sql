-- Heber Reis Imóveis — Fase 04.3.2
-- Campos administrativos para cadastro manual. Não cria imóveis nem conecta fornecedores.
begin;

create type public.property_purpose as enum ('sale', 'rent');
create type public.property_modality as enum ('third_party', 'launch');

alter table public.properties
 add column purpose public.property_purpose not null default 'sale',
 add column modality public.property_modality not null default 'third_party',
 add column differentials text;

alter table public.commercial_terms
 add column condominium_fee numeric(14,2) check (condominium_fee is null or condominium_fee >= 0),
 add column property_tax numeric(14,2) check (property_tax is null or property_tax >= 0),
 add column accepts_financing boolean not null default false,
 add column accepts_exchange boolean not null default false;

create table public.property_addresses (
 property_id uuid primary key references public.properties(id) on delete cascade,
 postal_code text check (postal_code is null or postal_code ~ '^[0-9]{8}$'),
 street text,
 street_number text,
 complement text,
 show_public_address boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (street is null or btrim(street) <> ''),
 check (street_number is null or btrim(street_number) <> '')
);

create trigger property_addresses_updated before update on public.property_addresses
 for each row execute function public.set_updated_at();

alter table public.property_addresses enable row level security;
revoke all on table public.property_addresses from anon, authenticated;
grant select, insert, update, delete on table public.property_addresses to authenticated;
create policy property_addresses_admin_all on public.property_addresses for all to authenticated
 using ((select private.is_admin())) with check ((select private.is_admin()));

create index properties_admin_list_idx
 on public.properties(publication_status, availability, purpose, modality, updated_at desc);

create view public.admin_property_catalog with (security_invoker = true) as
select p.id, p.title, p.reference_code, p.slug, p.price, p.purpose, p.modality,
 p.availability, p.publication_status, p.featured, p.updated_at,
 pt.id as property_type_id, pt.name as property_type_name,
 l.city, l.neighborhood,
 ds.id as source_id, ds.name as source_name, ds.kind as source_kind
from public.properties p
join public.property_types pt on pt.id = p.property_type_id
left join public.locations l on l.id = p.location_id
join public.data_sources ds on ds.id = p.primary_source_id
where not p.is_demo;

revoke all on table public.admin_property_catalog from anon, authenticated;
grant select on table public.admin_property_catalog to authenticated;

insert into public.categories(name, slug) values
 ('Lançamentos', 'lancamentos'),
 ('Imóveis na planta', 'imoveis-na-planta'),
 ('Imóveis de terceiros', 'imoveis-de-terceiros'),
 ('Terrenos', 'terrenos'),
 ('Investimentos imobiliários', 'investimentos-imobiliarios')
on conflict (slug) do nothing;

insert into public.property_types(name, slug) values
 ('Apartamento', 'apartamento'), ('Casa', 'casa'), ('Sobrado', 'sobrado'),
 ('Terreno', 'terreno'), ('Comercial', 'comercial'), ('Rural', 'rural')
on conflict (slug) do nothing;

create or replace function public.admin_save_manual_property(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
 v_id uuid := nullif(payload->>'id', '')::uuid;
 v_location_id uuid;
 v_manual_source uuid := '00000000-0000-4000-8000-000000000001';
 v_status public.publication_status := coalesce(nullif(payload->>'publication_status', '')::public.publication_status, 'draft');
begin
 if not (select private.is_admin()) then raise exception 'Acesso administrativo obrigatório' using errcode = '42501'; end if;

 if v_id is not null then
  select p.location_id into v_location_id
  from public.properties p join public.data_sources ds on ds.id = p.primary_source_id
  where p.id = v_id and ds.code = 'manual';
  if not found then raise exception 'Imóvel manual não encontrado'; end if;
 end if;

 if v_location_id is null then
  insert into public.locations(city, state, neighborhood, address_public, latitude, longitude)
  values (btrim(payload->>'city'), upper(payload->>'state'), nullif(btrim(payload->>'neighborhood'), ''),
   case when coalesce((payload->>'show_public_address')::boolean, false) then nullif(btrim(payload->>'public_address'), '') else null end,
   nullif(payload->>'latitude', '')::numeric, nullif(payload->>'longitude', '')::numeric)
  returning id into v_location_id;
 else
  update public.locations set city=btrim(payload->>'city'), state=upper(payload->>'state'),
   neighborhood=nullif(btrim(payload->>'neighborhood'), ''),
   address_public=case when coalesce((payload->>'show_public_address')::boolean, false) then nullif(btrim(payload->>'public_address'), '') else null end,
   latitude=nullif(payload->>'latitude', '')::numeric, longitude=nullif(payload->>'longitude', '')::numeric
  where id=v_location_id;
 end if;

 if v_id is null then
  insert into public.properties(category_id, property_type_id, location_id, reference_code, slug, title, description,
   differentials, price, bedrooms, suites, bathrooms, parking_spaces, private_area, total_area, availability,
   publication_status, published_at, purpose, modality, primary_source_id)
  values ((payload->>'category_id')::uuid, (payload->>'property_type_id')::uuid, v_location_id,
   btrim(payload->>'reference_code'), btrim(payload->>'slug'), btrim(payload->>'title'), btrim(payload->>'description'),
   nullif(btrim(payload->>'differentials'), ''), nullif(payload->>'price', '')::numeric,
   nullif(payload->>'bedrooms', '')::smallint, nullif(payload->>'suites', '')::smallint,
   nullif(payload->>'bathrooms', '')::smallint, nullif(payload->>'parking_spaces', '')::smallint,
   nullif(payload->>'private_area', '')::numeric, nullif(payload->>'total_area', '')::numeric,
   (payload->>'availability')::public.availability_status, v_status,
   case when v_status='published' then now() else null end,
   (payload->>'purpose')::public.property_purpose, (payload->>'modality')::public.property_modality, v_manual_source)
  returning id into v_id;
  insert into public.property_source_records(property_id, source_id, status, last_seen_at, last_synced_at)
  values(v_id, v_manual_source, 'synchronized', now(), now());
 else
  update public.properties set category_id=(payload->>'category_id')::uuid, property_type_id=(payload->>'property_type_id')::uuid,
   location_id=v_location_id, reference_code=btrim(payload->>'reference_code'), slug=btrim(payload->>'slug'),
   title=btrim(payload->>'title'), description=btrim(payload->>'description'), differentials=nullif(btrim(payload->>'differentials'), ''),
   price=nullif(payload->>'price', '')::numeric, bedrooms=nullif(payload->>'bedrooms', '')::smallint,
   suites=nullif(payload->>'suites', '')::smallint, bathrooms=nullif(payload->>'bathrooms', '')::smallint,
   parking_spaces=nullif(payload->>'parking_spaces', '')::smallint, private_area=nullif(payload->>'private_area', '')::numeric,
   total_area=nullif(payload->>'total_area', '')::numeric, availability=(payload->>'availability')::public.availability_status,
   publication_status=v_status,
   published_at=case when v_status='published' then coalesce(published_at, now()) else null end,
   purpose=(payload->>'purpose')::public.property_purpose, modality=(payload->>'modality')::public.property_modality
  where id=v_id;
 end if;

 insert into public.property_addresses(property_id, postal_code, street, street_number, complement, show_public_address)
 values(v_id, nullif(payload->>'postal_code',''), nullif(btrim(payload->>'street'),''), nullif(btrim(payload->>'street_number'),''),
  nullif(btrim(payload->>'complement'),''), coalesce((payload->>'show_public_address')::boolean,false))
 on conflict(property_id) do update set postal_code=excluded.postal_code, street=excluded.street,
  street_number=excluded.street_number, complement=excluded.complement, show_public_address=excluded.show_public_address;

 insert into public.commercial_terms(property_id, condominium_fee, property_tax, accepts_financing, accepts_exchange, notes, is_public)
 values(v_id, nullif(payload->>'condominium_fee','')::numeric, nullif(payload->>'property_tax','')::numeric,
  coalesce((payload->>'accepts_financing')::boolean,false), coalesce((payload->>'accepts_exchange')::boolean,false),
  nullif(btrim(payload->>'commercial_notes'),''), coalesce((payload->>'terms_public')::boolean,false))
 on conflict(property_id) do update set condominium_fee=excluded.condominium_fee, property_tax=excluded.property_tax,
  accepts_financing=excluded.accepts_financing, accepts_exchange=excluded.accepts_exchange,
  notes=excluded.notes, is_public=excluded.is_public;

 delete from public.property_features where property_id=v_id;
 insert into public.property_features(property_id, feature_id)
 select v_id, value::uuid from jsonb_array_elements_text(coalesce(payload->'feature_ids','[]'::jsonb));
 return v_id;
end;
$$;

revoke all on function public.admin_save_manual_property(jsonb) from public, anon;
grant execute on function public.admin_save_manual_property(jsonb) to authenticated;

comment on table public.property_addresses is 'Endereço estruturado privado. O site público usa somente locations.address_public quando autorizado.';
comment on column public.properties.purpose is 'Finalidade comercial independente da categoria do imóvel.';
comment on column public.properties.modality is 'Modalidade operacional; não representa a origem de integração.';
comment on view public.admin_property_catalog is 'Projeção administrativa protegida pelas RLS security_invoker das tabelas de origem.';
comment on function public.admin_save_manual_property(jsonb) is 'Salvamento atômico de imóvel manual; SECURITY INVOKER e autorização administrativa explícita.';

commit;
