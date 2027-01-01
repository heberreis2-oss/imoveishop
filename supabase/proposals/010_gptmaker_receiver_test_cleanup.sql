begin;

do $cleanup$
declare
  target_id uuid;
begin
  select id
    into target_id
  from public.app_69cc5d8d80_leads
  where nome = 'TESTE CONTROLADO GPTMAKER - SECRET KEY'
    and telefone = '449000000707'
    and canal = 'GPTMaker';

  if target_id is null then
    raise exception 'fixture_controlada_nao_encontrada';
  end if;

  delete from public.app_69cc5d8d80_lead_history
  where lead_id = target_id;

  delete from public.app_69cc5d8d80_leads
  where id = target_id;

  if found is not true then
    raise exception 'fixture_controlada_nao_excluida';
  end if;
end
$cleanup$;

commit;
