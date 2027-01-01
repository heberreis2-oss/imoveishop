-- Consulta somente leitura. Identifica os três nomes informados e seus vínculos.
begin transaction read only;

with selected_test_leads as (
  select id, nome, telefone, email, origem, resumo, observacoes, created_at
  from public.app_69cc5d8d80_leads
  where origem = 'heber-reis-imoveis'
    and lower(btrim(nome)) in (
      lower('Caio Coppola'),
      lower('Teste Novo Cliente'),
      lower('TESTE RECORRENCIA HEBER REIS')
    )
)
select * from selected_test_leads
order by created_at, id;

with selected_test_leads as (
  select id, nome, created_at
  from public.app_69cc5d8d80_leads
  where origem = 'heber-reis-imoveis'
    and lower(btrim(nome)) in (
      lower('Caio Coppola'),
      lower('Teste Novo Cliente'),
      lower('TESTE RECORRENCIA HEBER REIS')
    )
)
select
  l.id as lead_id,
  l.nome,
  i.id as interest_id,
  i.request_id,
  i.source_channel,
  i.source_campaign,
  i.property_id,
  i.property_reference,
  i.property_url,
  i.message,
  i.occurred_at,
  i.created_at
from selected_test_leads l
left join heber_reis_integration.lead_interests i on i.lead_id = l.id
order by l.created_at, i.created_at, i.id;

with selected_test_leads as (
  select id, nome, created_at
  from public.app_69cc5d8d80_leads
  where origem = 'heber-reis-imoveis'
    and lower(btrim(nome)) in (
      lower('Caio Coppola'),
      lower('Teste Novo Cliente'),
      lower('TESTE RECORRENCIA HEBER REIS')
    )
)
select
  l.id as lead_id,
  l.nome,
  h.id as history_id,
  h.action,
  h.description,
  h.old_status,
  h.new_status,
  h.created_at
from selected_test_leads l
left join public.app_69cc5d8d80_lead_history h on h.lead_id = l.id
order by l.created_at, h.created_at, h.id;

rollback;
