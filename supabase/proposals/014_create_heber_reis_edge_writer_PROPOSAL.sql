\set ON_ERROR_STOP on

\if :{?edge_writer_password}
\else
  \echo 'edge_writer_password obrigatorio'
  \quit 1
\endif

begin;

set local password_encryption = 'scram-sha-256';

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'heber_reis_edge_writer') then
    raise exception 'heber_reis_edge_writer ja existe; nenhuma senha foi alterada';
  end if;
end
$$;

create role heber_reis_edge_writer
  login
  noinherit
  nosuperuser
  nocreatedb
  nocreaterole
  noreplication
  nobypassrls
  password :'edge_writer_password';

select set_config('heber_reis_integration.edge_owner_membership_added', 'false', true);

do $$
begin
  if not pg_has_role(session_user, 'heber_reis_integration_owner', 'SET') then
    execute format(
      'grant heber_reis_integration_owner to %I with inherit false, set true',
      session_user
    );
    perform set_config('heber_reis_integration.edge_owner_membership_added', 'true', true);
  end if;
end
$$;

set role heber_reis_integration_owner;

revoke all on schema heber_reis_integration from heber_reis_edge_writer;
revoke all on all tables in schema heber_reis_integration from heber_reis_edge_writer;
revoke all on all sequences in schema heber_reis_integration from heber_reis_edge_writer;
revoke all on all functions in schema heber_reis_integration from heber_reis_edge_writer;

grant usage on schema heber_reis_integration to heber_reis_edge_writer;
grant execute on function heber_reis_integration.claim_nonce(text, uuid, timestamptz)
  to heber_reis_edge_writer;
grant execute on function heber_reis_integration.receive_lead(
  uuid, uuid, text, text, text, text, text, text, text, text,
  uuid, text, text, text, text, timestamptz
) to heber_reis_edge_writer;

select
  rolcanlogin as login_enabled,
  not rolsuper as not_superuser,
  not rolcreatedb as cannot_create_database,
  not rolcreaterole as cannot_create_roles,
  not rolreplication as cannot_replicate,
  not rolbypassrls as cannot_bypass_rls,
  has_schema_privilege('heber_reis_edge_writer', 'heber_reis_integration', 'USAGE') as schema_usage,
  has_function_privilege(
    'heber_reis_edge_writer',
    'heber_reis_integration.claim_nonce(text,uuid,timestamptz)',
    'EXECUTE'
  ) as claim_nonce_execute,
  has_function_privilege(
    'heber_reis_edge_writer',
    'heber_reis_integration.receive_lead(uuid,uuid,text,text,text,text,text,text,text,text,uuid,text,text,text,text,timestamptz)',
    'EXECUTE'
  ) as receive_lead_execute,
  not has_function_privilege(
    'heber_reis_edge_writer',
    'heber_reis_integration.cleanup(timestamptz,timestamptz)',
    'EXECUTE'
  ) as cleanup_execute_denied,
  not has_table_privilege(
    'heber_reis_edge_writer',
    'public.app_69cc5d8d80_leads',
    'SELECT,INSERT,UPDATE,DELETE'
  ) as crm_table_access_denied
from pg_roles
where rolname = 'heber_reis_edge_writer';

reset role;

do $$
begin
  if current_setting('heber_reis_integration.edge_owner_membership_added', true) = 'true' then
    execute format(
      'revoke heber_reis_integration_owner from %I',
      session_user
    );
  end if;
end
$$;

commit;
