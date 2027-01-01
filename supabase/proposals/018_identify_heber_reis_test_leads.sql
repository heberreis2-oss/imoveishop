-- Consulta somente leitura. Não exclui ou altera registros.
begin transaction read only;

with known_fixtures(email, telefone, identificacao) as (
  values
    ('teste.formulario.hr.20261214@example.invalid', '+5544999990146', 'teste do formulário e campos comerciais'),
    ('teste.recorrencia.hr.20261214@example.invalid', '+5544999990171', 'teste de novo lead e interesse recorrente')
)
select
  l.id as lead_id,
  f.identificacao,
  l.nome,
  l.telefone,
  l.email,
  l.origem,
  l.created_at,
  count(distinct i.request_id) as total_interesses,
  count(distinct h.id) as total_historicos
from known_fixtures f
join public.app_69cc5d8d80_leads l
  on l.origem = 'heber-reis-imoveis'
 and (l.email = f.email or l.telefone = f.telefone)
left join heber_reis_integration.lead_interests i on i.lead_id = l.id
left join public.app_69cc5d8d80_lead_history h on h.lead_id = l.id
group by l.id, f.identificacao, l.nome, l.telefone, l.email, l.origem, l.created_at
order by l.created_at;

rollback;
