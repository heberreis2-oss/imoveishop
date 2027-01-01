begin transaction read only;

do $preflight$
begin
  if exists (
    select 1 from public.app_69cc5d8d80_leads
    where email = 'teste-webhook-secret@example.invalid'
       or telefone = '449000000711'
  ) then
    raise exception 'fixture_controlada_ja_existe';
  end if;
end
$preflight$;

rollback;
