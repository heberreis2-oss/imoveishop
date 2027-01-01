-- Heber Reis Imoveis
-- Fase 04.3.2-B.1 - Privacidade de coordenadas

begin;

lock table public.properties, public.locations,
    public.property_addresses in access exclusive mode;

do $$
begin
    if exists (select 1 from public.properties)
       or exists (select 1 from public.locations)
       or exists (select 1 from public.property_addresses)
    then
        raise exception 'Banco nao vazio. Revisao de migracao obrigatoria.';
    end if;
end;
$$;

alter table public.property_addresses
    add column latitude numeric(9,6)
        check (latitude between -90 and 90),
    add column longitude numeric(9,6)
        check (longitude between -180 and 180),
    add constraint private_coordinates_pair
        check ((latitude is null) = (longitude is null));

-- Permite imoveis distintos no mesmo endereco.
alter table public.locations
    drop constraint locations_city_state_neighborhood_address_public_key;

-- Impede compartilhamento do registro de localizacao.
create unique index properties_unique_location
    on public.properties(location_id)
    where location_id is not null;

-- Impede coordenadas publicas sem endereco publico.
alter table public.locations
    add constraint public_coordinates_require_address
    check (
        (latitude is null and longitude is null)
        or (
            latitude is not null
            and longitude is not null
            and address_public is not null
            and btrim(address_public) <> ''
        )
    );

-- Verifica autorizacao para exposicao da localizacao.
create or replace function private.location_public_allowed(
    p_location_id uuid
)
returns boolean
language sql
stable
security definer
set search_path=''
as $$
    select exists (
        select 1
        from public.properties p
        join public.property_addresses a
            on a.property_id = p.id
        join public.locations l
            on l.id = p.location_id
        where p.location_id = p_location_id
          and p.publication_status = 'published'
          and not p.is_demo
          and a.show_public_address = true
          and l.latitude is not distinct from a.latitude
          and l.longitude is not distinct from a.longitude
          and l.address_public is not distinct from
              nullif(concat_ws(', ',
                  nullif(btrim(a.street), ''),
                  nullif(btrim(a.street_number), ''),
                  nullif(btrim(l.neighborhood), ''),
                  btrim(l.city),
                  btrim(l.state)
              ), '')
    );
$$;

revoke all on function
    private.location_public_allowed(uuid)
    from public, anon, authenticated;

grant usage on schema private to anon;

grant execute on function
    private.location_public_allowed(uuid)
    to anon, authenticated;

-- Protecao de leitura para visitantes.
create policy locations_privacy_guard_anon
on public.locations
as restrictive
for select
to anon
using (
    (
        latitude is null
        and longitude is null
        and address_public is null
    )
    or private.location_public_allowed(id)
);

-- Protecao de leitura para usuarios autenticados.
create policy locations_privacy_guard_authenticated
on public.locations
as restrictive
for select
to authenticated
using (
    (select private.is_admin())
    or (
        latitude is null
        and longitude is null
        and address_public is null
    )
    or private.location_public_allowed(id)
);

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
   case when coalesce((payload->>'show_public_address')::boolean, false) then nullif(payload->>'latitude', '')::numeric else null end, case when coalesce((payload->>'show_public_address')::boolean, false) then nullif(payload->>'longitude', '')::numeric else null end)
  returning id into v_location_id;
 else
  update public.locations set city=btrim(payload->>'city'), state=upper(payload->>'state'),
   neighborhood=nullif(btrim(payload->>'neighborhood'), ''),
   address_public=case when coalesce((payload->>'show_public_address')::boolean, false) then nullif(btrim(payload->>'public_address'), '') else null end,
   latitude=case when coalesce((payload->>'show_public_address')::boolean, false) then nullif(payload->>'latitude', '')::numeric else null end, longitude=case when coalesce((payload->>'show_public_address')::boolean, false) then nullif(payload->>'longitude', '')::numeric else null end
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

 insert into public.property_addresses(property_id, postal_code, street, street_number, complement, show_public_address, latitude, longitude)
 values(v_id, nullif(payload->>'postal_code',''), nullif(btrim(payload->>'street'),''), nullif(btrim(payload->>'street_number'),''),
  nullif(btrim(payload->>'complement'),''), coalesce((payload->>'show_public_address')::boolean,false), nullif(payload->>'latitude','')::numeric, nullif(payload->>'longitude','')::numeric)
 on conflict(property_id) do update set postal_code=excluded.postal_code, street=excluded.street,
  street_number=excluded.street_number, complement=excluded.complement, show_public_address=excluded.show_public_address, latitude=excluded.latitude, longitude=excluded.longitude;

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

revoke all on function
    public.admin_save_manual_property(jsonb)
    from public, anon;

grant execute on function
    public.admin_save_manual_property(jsonb)
    to authenticated;

commit;