-- PROPOSTA NAO APLICADA.
-- Aplicar somente depois de hyper-api com HMAC obrigatorio e verify_jwt=false.

begin;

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
  signature text;
begin
  select decrypted_secret into strict webhook_secret
  from vault.decrypted_secrets
  where name = 'hyper_api_webhook_secret';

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

commit;
