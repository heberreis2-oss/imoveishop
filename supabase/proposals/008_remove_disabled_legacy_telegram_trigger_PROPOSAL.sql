-- PROPOSTA NAO APLICADA.
-- Remove somente o trigger legado desativado depois da validacao Vellance.

begin;

do $$
declare
  active_state "char";
  legacy_state "char";
  active_function regprocedure;
begin
  select tgenabled, tgfoid::regprocedure
  into active_state, active_function
  from pg_trigger
  where tgrelid = 'public.app_69cc5d8d80_leads'::regclass
    and tgname = 'telegram-alert'
    and not tgisinternal;

  select tgenabled
  into legacy_state
  from pg_trigger
  where tgrelid = 'public.app_69cc5d8d80_leads'::regclass
    and tgname = 'telegram-alert-legacy'
    and not tgisinternal;

  if active_state is distinct from 'O' then
    raise exception 'telegram-alert nao esta ativo';
  end if;
  if active_function is distinct from 'public.heber_reis_telegram_alert()'::regprocedure then
    raise exception 'telegram-alert aponta para funcao inesperada';
  end if;
  if legacy_state is distinct from 'D' then
    raise exception 'telegram-alert-legacy nao esta desativado';
  end if;
end
$$;

drop trigger "telegram-alert-legacy" on public.app_69cc5d8d80_leads;

commit;
