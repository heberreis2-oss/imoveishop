-- Execute somente após autorização e aplicação de 202612080003.
begin;

set local role anon;
do $$ begin
 perform 1 from public.data_sources;
 raise exception 'anon leu data_sources';
exception when insufficient_privilege then null; end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$ begin
 if exists (select 1 from public.property_source_records) then
  raise exception 'authenticated sem administração leu registros de origem';
 end if;
end $$;

do $$ begin
 insert into public.data_sources(code, name, kind) values ('security-test', 'Security test', 'feed');
 raise exception 'authenticated sem administração inseriu fonte';
exception when insufficient_privilege then null; end $$;

reset role;
do $$ begin
 if not exists (select 1 from public.data_sources where code = 'manual' and kind = 'manual') then
  raise exception 'Fonte manual obrigatória ausente';
 end if;
 if exists (select 1 from public.property_source_records group by source_id, external_id having external_id is not null and count(*) > 1) then
  raise exception 'Identidade externa duplicada';
 end if;
end $$;

rollback;
