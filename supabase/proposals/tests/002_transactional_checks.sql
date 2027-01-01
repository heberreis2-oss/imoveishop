\set ON_ERROR_STOP on

do $$
declare
  v_first jsonb;
  v_replay jsonb;
  v_recurring jsonb;
  v_lead uuid;
begin
  if not heber_reis_integration.claim_nonce('synthetic-key', '00000000-0000-4000-8000-000000000001', now() + interval '10 minutes') then
    raise exception 'first nonce claim failed';
  end if;
  if heber_reis_integration.claim_nonce('synthetic-key', '00000000-0000-4000-8000-000000000001', now() + interval '10 minutes') then
    raise exception 'replay nonce was accepted';
  end if;

  v_first := heber_reis_integration.receive_lead(
    '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', repeat('a', 64),
    'Pessoa Nova Fictícia', '+5544999990001', 'nova@example.invalid', repeat('1', 64), repeat('2', 64),
    'property-contact', null, '30000000-0000-4000-8000-000000000001', 'FICTICIO-01',
    'https://example.invalid/imoveis/ficticio-01', 'Interesse sintético.', 'lead-v1', now()
  );
  v_lead := (v_first->>'lead_id')::uuid;
  if v_first->>'status' <> 'created' then raise exception 'new lead was not created'; end if;

  v_replay := heber_reis_integration.receive_lead(
    '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', repeat('a', 64),
    'Pessoa Nova Fictícia', '+5544999990001', 'nova@example.invalid', repeat('1', 64), repeat('2', 64),
    'property-contact', null, '30000000-0000-4000-8000-000000000001', 'FICTICIO-01',
    'https://example.invalid/imoveis/ficticio-01', 'Interesse sintético.', 'lead-v1', now()
  );
  if v_replay->>'status' <> 'replayed' or (v_replay->>'lead_id')::uuid <> v_lead then
    raise exception 'idempotency replay failed';
  end if;
  begin
    perform heber_reis_integration.receive_lead(
      '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000099', repeat('f', 64),
      'Pessoa Nova Fictícia', '+5544999990001', 'nova@example.invalid', repeat('1', 64), repeat('2', 64),
      'property-contact', null, '30000000-0000-4000-8000-000000000001', 'FICTICIO-01',
      'https://example.invalid/imoveis/ficticio-01', 'Payload alterado.', 'lead-v1', now()
    );
    raise exception 'idempotency conflict was accepted';
  exception when unique_violation then
    if sqlerrm <> 'idempotency_conflict' then raise; end if;
  end;

  v_recurring := heber_reis_integration.receive_lead(
    '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', repeat('b', 64),
    'Pessoa Nova Fictícia', '+5544999990001', null, repeat('1', 64), null,
    'property-contact', 'campanha-sintetica', '30000000-0000-4000-8000-000000000002', 'FICTICIO-02',
    'https://example.invalid/imoveis/ficticio-02', null, 'lead-v1', now()
  );
  if v_recurring->>'status' <> 'interest_recorded' or (v_recurring->>'lead_id')::uuid <> v_lead then
    raise exception 'recurring interest failed';
  end if;

  if (select count(*) from public.app_69cc5d8d80_leads) <> 1
    or (select count(*) from public.app_69cc5d8d80_lead_history) <> 1
    or (select count(*) from heber_reis_integration.lead_interests) <> 2
    or (select count(*) from public.synthetic_notification_log) <> 1 then
    raise exception 'unexpected counts after recurrence';
  end if;
  if exists (select 1 from public.app_69cc5d8d80_leads where id = v_lead and (status <> 'novo' or corretor_id is not null or resumo is not null or observacoes is not null)) then
    raise exception 'administrative fields were changed';
  end if;
end
$$;

do $$
declare
  v_failed boolean := false;
begin
  begin
    perform heber_reis_integration.receive_lead(
      '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', repeat('c', 64),
      'Pessoa Falha Fictícia', '+5544999990003', null, repeat('3', 64), null,
      'general-contact', null, null, null, null, null, 'lead-v1', now()
    );
  exception when others then
    v_failed := sqlerrm = 'synthetic_trigger_failure';
  end;
  if not v_failed then raise exception 'synthetic trigger failure was not propagated'; end if;
  if exists (select 1 from heber_reis_integration.requests where idempotency_key = '10000000-0000-4000-8000-000000000003')
    or exists (select 1 from public.app_69cc5d8d80_leads where telefone = '+5544999990003') then
    raise exception 'transaction did not roll back';
  end if;
end
$$;

do $$
begin
  insert into public.app_69cc5d8d80_leads (id, nome, telefone, email)
  values
    ('40000000-0000-4000-8000-000000000001', 'Identidade A Fictícia', '+5544999990010', null),
    ('40000000-0000-4000-8000-000000000002', 'Identidade B Fictícia', null, 'b@example.invalid');
  insert into heber_reis_integration.lead_identities (lead_id, identity_kind, identity_fingerprint)
  values
    ('40000000-0000-4000-8000-000000000001', 'phone', repeat('4', 64)),
    ('40000000-0000-4000-8000-000000000002', 'email', repeat('5', 64));
  begin
    perform heber_reis_integration.receive_lead(
      '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004', repeat('d', 64),
      'Conflito Fictício', '+5544999990010', 'b@example.invalid', repeat('4', 64), repeat('5', 64),
      'general-contact', null, null, null, null, null, 'lead-v1', now()
    );
    raise exception 'identity conflict was accepted';
  exception when unique_violation then
    if sqlerrm <> 'identity_conflict' then raise; end if;
  end;
  if exists (select 1 from heber_reis_integration.requests where idempotency_key = '10000000-0000-4000-8000-000000000004') then
    raise exception 'identity conflict left request residue';
  end if;
end
$$;

do $$
begin
  if has_table_privilege('anon', 'heber_reis_integration.requests', 'select')
    or has_table_privilege('authenticated', 'heber_reis_integration.requests', 'insert')
    or has_table_privilege('heber_reis_lead_writer', 'public.app_69cc5d8d80_leads', 'insert')
    or has_function_privilege('anon', 'heber_reis_integration.receive_lead(uuid,uuid,text,text,text,text,text,text,text,text,uuid,text,text,text,text,timestamptz)', 'execute')
    or has_function_privilege('authenticated', 'heber_reis_integration.claim_nonce(text,uuid,timestamptz)', 'execute')
    or has_function_privilege('heber_reis_lead_writer', 'heber_reis_integration.cleanup(timestamptz,timestamptz)', 'execute') then
    raise exception 'unexpected privilege detected';
  end if;
  if not has_function_privilege('heber_reis_lead_writer', 'heber_reis_integration.receive_lead(uuid,uuid,text,text,text,text,text,text,text,text,uuid,text,text,text,text,timestamptz)', 'execute')
    or not has_function_privilege('heber_reis_lead_writer', 'heber_reis_integration.claim_nonce(text,uuid,timestamptz)', 'execute') then
    raise exception 'writer lacks expected execute privilege';
  end if;
end
$$;

insert into heber_reis_integration.nonces (key_id, nonce, expires_at, created_at)
values ('expired-key', '00000000-0000-4000-8000-000000000099', now() - interval '1 second', now() - interval '1 hour');

do $$
declare v_result jsonb;
begin
  v_result := heber_reis_integration.cleanup(now(), now() - interval '1 day');
  if (v_result->>'nonces_deleted')::int < 1 then raise exception 'expired nonce was not cleaned'; end if;
end
$$;
