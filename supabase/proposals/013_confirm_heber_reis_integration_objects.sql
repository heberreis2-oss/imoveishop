with expected_tables(name) as (
  values ('nonces'), ('requests'), ('lead_identities'), ('lead_interests')
), expected_functions(name, arguments) as (
  values
    ('claim_nonce', 'text, uuid, timestamp with time zone'),
    ('receive_lead', 'uuid, uuid, text, text, text, text, text, text, text, text, uuid, text, text, text, text, timestamp with time zone'),
    ('cleanup', 'timestamp with time zone, timestamp with time zone')
), table_state as (
  select
    count(*) = 4 as all_present,
    bool_and(r.rolname = 'heber_reis_integration_owner') as owners_correct,
    bool_and(c.relrowsecurity) as rls_enabled,
    bool_and(not has_table_privilege('heber_reis_lead_writer', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) as writer_direct_denied
  from expected_tables e
  left join pg_namespace n on n.nspname = 'heber_reis_integration'
  left join pg_class c on c.relnamespace = n.oid and c.relname = e.name and c.relkind = 'r'
  left join pg_roles r on r.oid = c.relowner
  where c.oid is not null
), function_state as (
  select
    count(*) = 3 as all_present,
    bool_and(r.rolname = 'heber_reis_integration_owner') as owners_correct,
    bool_and(p.prosecdef) as security_definer,
    bool_and(has_function_privilege('heber_reis_lead_writer', p.oid, 'EXECUTE'))
      filter (where e.name in ('claim_nonce', 'receive_lead')) as writer_runtime_execute,
    bool_and(not has_function_privilege('heber_reis_lead_writer', p.oid, 'EXECUTE'))
      filter (where e.name = 'cleanup') as writer_cleanup_denied
  from expected_functions e
  left join pg_namespace n on n.nspname = 'heber_reis_integration'
  left join pg_proc p on p.pronamespace = n.oid
    and p.proname = e.name
    and oidvectortypes(p.proargtypes) = e.arguments
  left join pg_roles r on r.oid = p.proowner
  where p.oid is not null
)
select
  current_database() as database_name,
  exists (
    select 1 from pg_namespace n join pg_roles r on r.oid = n.nspowner
    where n.nspname = 'heber_reis_integration'
      and r.rolname = 'heber_reis_integration_owner'
  ) as schema_owner_ok,
  (select all_present and owners_correct and rls_enabled from table_state) as tables_ok,
  (select all_present and owners_correct and security_definer from function_state) as functions_ok,
  has_schema_privilege(
    'heber_reis_lead_writer',
    (select oid from pg_namespace where nspname = 'heber_reis_integration'),
    'USAGE'
  ) as writer_schema_usage,
  (select writer_runtime_execute from function_state) as writer_runtime_execute,
  (select writer_cleanup_denied from function_state) as writer_cleanup_denied,
  (select writer_direct_denied from table_state) as writer_direct_table_denied,
  not pg_has_role(session_user, 'heber_reis_integration_owner', 'SET') as transient_membership_removed;
