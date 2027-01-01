begin;

insert into public.property_types (name, slug, reference_prefix)
values
  ('Kitnet', 'kitnet', 'KI'),
  ('Studio', 'studio', 'ST'),
  ('Loft', 'loft', 'LF'),
  ('Cobertura', 'cobertura', 'CO'),
  ('Galpão', 'galpao', 'GA'),
  ('Sala comercial', 'sala-comercial', 'SC'),
  ('Salão comercial', 'salao-comercial', 'SL')
on conflict (slug) do nothing;

do $$
declare
  v_expected constant jsonb := jsonb_build_object(
    'kitnet', 'KI',
    'studio', 'ST',
    'loft', 'LF',
    'cobertura', 'CO',
    'galpao', 'GA',
    'sala-comercial', 'SC',
    'salao-comercial', 'SL'
  );
  v_slug text;
  v_prefix text;
begin
  for v_slug, v_prefix in
    select key, value #>> '{}'
    from jsonb_each(v_expected)
  loop
    if not exists (
      select 1
      from public.property_types
      where slug = v_slug
        and reference_prefix = v_prefix
    ) then
      raise exception 'Conflito no tipo de imóvel % ou no prefixo %', v_slug, v_prefix;
    end if;
  end loop;
end
$$;

insert into public.property_reference_sequences (property_type_id, prefix, last_value)
select
  pt.id,
  pt.reference_prefix,
  coalesce((
    select max(substring(p.reference_code from '([0-9]+)$')::bigint)
    from public.properties p
    where p.property_type_id = pt.id
      and p.reference_code ~ ('^' || pt.reference_prefix || '[0-9]+$')
  ), 0)
from public.property_types pt
where pt.slug in (
  'kitnet',
  'studio',
  'loft',
  'cobertura',
  'galpao',
  'sala-comercial',
  'salao-comercial'
)
on conflict (property_type_id) do nothing;

commit;
