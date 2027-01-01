-- Fase 04.3.2-B - Testes do rate limiting persistente
begin;

reset role;

select set_config(
    'request.jwt.claims',
    jsonb_build_object(
        'sub', (select user_id from public.admin_users where is_active order by created_at limit 1),
        'role', 'authenticated'
    )::text,
    true
);

set local role authenticated;

do $$
declare
    v_allowed boolean;
begin
    for i in 1..10 loop
        v_allowed := public.consume_geocode_rate_limit();
        if not v_allowed then raise exception 'FAIL: limite antecipado na consulta %', i; end if;
    end loop;

    if public.consume_geocode_rate_limit() then
        raise exception 'FAIL: décima primeira consulta aceita';
    end if;

    raise notice 'PASS: limite por minuto aplicado';
end;
$$;

reset role;

delete from private.geocode_rate_limits
where user_id = (select user_id from public.admin_users where is_active order by created_at limit 1)
  and window_seconds = 60;

update private.geocode_rate_limits
set request_count = 99
where user_id = (select user_id from public.admin_users where is_active order by created_at limit 1)
  and window_seconds = 86400
  and window_started_at = date_trunc('day', statement_timestamp());

set local role authenticated;

do $$
begin
    if not public.consume_geocode_rate_limit() then
        raise exception 'FAIL: centésima consulta diária bloqueada';
    end if;

    if public.consume_geocode_rate_limit() then
        raise exception 'FAIL: centésima primeira consulta diária aceita';
    end if;

    raise notice 'PASS: limite diário aplicado';
end;
$$;

reset role;
select set_config(
    'request.jwt.claims',
    '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);
set local role authenticated;

do $$
begin
    begin
        perform public.consume_geocode_rate_limit();
        raise exception 'FAIL: usuario comum consumiu limite';
    exception when insufficient_privilege then null;
    end;
    raise notice 'PASS: usuario comum bloqueado';
end;
$$;

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

do $$
begin
    begin
        perform public.consume_geocode_rate_limit();
        raise exception 'FAIL: anonimo consumiu limite';
    exception when insufficient_privilege then null;
    end;
    raise notice 'PASS: anonimo bloqueado';
end;
$$;

reset role;
rollback;

select 'PASS: geocode_rate_limit_checks' as resultado;
