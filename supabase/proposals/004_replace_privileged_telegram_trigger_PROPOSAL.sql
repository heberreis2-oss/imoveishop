-- PROPOSTA NAO APLICADA.
-- Pre-requisitos no Vault: hyper_api_webhook_secret e hyper_api_anon_jwt.
-- A hyper-api deve aceitar HMAC antes desta mudanca.

begin;

create table if not exists public.heber_reis_webhook_nonces (
  nonce uuid primary key,
  claimed_at timestamptz not null default clock_timestamp()
);

alter table public.heber_reis_webhook_nonces enable row level security;
revoke all on table public.heber_reis_webhook_nonces from public, anon, authenticated;

create or replace function public.claim_heber_reis_webhook_nonce(
  p_nonce uuid,
  p_timestamp text,
  p_payload text,
  p_signature text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  webhook_secret text;
  expected_signature text;
  issued_at bigint;
begin
  issued_at := p_timestamp::bigint;
  if abs(extract(epoch from clock_timestamp())::bigint - issued_at) > 300 then
    return false;
  end if;

  select decrypted_secret into strict webhook_secret
  from vault.decrypted_secrets
  where name = 'hyper_api_webhook_secret';

  expected_signature := 'v1=' || encode(
    extensions.hmac(
      convert_to(p_timestamp || '.' || p_nonce::text || '.' || p_payload, 'UTF8'),
      convert_to(webhook_secret, 'UTF8'),
      'sha256'
    ),
    'hex'
  );
  if p_signature is distinct from expected_signature then
    return false;
  end if;

  delete from public.heber_reis_webhook_nonces
  where claimed_at < clock_timestamp() - interval '1 day';

  insert into public.heber_reis_webhook_nonces (nonce)
  values (p_nonce)
  on conflict do nothing;
  return found;
exception
  when invalid_text_representation then
    return false;
end;
$$;

revoke all on function public.claim_heber_reis_webhook_nonce(uuid,text,text,text) from public;
grant execute on function public.claim_heber_reis_webhook_nonce(uuid,text,text,text) to anon;

alter trigger "telegram-alert" on public.app_69cc5d8d80_leads
  rename to "telegram-alert-legacy";

alter table public.app_69cc5d8d80_leads
  disable trigger "telegram-alert-legacy";

create or replace function public.heber_reis_telegram_alert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  payload jsonb;
  payload_text text;
  issued_at text;
  nonce uuid;
  webhook_secret text;
  anon_jwt text;
  signature text;
begin
  select decrypted_secret into strict webhook_secret
  from vault.decrypted_secrets
  where name = 'hyper_api_webhook_secret';

  select decrypted_secret into strict anon_jwt
  from vault.decrypted_secrets
  where name = 'hyper_api_anon_jwt';

  payload := jsonb_build_object(
    'type', 'INSERT',
    'table', TG_TABLE_NAME,
    'schema', TG_TABLE_SCHEMA,
    'record', to_jsonb(new),
    'old_record', null
  );
  payload_text := payload::text;
  issued_at := extract(epoch from clock_timestamp())::bigint::text;
  nonce := gen_random_uuid();
  signature := encode(
    extensions.hmac(
      convert_to(issued_at || '.' || nonce::text || '.' || payload_text, 'UTF8'),
      convert_to(webhook_secret, 'UTF8'),
      'sha256'
    ),
    'hex'
  );

  perform net.http_post(
    url := 'https://lwqjdxvzxollwkcqmbjc.supabase.co/functions/v1/hyper-api',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || anon_jwt,
      'apikey', anon_jwt,
      'x-heber-timestamp', issued_at,
      'x-heber-nonce', nonce::text,
      'x-heber-signature', 'v1=' || signature
    ),
    body := payload,
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;

revoke all on function public.heber_reis_telegram_alert() from public;

create trigger "telegram-alert"
after insert on public.app_69cc5d8d80_leads
for each row execute function public.heber_reis_telegram_alert();

commit;
