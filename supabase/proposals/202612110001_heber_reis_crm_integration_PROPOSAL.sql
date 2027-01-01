-- PROPOSTA LOCAL — NÃO APLICAR SEM AUTORIZAÇÃO EXPRESSA.
-- Destino futuro: CRM externo. Este arquivo não pertence a supabase/migrations.
-- Não altera tabelas, triggers, funções ou políticas existentes.

begin;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'heber_reis_integration_owner') then
    create role heber_reis_integration_owner nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'heber_reis_lead_writer') then
    create role heber_reis_lead_writer nologin noinherit;
  end if;
end
$$;

create schema if not exists heber_reis_integration;
revoke all on schema heber_reis_integration from public, anon, authenticated;
-- O futuro owner precisa de CREATE no schema para receber ownership dos objetos.
grant usage, create on schema heber_reis_integration to heber_reis_integration_owner;
grant usage on schema heber_reis_integration to heber_reis_lead_writer;

create table heber_reis_integration.nonces (
  key_id text not null,
  nonce uuid not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (key_id, nonce),
  check (expires_at > created_at)
);

create index nonces_expiry_idx on heber_reis_integration.nonces (expires_at);

create table heber_reis_integration.requests (
  idempotency_key uuid primary key,
  request_id uuid not null unique,
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  state text not null check (state in ('processing', 'completed')),
  lead_id uuid null references public.app_69cc5d8d80_leads(id) on delete set null,
  result_status text null check (result_status in ('created', 'interest_recorded')),
  response_body jsonb null,
  notification_state text not null default 'not_requested'
    check (notification_state in ('not_requested', 'delegated_existing_trigger')),
  created_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz null
);

create table heber_reis_integration.lead_identities (
  lead_id uuid not null references public.app_69cc5d8d80_leads(id) on delete cascade,
  identity_kind text not null check (identity_kind in ('phone', 'email')),
  identity_fingerprint text not null check (identity_fingerprint ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default timezone('utc', now()),
  primary key (identity_kind, identity_fingerprint),
  unique (lead_id, identity_kind, identity_fingerprint)
);

create index lead_identities_lead_idx on heber_reis_integration.lead_identities (lead_id);

create table heber_reis_integration.lead_interests (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  lead_id uuid not null references public.app_69cc5d8d80_leads(id) on delete cascade,
  source_system text not null check (source_system = 'heber-reis-imoveis'),
  source_channel text not null check (source_channel in ('property-contact', 'general-contact', 'whatsapp-intent')),
  source_campaign text null,
  property_id uuid null,
  property_reference text null,
  property_url text null,
  message text null,
  consent_text_version text not null,
  occurred_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now()),
  check (
    (source_channel = 'property-contact' and property_id is not null and property_reference is not null and property_url is not null)
    or
    (source_channel <> 'property-contact' and property_id is null and property_reference is null and property_url is null)
  )
);

create index lead_interests_lead_created_idx
  on heber_reis_integration.lead_interests (lead_id, created_at desc);

alter table heber_reis_integration.nonces enable row level security;
alter table heber_reis_integration.requests enable row level security;
alter table heber_reis_integration.lead_identities enable row level security;
alter table heber_reis_integration.lead_interests enable row level security;

revoke all on all tables in schema heber_reis_integration from public, anon, authenticated, heber_reis_lead_writer;
revoke all on all sequences in schema heber_reis_integration from public, anon, authenticated, heber_reis_lead_writer;

-- O owner técnico recebe somente o necessário nas tabelas existentes.
grant select, insert on public.app_69cc5d8d80_leads to heber_reis_integration_owner;
grant insert on public.app_69cc5d8d80_lead_history to heber_reis_integration_owner;

create policy heber_reis_integration_owner_select_leads
  on public.app_69cc5d8d80_leads for select
  to heber_reis_integration_owner using (true);
create policy heber_reis_integration_owner_insert_leads
  on public.app_69cc5d8d80_leads for insert
  to heber_reis_integration_owner with check (true);
create policy heber_reis_integration_owner_insert_history
  on public.app_69cc5d8d80_lead_history for insert
  to heber_reis_integration_owner with check (true);

