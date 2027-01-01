-- TESTE CONTROLADO. Executar uma unica vez, somente apos autorizacao.
-- O registro ficticio e removido na mesma transacao por UUID exclusivo.

begin;

select set_config(
  'heber_reis.test_lead_id',
  gen_random_uuid()::text,
  true
);

insert into public.app_69cc5d8d80_leads (
  id,
  nome,
  telefone,
  email,
  origem,
  canal,
  status,
  resumo
)
values (
  current_setting('heber_reis.test_lead_id')::uuid,
  'TESTE HMAC - HEBER REIS IMOVEIS',
  '+554400000000',
  'teste-hmac@example.invalid',
  'heber-reis-imoveis',
  'site',
  'novo',
  'Teste controlado de assinatura HMAC, timestamp e nonce.'
);

delete from public.app_69cc5d8d80_leads
where id = current_setting('heber_reis.test_lead_id')::uuid
  and nome = 'TESTE HMAC - HEBER REIS IMOVEIS'
  and email = 'teste-hmac@example.invalid'
returning id;

commit;
