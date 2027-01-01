-- LIMPEZA SELETIVA dos dois cadastros fictícios confirmados na consulta 019.
-- NÃO EXECUTAR sem conferir novamente os IDs e nomes abaixo.
begin;

create temporary table cleanup_targets (
  lead_id uuid primary key,
  expected_name text not null
) on commit drop;

insert into cleanup_targets (lead_id, expected_name) values
  ('742793db-1829-4d7b-a210-43b86224f343', 'Teste Novo Cliente'),
  ('faca8a3a-1d79-4522-8309-2a9a634a3f1d', 'TESTE RECORRENCIA HEBER REIS');

select set_config('heber_reis_integration.cleanup_membership_added', 'false', true);

do $$
begin
  if not pg_has_role(session_user, 'heber_reis_integration_owner', 'SET') then
    execute format('grant heber_reis_integration_owner to %I with inherit false, set true', session_user);
    perform set_config('heber_reis_integration.cleanup_membership_added', 'true', true);
  end if;
end
$$;

grant select on cleanup_targets to heber_reis_integration_owner;
set role heber_reis_integration_owner;

do $$
declare
  unsafe_count integer;
begin
  if (select count(*) from cleanup_targets) <> 2
     or (select count(*) from public.app_69cc5d8d80_leads l join cleanup_targets t on t.lead_id = l.id) <> 2 then
    raise exception 'Os dois IDs confirmados não correspondem a dois leads existentes';
  end if;

  select count(*) into unsafe_count
  from public.app_69cc5d8d80_leads l
  join cleanup_targets t on t.lead_id = l.id
  where l.origem is distinct from 'heber-reis-imoveis'
     or lower(btrim(l.nome)) is distinct from lower(t.expected_name)
     or not (
       coalesce(l.email, '') ilike '%@example.invalid'
       or coalesce(l.email, '') ilike 'teste%'
       or l.nome ilike 'teste%'
       or coalesce(l.resumo, '') ~* '(teste|fictício|ficticio)'
       or coalesce(l.observacoes, '') ~* '(teste|fictício|ficticio)'
       or exists (
         select 1 from heber_reis_integration.lead_interests i
         where i.lead_id = l.id
           and coalesce(i.message, '') ~* '(teste|fictício|ficticio)'
       )
     );

  if unsafe_count > 0 then
    raise exception 'Proteção acionada: ao menos um cadastro não possui marcador inequívoco de teste';
  end if;
end
$$;

delete from heber_reis_integration.requests r
using cleanup_targets t
where r.lead_id = t.lead_id;

delete from heber_reis_integration.lead_interests i
using cleanup_targets t
where i.lead_id = t.lead_id;

delete from heber_reis_integration.lead_identities i
using cleanup_targets t
where i.lead_id = t.lead_id;

reset role;

delete from public.app_69cc5d8d80_lead_history h
using cleanup_targets t
where h.lead_id = t.lead_id;

delete from public.app_69cc5d8d80_leads l
using cleanup_targets t
where l.id = t.lead_id
  and l.origem = 'heber-reis-imoveis'
  and lower(btrim(l.nome)) = lower(t.expected_name);

do $$
begin
  if exists (
    select 1 from public.app_69cc5d8d80_leads l
    join cleanup_targets t on t.lead_id = l.id
  ) then
    raise exception 'A limpeza não removeu exatamente os alvos previstos';
  end if;
end
$$;

do $$
begin
  if current_setting('heber_reis_integration.cleanup_membership_added', true) = 'true' then
    execute format('revoke heber_reis_integration_owner from %I', session_user);
  end if;
end
$$;

select lead_id, expected_name, 'removido' as resultado
from cleanup_targets
order by expected_name;

commit;
