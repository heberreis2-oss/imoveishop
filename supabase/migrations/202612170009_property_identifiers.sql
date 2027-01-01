-- Heber Reis Imoveis
-- Identificadores transacionais de imoveis: referencia por tipo e slug unico.
-- Preparada localmente. Nao executar remotamente sem autorizacao explicita.

begin;

alter table public.property_types
  add column reference_prefix text;

update public.property_types
set reference_prefix = case slug
  when 'apartamento' then 'AP'
  when 'casa' then 'CA'
  when 'studio' then 'ST'
  when 'terreno' then 'TE'
  when 'sala-comercial' then 'SC'
  when 'cobertura' then 'CO'
  when 'sobrado' then 'SO'
  when 'comercial' then 'CM'
  when 'rural' then 'RU'
  else upper(left(regexp_replace(slug, '[^a-z0-9]', '', 'g'), 3))
end;

do $$
begin
  if exists (
    select 1 from public.property_types
    where reference_prefix is null
       or reference_prefix !~ '^[A-Z0-9]{2,4}$'
  ) then
    raise exception 'Tipo de imovel sem prefixo de referencia valido';
  end if;

  if exists (
    select reference_prefix
    from public.property_types
    group by reference_prefix
    having count(*) > 1
  ) then
    raise exception 'Prefixos de referencia duplicados; configure-os antes de aplicar';
  end if;
end;
$$;

alter table public.property_types
  alter column reference_prefix set not null,
  add constraint property_types_reference_prefix_format
    check (reference_prefix ~ '^[A-Z0-9]{2,4}$'),
  add constraint property_types_reference_prefix_key
    unique (reference_prefix);

create table public.property_reference_sequences (
  property_type_id uuid primary key
    references public.property_types(id) on delete restrict,
  prefix text not null unique
    check (prefix ~ '^[A-Z0-9]{2,4}$'),
  last_value bigint not null default 0
    check (last_value >= 0),
  updated_at timestamptz not null default now()
);

insert into public.property_reference_sequences(property_type_id, prefix, last_value)
select
  pt.id,
  pt.reference_prefix,
  coalesce((
    select max(substring(p.reference_code from '([0-9]+)$')::bigint)
    from public.properties p
    where p.property_type_id = pt.id
      and p.reference_code ~ ('^' || pt.reference_prefix || '[0-9]+$')
  ), 0)
from public.property_types pt;

alter table public.property_reference_sequences enable row level security;
revoke all on table public.property_reference_sequences from public, anon, authenticated;

create or replace function private.next_property_reference(p_property_type_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_value bigint;
begin
  if not (select private.is_admin()) then
    raise exception 'Acesso administrativo obrigatorio' using errcode = '42501';
  end if;

  update public.property_reference_sequences
  set last_value = last_value + 1,
      updated_at = now()
  where property_type_id = p_property_type_id
  returning prefix, last_value into v_prefix, v_value;

  if not found then
    raise exception 'Tipo de imovel sem sequencia de referencia';
  end if;

  return v_prefix || lpad(v_value::text, 4, '0');
end;
$$;

revoke all on function private.next_property_reference(uuid)
  from public, anon, authenticated;

create or replace function private.prepare_property_identifiers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
  v_suffix integer := 1;
begin
  if tg_op = 'UPDATE' and nullif(btrim(new.reference_code), '') is null then
    new.reference_code := old.reference_code;
  elsif nullif(btrim(new.reference_code), '') is null then
    new.reference_code := private.next_property_reference(new.property_type_id);
  elsif tg_op = 'INSERT' or new.reference_code is distinct from old.reference_code then
    new.reference_code := upper(btrim(new.reference_code));
    if new.reference_code !~ '^[A-Z0-9-]{2,40}$' then
      raise exception 'Codigo de referencia invalido';
    end if;
  end if;

  if tg_op = 'UPDATE' and nullif(btrim(new.slug), '') is null then
    new.slug := old.slug;
  elsif tg_op = 'INSERT' or new.slug is distinct from old.slug then
    v_base := lower(btrim(new.slug));
    if v_base !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
      raise exception 'URL amigavel invalida';
    end if;

    perform pg_advisory_xact_lock(hashtextextended('property-slug:' || v_base, 0));
    v_candidate := v_base;

    while exists (
      select 1 from public.properties p
      where p.slug = v_candidate
        and p.id is distinct from new.id
    ) loop
      v_suffix := v_suffix + 1;
      v_candidate := v_base || '-' || v_suffix::text;
    end loop;

    new.slug := v_candidate;
  end if;

  return new;
end;
$$;

revoke all on function private.prepare_property_identifiers()
  from public, anon, authenticated;

create trigger properties_prepare_identifiers
before insert or update of reference_code, slug, property_type_id
on public.properties
for each row execute function private.prepare_property_identifiers();

comment on column public.property_types.reference_prefix is
  'Prefixo definitivo usado na numeracao sequencial de referencias.';
comment on table public.property_reference_sequences is
  'Sequencias monotonicas por tipo; valores removidos nunca sao reutilizados.';

commit;
