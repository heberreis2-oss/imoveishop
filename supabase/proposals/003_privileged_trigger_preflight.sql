-- Consulta somente leitura. Nao retorna definicoes, headers ou valores secretos.
-- Executar no projeto CRM antes de substituir a credencial do telegram-alert.

begin transaction read only;

select
  n.nspname as table_schema,
  c.relname as table_name,
  t.tgname as trigger_name,
  t.tgenabled as trigger_enabled,
  pn.nspname as function_schema,
  p.proname as function_name,
  p.prosecdef as security_definer,
  pg_get_userbyid(p.proowner) as function_owner,
  position('net.http_post' in pg_get_functiondef(p.oid)) > 0 as uses_net_http_post,
  position('Authorization' in pg_get_functiondef(p.oid)) > 0 as contains_authorization_header,
  position('Bearer ' in pg_get_functiondef(p.oid)) > 0 as contains_bearer_value,
  position('service_role' in lower(pg_get_functiondef(p.oid))) > 0 as references_service_role,
  position('vault.' in lower(pg_get_functiondef(p.oid))) > 0 as uses_vault
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
join pg_proc p on p.oid = t.tgfoid
join pg_namespace pn on pn.oid = p.pronamespace
where not t.tgisinternal
  and p.prokind = 'f'
  and n.nspname = 'public'
  and c.relname = 'app_69cc5d8d80_leads'
  and t.tgname = 'telegram-alert';

with candidate_functions as materialized (
  select
    p.oid,
    pn.nspname as function_schema,
    p.proname as function_name,
    p.proowner
  from pg_proc p
  join pg_namespace pn on pn.oid = p.pronamespace
  where p.prokind = 'f'
    and pn.nspname not in ('pg_catalog', 'information_schema')
), function_definitions as materialized (
  select
    oid,
    function_schema,
    function_name,
    proowner,
    pg_get_functiondef(oid) as function_definition
  from candidate_functions
)
select
  function_schema,
  function_name,
  pg_get_userbyid(proowner) as function_owner,
  position('Authorization' in function_definition) > 0 as contains_authorization_header,
  position('Bearer ' in function_definition) > 0 as contains_bearer_value,
  position('service_role' in lower(function_definition)) > 0 as references_service_role,
  position('hyper-api' in function_definition) > 0 as references_hyper_api
from function_definitions
where position('Authorization' in function_definition) > 0
  or position('service_role' in lower(function_definition)) > 0
  or position('hyper-api' in function_definition) > 0
order by function_schema, function_name;

rollback;
