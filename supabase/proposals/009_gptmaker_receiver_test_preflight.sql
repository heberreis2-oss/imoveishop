begin transaction read only;

do $preflight$
begin
  if exists (
    select 1
    from public.app_69cc5d8d80_leads
    where nome = 'TESTE CONTROLADO GPTMAKER - SECRET KEY'
       or telefone = '449000000707'
  ) then
    raise exception 'fixture_controlada_ja_existe';
  end if;
end
$preflight$;

rollback;
