-- Ambiente sintético equivalente somente aos objetos confirmados na Fase 5.2-B.
create role anon nologin;
create role authenticated nologin;

create table public.app_69cc5d8d80_leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text null,
  email text null,
  origem text null default 'manual',
  canal text null default 'site',
  status text not null default 'novo' check (status in ('novo','contato_iniciado','qualificado','agendamento','proposta','fechado','perdido')),
  corretor_id uuid null,
  resumo text null,
  observacoes text null,
  assumed_at timestamptz null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.app_69cc5d8d80_lead_history (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.app_69cc5d8d80_leads(id) on delete cascade,
  user_id uuid null,
  action text not null,
  description text null,
  old_status text null,
  new_status text null,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.synthetic_notification_log (
  lead_id uuid primary key,
  created_at timestamptz not null default timezone('utc', now())
);

create function public.synthetic_telegram_alert()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if new.nome = 'Pessoa Falha Fictícia' then
    raise exception 'synthetic_trigger_failure';
  end if;
  insert into public.synthetic_notification_log (lead_id) values (new.id);
  return new;
end
$$;

create trigger "telegram-alert"
after insert on public.app_69cc5d8d80_leads
for each row execute function public.synthetic_telegram_alert();

alter table public.app_69cc5d8d80_leads enable row level security;
alter table public.app_69cc5d8d80_lead_history enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.app_69cc5d8d80_leads to authenticated;
grant select, insert on public.app_69cc5d8d80_lead_history to authenticated;

create policy leads_insert_auth on public.app_69cc5d8d80_leads for insert to authenticated with check (true);
create policy leads_update_auth on public.app_69cc5d8d80_leads for update to authenticated using (true);
create policy history_insert_auth on public.app_69cc5d8d80_lead_history for insert to authenticated with check (true);
create policy history_select_all on public.app_69cc5d8d80_lead_history for select to authenticated using (true);
