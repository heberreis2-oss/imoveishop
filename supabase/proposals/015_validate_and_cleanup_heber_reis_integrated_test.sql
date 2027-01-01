begin;

select set_config('heber_reis_integration.cleanup_owner_membership_added', 'false', true);

do $$
begin
  if not pg_has_role(session_user, 'heber_reis_integration_owner', 'SET') then
    execute format(
      'grant heber_reis_integration_owner to %I with inherit false, set true',
      session_user
    );
    perform set_config('heber_reis_integration.cleanup_owner_membership_added', 'true', true);
  end if;
end
$$;

set role heber_reis_integration_owner;

create temp table hr_integrated_test_target on commit drop as
select r.lead_id
from heber_reis_integration.requests r
join public.app_69cc5d8d80_leads l on l.id = r.lead_id
where r.idempotency_key = '10000000-0000-4000-8000-000000000015'::uuid
  and r.request_id = '20000000-0000-4000-8000-000000000015'::uuid
  and l.origem = 'heber-reis-imoveis'
  and l.nome = 'TESTE INTEGRADO HEBER REIS IMOVEIS'
  and l.email = 'teste.integracao.hr.20261213@example.com';

do $$
begin
  if (select count(*) from hr_integrated_test_target) <> 1 then
    raise exception 'registro ficticio exclusivo nao encontrado de forma inequivoca';
  end if;
  execute format(
    'grant select on table pg_temp.hr_integrated_test_target to %I',
    session_user
  );
end
$$;

select
  (select count(*) from hr_integrated_test_target) as leads_ficticios,
  (select count(*) from heber_reis_integration.lead_interests where request_id = '20000000-0000-4000-8000-000000000015'::uuid) as interesses_ficticios,
  (select count(*) from heber_reis_integration.requests where idempotency_key = '10000000-0000-4000-8000-000000000015'::uuid) as requisicoes_ficticias,
  (select count(*) from heber_reis_integration.nonces where key_id = '__CRM_INTEGRATION_KEY_ID__' and nonce = '00000000-0000-4000-8000-000000000015'::uuid) as nonces_ficticios;

delete from heber_reis_integration.nonces
where key_id = '__CRM_INTEGRATION_KEY_ID__'
  and nonce = '00000000-0000-4000-8000-000000000015'::uuid;

delete from heber_reis_integration.requests
where idempotency_key = '10000000-0000-4000-8000-000000000015'::uuid
  and request_id = '20000000-0000-4000-8000-000000000015'::uuid;

reset role;

delete from public.app_69cc5d8d80_leads
where id in (select lead_id from hr_integrated_test_target)
  and origem = 'heber-reis-imoveis'
  and nome = 'TESTE INTEGRADO HEBER REIS IMOVEIS'
  and email = 'teste.integracao.hr.20261213@example.com';

set role heber_reis_integration_owner;

select
  (select count(*) from public.app_69cc5d8d80_leads where id in (select lead_id from hr_integrated_test_target)) as leads_ficticios_restantes,
  (select count(*) from heber_reis_integration.requests where idempotency_key = '10000000-0000-4000-8000-000000000015'::uuid) as requisicoes_ficticias_restantes,
  (select count(*) from heber_reis_integration.nonces where key_id = '__CRM_INTEGRATION_KEY_ID__' and nonce = '00000000-0000-4000-8000-000000000015'::uuid) as nonces_ficticios_restantes;

reset role;

do $$
begin
  if current_setting('heber_reis_integration.cleanup_owner_membership_added', true) = 'true' then
    execute format(
      'revoke heber_reis_integration_owner from %I',
      session_user
    );
  end if;
end
$$;

commit;
