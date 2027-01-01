-- Validação prévia da Fase 04.1, antes de cadastrar o administrador.
-- Usa identidade JWT fictícia, não cria usuário e sempre encerra com rollback.
begin;

set local role anon;
do $$
begin
 begin
  perform * from public.admin_users;
  raise exception 'anon conseguiu consultar admin_users';
 exception when insufficient_privilege then null;
 end;
end $$;

reset role;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$
begin
 if (select private.is_admin()) then raise exception 'Usuário sem vínculo recebeu acesso administrativo'; end if;
 if exists(select 1 from public.admin_users) then raise exception 'Usuário sem vínculo visualizou outro administrador'; end if;
 begin
  insert into public.admin_users(user_id) values ('00000000-0000-0000-0000-000000000001');
  raise exception 'Usuário conseguiu se autoelevar';
 exception when insufficient_privilege then null;
 end;
 begin
  insert into public.categories(name,slug) values ('Teste não admin','teste-nao-admin');
  raise exception 'Usuário comum conseguiu escrever';
 exception when insufficient_privilege then null;
 end;
end $$;

reset role;
rollback;
