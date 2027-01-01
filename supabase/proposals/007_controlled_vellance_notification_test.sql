-- TESTE CONTROLADO DA RAMIFICACAO VELLANCE.
-- Executar uma unica vez e somente mediante autorizacao.

begin;

select set_config(
  'heber_reis.test_vellance_lead_id',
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
  current_setting('heber_reis.test_vellance_lead_id')::uuid,
  'TESTE CONTROLADO - VELLANCE',
  '+554400000000',
  'teste-vellance@example.invalid',
  'Vellance',
  'WhatsApp',
  'novo',
  'Teste controlado do formato original da notificacao Vellance.'
);

delete from public.app_69cc5d8d80_leads
where id = current_setting('heber_reis.test_vellance_lead_id')::uuid
  and nome = 'TESTE CONTROLADO - VELLANCE'
  and email = 'teste-vellance@example.invalid'
returning id;

commit;
