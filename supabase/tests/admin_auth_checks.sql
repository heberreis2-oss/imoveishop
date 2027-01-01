-- Execute somente depois de aplicar 202612080002_admin_auth.sql e cadastrar um administrador autorizado.
-- O teste usa uma transação e não persiste alterações.
begin;

do $$ begin
 if not exists(select 1 from public.admin_users where is_active) then
  raise exception 'Cadastre um administrador autorizado antes de executar este teste.';
 end if;
end $$;

-- anon não acessa a lista administrativa.
set local role anon;
do $$
begin
 begin
  perform * from public.admin_users;
  raise exception 'anon conseguiu consultar admin_users';
 exception when insufficient_privilege then null;
 end;
end $$;

-- authenticated sem vínculo não é administrador e não consegue escrever.
reset role;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$
begin
 if (select private.is_admin()) then raise exception 'Usuário sem vínculo recebeu acesso administrativo'; end if;
 begin
  insert into public.categories(name,slug) values ('Teste não admin','teste-nao-admin');
  raise exception 'Usuário sem vínculo conseguiu escrever';
 exception when insufficient_privilege then null;
 end;
end $$;

-- Um administrador ativo passa pela função do banco e pelas políticas de escrita.
reset role;
select set_config(
 'request.jwt.claims',
 jsonb_build_object('sub',(select user_id from public.admin_users where is_active order by created_at limit 1),'role','authenticated')::text,
 true
);
set local role authenticated;
do $$
begin
 if not (select private.is_admin()) then raise exception 'Administrador ativo foi bloqueado'; end if;
 insert into public.categories(name,slug) values ('Teste admin temporário','teste-admin-temporario');
end $$;

reset role;
rollback;
