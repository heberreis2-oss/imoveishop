-- Heber Reis Imoveis
-- Fase 04.3.2-B - Rate limiting persistente da geocodificacao

begin;

create table private.geocode_rate_limits (
    user_id uuid not null references auth.users(id) on delete cascade,
    window_seconds integer not null check (window_seconds in (60, 86400)),
    window_started_at timestamptz not null,
    request_count integer not null check (request_count > 0),
    primary key (user_id, window_seconds, window_started_at)
);

revoke all on table private.geocode_rate_limits from public, anon, authenticated;

create or replace function public.consume_geocode_rate_limit()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_minute_count integer;
    v_day_count integer;
begin
    if v_user_id is null or not (select private.is_admin()) then
        raise exception 'Acesso administrativo obrigatório' using errcode = '42501';
    end if;

    insert into private.geocode_rate_limits(
        user_id, window_seconds, window_started_at, request_count
    ) values (
        v_user_id, 60, date_trunc('minute', statement_timestamp()), 1
    )
    on conflict (user_id, window_seconds, window_started_at)
    do update set request_count = private.geocode_rate_limits.request_count + 1
    returning request_count into v_minute_count;

    insert into private.geocode_rate_limits(
        user_id, window_seconds, window_started_at, request_count
    ) values (
        v_user_id, 86400, date_trunc('day', statement_timestamp()), 1
    )
    on conflict (user_id, window_seconds, window_started_at)
    do update set request_count = private.geocode_rate_limits.request_count + 1
    returning request_count into v_day_count;

    delete from private.geocode_rate_limits
    where window_started_at < statement_timestamp() - interval '2 days';

    return v_minute_count <= 10 and v_day_count <= 100;
end;
$$;

revoke all on function public.consume_geocode_rate_limit() from public, anon;
grant execute on function public.consume_geocode_rate_limit() to authenticated;

commit;