create or replace function heber_reis_integration.claim_nonce(
  p_key_id text,
  p_nonce uuid,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, heber_reis_integration
as $$
begin
  if p_key_id is null or length(p_key_id) < 1 or p_expires_at <= statement_timestamp() then
    return false;
  end if;

  insert into heber_reis_integration.nonces (key_id, nonce, expires_at)
  values (p_key_id, p_nonce, p_expires_at)
  on conflict do nothing;

  return found;
end
$$;

create or replace function heber_reis_integration.receive_lead(
  p_idempotency_key uuid,
  p_request_id uuid,
  p_payload_hash text,
  p_nome text,
  p_telefone text,
  p_email text,
  p_phone_fingerprint text,
  p_email_fingerprint text,
  p_source_channel text,
  p_source_campaign text,
  p_property_id uuid,
  p_property_reference text,
  p_property_url text,
  p_message text,
  p_consent_text_version text,
  p_occurred_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, heber_reis_integration
as $$
declare
  v_existing heber_reis_integration.requests%rowtype;
  v_phone_lead uuid;
  v_email_lead uuid;
  v_lead_id uuid;
  v_result_status text;
  v_notification_state text;
  v_response jsonb;
begin
  if p_payload_hash !~ '^[0-9a-f]{64}$'
     or p_nome is null or length(btrim(p_nome)) < 2
     or (p_telefone is null and p_email is null)
     or (p_phone_fingerprint is null and p_email_fingerprint is null)
     or p_source_channel not in ('property-contact', 'general-contact', 'whatsapp-intent')
     or p_consent_text_version is null then
    raise exception using errcode = '22023', message = 'validation_failed';
  end if;

  insert into heber_reis_integration.requests (
    idempotency_key, request_id, payload_hash, state
  ) values (
    p_idempotency_key, p_request_id, p_payload_hash, 'processing'
  ) on conflict (idempotency_key) do nothing;

  if not found then
    select * into v_existing
      from heber_reis_integration.requests
      where idempotency_key = p_idempotency_key
      for update;

    if v_existing.request_id <> p_request_id or v_existing.payload_hash <> p_payload_hash then
      raise exception using errcode = '23505', message = 'idempotency_conflict';
    end if;
    if v_existing.state <> 'completed' or v_existing.response_body is null then
      raise exception using errcode = '40001', message = 'idempotency_incomplete';
    end if;

    return jsonb_set(v_existing.response_body, '{status}', '"replayed"'::jsonb, false);
  end if;

  if p_phone_fingerprint is not null then
    select lead_id into v_phone_lead
      from heber_reis_integration.lead_identities
      where identity_kind = 'phone' and identity_fingerprint = p_phone_fingerprint;
  end if;
  if p_email_fingerprint is not null then
    select lead_id into v_email_lead
      from heber_reis_integration.lead_identities
      where identity_kind = 'email' and identity_fingerprint = p_email_fingerprint;
  end if;

  if v_phone_lead is not null and v_email_lead is not null and v_phone_lead <> v_email_lead then
    raise exception using errcode = '23505', message = 'identity_conflict';
  end if;

  v_lead_id := coalesce(v_phone_lead, v_email_lead);
  if v_lead_id is null then
    insert into public.app_69cc5d8d80_leads (
      nome, telefone, email, origem, canal, status, corretor_id, resumo, observacoes, assumed_at
    ) values (
      p_nome, p_telefone, p_email, 'heber-reis-imoveis', 'site', 'novo', null, null, null, null
    ) returning id into v_lead_id;

    if p_phone_fingerprint is not null then
      insert into heber_reis_integration.lead_identities (lead_id, identity_kind, identity_fingerprint)
      values (v_lead_id, 'phone', p_phone_fingerprint);
    end if;
    if p_email_fingerprint is not null then
      insert into heber_reis_integration.lead_identities (lead_id, identity_kind, identity_fingerprint)
      values (v_lead_id, 'email', p_email_fingerprint);
    end if;

    v_result_status := 'created';
    v_notification_state := 'delegated_existing_trigger';
  else
    insert into public.app_69cc5d8d80_lead_history (
      lead_id, user_id, action, description, old_status, new_status
    ) values (
      v_lead_id,
      null,
      'heber_reis_interest_received',
      case when p_property_reference is null
        then 'Novo contato recebido pelo site Heber Reis'
        else 'Novo interesse recebido pelo site Heber Reis: ' || p_property_reference
      end,
      null,
      null
    );

    v_result_status := 'interest_recorded';
    v_notification_state := 'not_requested';
  end if;

  insert into heber_reis_integration.lead_interests (
    request_id, lead_id, source_system, source_channel, source_campaign,
    property_id, property_reference, property_url, message,
    consent_text_version, occurred_at
  ) values (
    p_request_id, v_lead_id, 'heber-reis-imoveis', p_source_channel, p_source_campaign,
    p_property_id, p_property_reference, p_property_url, p_message,
    p_consent_text_version, p_occurred_at
  );

  v_response := jsonb_build_object(
    'request_id', p_request_id,
    'status', v_result_status,
    'lead_id', v_lead_id,
    'retryable', false
  );

  update heber_reis_integration.requests set
    state = 'completed',
    lead_id = v_lead_id,
    result_status = v_result_status,
    response_body = v_response,
    notification_state = v_notification_state,
    completed_at = timezone('utc', now())
  where idempotency_key = p_idempotency_key;

  return v_response;
exception
  when unique_violation then
    if sqlerrm in ('idempotency_conflict', 'identity_conflict') then raise; end if;
    raise exception using errcode = '40001', message = 'concurrent_identity_conflict';
end
$$;

create or replace function heber_reis_integration.cleanup(
  p_now timestamptz,
  p_requests_before timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, heber_reis_integration
as $$
declare
  v_nonces bigint;
  v_requests bigint;
begin
  delete from heber_reis_integration.nonces where expires_at <= p_now;
  get diagnostics v_nonces = row_count;

  delete from heber_reis_integration.requests
    where state = 'completed' and completed_at < p_requests_before;
  get diagnostics v_requests = row_count;

  return jsonb_build_object('nonces_deleted', v_nonces, 'requests_deleted', v_requests);
end
$$;

revoke all on all functions in schema heber_reis_integration from public, anon, authenticated;
grant execute on function heber_reis_integration.claim_nonce(text, uuid, timestamptz) to heber_reis_lead_writer;
grant execute on function heber_reis_integration.receive_lead(uuid, uuid, text, text, text, text, text, text, text, text, uuid, text, text, text, text, timestamptz) to heber_reis_lead_writer;

-- Limpeza é operação administrativa: não conceder ao writer.

-- PostgreSQL 17 exige SET ROLE para transferir ownership. Somente depois de
-- concluir criação, RLS, policies, grants e revokes, cria-se uma membership
-- transitória sem INHERIT e sem ADMIN. Uma membership preexistente é preservada.
select set_config('heber_reis_integration.owner_membership_added', 'false', true);

do $$
begin
  if not pg_has_role(session_user, 'heber_reis_integration_owner', 'SET') then
    execute format(
      'grant heber_reis_integration_owner to %I with inherit false, set true',
      session_user
    );
    perform set_config('heber_reis_integration.owner_membership_added', 'true', true);
  end if;
end
$$;

-- Ownership é a etapa final. Primeiro os objetos contidos; o schema é o último.
alter table heber_reis_integration.nonces owner to heber_reis_integration_owner;
alter table heber_reis_integration.requests owner to heber_reis_integration_owner;
alter table heber_reis_integration.lead_identities owner to heber_reis_integration_owner;
alter table heber_reis_integration.lead_interests owner to heber_reis_integration_owner;

alter function heber_reis_integration.claim_nonce(text, uuid, timestamptz) owner to heber_reis_integration_owner;
alter function heber_reis_integration.receive_lead(uuid, uuid, text, text, text, text, text, text, text, text, uuid, text, text, text, text, timestamptz) owner to heber_reis_integration_owner;
alter function heber_reis_integration.cleanup(timestamptz, timestamptz) owner to heber_reis_integration_owner;

alter schema heber_reis_integration owner to heber_reis_integration_owner;

-- Remove somente a associacao transitória criada por esta transacao. Os objetos
-- permanecem pertencendo ao owner tecnico, sem ampliar privilegios da sessao.
do $$
begin
  if current_setting('heber_reis_integration.owner_membership_added', true) = 'true' then
    execute format(
      'revoke heber_reis_integration_owner from %I',
      session_user
    );
  end if;
end
$$;

commit;
