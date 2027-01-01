-- PROPOSTA: notificar somente novos interesses legítimos de clientes recorrentes.
-- Não executar sem autorização explícita no projeto CRM lwqjdxvzxollwkcqmbjc.

begin;

-- Dispatcher isolado: somente assina e entrega um payload Heber Reis já validado.
create or replace function public.heber_reis_dispatch_interest(p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  payload_text text;
  issued_at text;
  request_nonce uuid;
  webhook_secret text;
  signature text;
begin
  if p_payload->'record'->>'origem' is distinct from 'heber-reis-imoveis'
     or p_payload->'record'->>'notification_kind' is distinct from 'new_interest' then
    raise exception using errcode = '22023', message = 'invalid_interest_notification';
  end if;

  select decrypted_secret into strict webhook_secret
  from vault.decrypted_secrets
  where name = 'hyper_api_webhook_secret';

  payload_text := p_payload::text;
  issued_at := extract(epoch from clock_timestamp())::bigint::text;
  request_nonce := gen_random_uuid();
  signature := encode(
    extensions.hmac(
      convert_to(issued_at || '.' || request_nonce::text || '.' || payload_text, 'UTF8'),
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
      'x-heber-nonce', request_nonce::text,
      'x-heber-signature', 'v1=' || signature
    ),
    body := p_payload,
    timeout_milliseconds := 5000
  );
end
$$;

revoke all on function public.heber_reis_dispatch_interest(jsonb) from public, anon, authenticated;
grant execute on function public.heber_reis_dispatch_interest(jsonb) to heber_reis_integration_owner;

select set_config('heber_reis_integration.owner_membership_added', 'false', true);

do $$
begin
  if not pg_has_role(session_user, 'heber_reis_integration_owner', 'SET') then
    execute format('grant heber_reis_integration_owner to %I with inherit false, set true', session_user);
    perform set_config('heber_reis_integration.owner_membership_added', 'true', true);
  end if;
end
$$;

set role heber_reis_integration_owner;

create or replace function heber_reis_integration.notify_recurring_interest()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, heber_reis_integration
as $$
declare
  lead_record public.app_69cc5d8d80_leads%rowtype;
  customer_message text;
  purpose text;
  summary text;
  payload jsonb;
begin
  -- O primeiro interesse pertence ao INSERT do lead e já é notificado pelo trigger atual.
  if (select count(*) from heber_reis_integration.lead_interests where lead_id = new.lead_id) <= 1 then
    return new;
  end if;

  select * into strict lead_record
  from public.app_69cc5d8d80_leads
  where id = new.lead_id and origem = 'heber-reis-imoveis';

  customer_message := nullif(btrim(
    case
      when strpos(coalesce(new.message, ''), E'\n[Contexto comercial]\n') > 0
        then split_part(new.message, E'\n[Contexto comercial]\n', 1)
      when new.message not like '%[Contexto comercial]%' then new.message
      else null
    end
  ), '');
  purpose := nullif(btrim(substring(new.message from E'Finalidade: ([^\\n\\r]+)')), '');
  purpose := coalesce(purpose, case new.source_channel
    when 'property-contact' then 'Interesse em imóvel'
    when 'whatsapp-intent' then 'Contato pelo WhatsApp'
    else 'Contato geral'
  end);
  summary := concat_ws(E'\n',
    'Finalidade: ' || purpose,
    case when nullif(btrim(new.property_reference), '') is not null
      then 'Imóvel de interesse: ' || btrim(new.property_reference)
    end
  );

  payload := jsonb_build_object(
    'type', 'INSERT', 'table', TG_TABLE_NAME, 'schema', TG_TABLE_SCHEMA,
    'record', jsonb_build_object(
      'notification_kind', 'new_interest', 'nome', lead_record.nome,
      'telefone', lead_record.telefone, 'email', lead_record.email,
      'origem', 'heber-reis-imoveis', 'resumo', summary,
      'observacoes', customer_message
    ),
    'old_record', null
  );
  perform public.heber_reis_dispatch_interest(payload);
  return new;
end
$$;

revoke all on function heber_reis_integration.notify_recurring_interest() from public, anon, authenticated;

create trigger heber_reis_recurring_interest_alert
after insert on heber_reis_integration.lead_interests
for each row execute function heber_reis_integration.notify_recurring_interest();

reset role;

do $$
begin
  if current_setting('heber_reis_integration.owner_membership_added', true) = 'true' then
    execute format('revoke heber_reis_integration_owner from %I', session_user);
  end if;
end
$$;

commit;
