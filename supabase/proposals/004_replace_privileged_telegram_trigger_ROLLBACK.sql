-- Rollback da proposta 004 enquanto o trigger legado ainda existe.
begin;

drop trigger if exists "telegram-alert" on public.app_69cc5d8d80_leads;
drop function if exists public.heber_reis_telegram_alert();
drop function if exists public.claim_heber_reis_webhook_nonce(uuid,text,text,text);
drop table if exists public.heber_reis_webhook_nonces;

alter trigger "telegram-alert-legacy" on public.app_69cc5d8d80_leads
  rename to "telegram-alert";

alter table public.app_69cc5d8d80_leads
  enable trigger "telegram-alert";

commit;
