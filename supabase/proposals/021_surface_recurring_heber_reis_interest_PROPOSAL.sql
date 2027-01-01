-- PROPOSTA: tornar visível no CRM o novo interesse de contato recorrente Heber Reis.
-- Causa (2027-01-01): lead recorrente só ganhava histórico/observações; resumo,
-- status e updated_at ficavam antigos e o interesse não aparecia como novo no CRM.
-- Correção: no ramo recorrente, atualizar resumo (último interesse), status='novo'
-- e updated_at, além de acrescentar a mensagem às observações.
-- Não executar sem autorização explícita no projeto CRM lwqjdxvzxollwkcqmbjc.

begin;

-- Permissão mínima para acrescentar observações em um contato recorrente.
grant update (observacoes, resumo, status, updated_at) on public.app_69cc5d8d80_leads
  to heber_reis_integration_owner;

create policy heber_reis_integration_owner_update_heber_observacoes
  on public.app_69cc5d8d80_leads
  for update
  to heber_reis_integration_owner
  using (origem = 'heber-reis-imoveis')
  with check (origem = 'heber-reis-imoveis');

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

set role heber_reis_integration_owner;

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
  v_customer_message text;
  v_purpose text;
  v_summary text;
begin
  if p_payload_hash !~ '^[0-9a-f]{64}$'
     or p_nome is null or length(btrim(p_nome)) < 2
     or (p_telefone is null and p_email is null)
     or (p_phone_fingerprint is null and p_email_fingerprint is null)
     or p_source_channel not in ('property-contact', 'general-contact', 'whatsapp-intent')
     or p_consent_text_version is null then
    raise exception using errcode = '22023', message = 'validation_failed';
  end if;

  v_customer_message := nullif(btrim(
    case
      when strpos(coalesce(p_message, ''), E'\n[Contexto comercial]\n') > 0
        then split_part(p_message, E'\n[Contexto comercial]\n', 1)
      when p_message not like '%[Contexto comercial]%' then p_message
      else null
    end
  ), '');
  v_purpose := nullif(btrim(substring(p_message from E'Finalidade: ([^\\n\\r]+)')), '');
  v_purpose := coalesce(
    v_purpose,
    case p_source_channel
      when 'property-contact' then 'Interesse em imóvel'
      when 'whatsapp-intent' then 'Contato pelo WhatsApp'
      else 'Contato geral'
    end
  );
  v_summary := concat_ws(E'\n',
    'Finalidade: ' || v_purpose,
    case when nullif(btrim(p_property_reference), '') is not null
      then 'Imóvel de interesse: ' || btrim(p_property_reference)
    end
  );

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
      p_nome, p_telefone, p_email, 'heber-reis-imoveis', 'site', 'novo', null,
      v_summary, v_customer_message, null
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
    update public.app_69cc5d8d80_leads
      set resumo = v_summary,
          status = 'novo',
          updated_at = timezone('utc', now()),
          observacoes = case
            when v_customer_message is not null
              then concat_ws(E'\n\n', nullif(btrim(observacoes), ''), v_customer_message)
            else observacoes
          end
      where id = v_lead_id
        and origem = 'heber-reis-imoveis';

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

reset role;

do $$
begin
  if current_setting('heber_reis_integration.owner_membership_added', true) = 'true' then
    execute format('revoke heber_reis_integration_owner from %I', session_user);
  end if;
end
$$;

commit;
