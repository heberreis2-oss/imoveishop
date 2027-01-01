-- Execute somente após autorização e aplicação de 202612080004.
-- Cria um rascunho temporário e sempre encerra com rollback.
begin;

set local role anon;
do $$ begin
 begin perform 1 from public.property_addresses; raise exception 'anon leu endereço privado';
 exception when insufficient_privilege then null; end;
 begin perform 1 from public.admin_property_catalog; raise exception 'anon leu catálogo administrativo';
 exception when insufficient_privilege then null; end;
end $$;

reset role;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
 begin perform public.admin_save_manual_property('{}'::jsonb); raise exception 'usuário comum executou cadastro';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from public.admin_property_catalog) then raise exception 'usuário comum leu catálogo administrativo'; end if;
end $$;

reset role;
select set_config(
 'request.jwt.claims',
 jsonb_build_object('sub',(select user_id from public.admin_users where is_active order by created_at limit 1),'role','authenticated')::text,
 true
);
set local role authenticated;
do $$
declare v_id uuid;
 v_payload jsonb;
begin
 v_payload := jsonb_build_object(
  'title','Teste temporário 4.3.2','reference_code','SEC-432','slug','teste-temporario-432',
  'property_type_id',(select id from public.property_types order by name limit 1),
  'category_id',(select id from public.categories order by name limit 1),
  'purpose','sale','modality','third_party','description','Registro temporário de segurança',
  'city','Maringá','state','PR','neighborhood','Centro','show_public_address',false,
  'availability','available','publication_status','draft','feature_ids','[]'::jsonb
 );
 v_id := public.admin_save_manual_property(v_payload);
 if not exists(select 1 from public.properties where id=v_id and publication_status='draft') then raise exception 'cadastro administrativo falhou'; end if;
 if not exists(select 1 from public.property_source_records where property_id=v_id and source_id='00000000-0000-4000-8000-000000000001') then raise exception 'fonte manual ausente'; end if;
 if not exists(select 1 from public.property_addresses where property_id=v_id and not show_public_address) then raise exception 'endereço privado ausente'; end if;
 if not exists(select 1 from public.admin_property_catalog where id=v_id and city='Maringá' and publication_status='draft') then raise exception 'listagem ou filtros administrativos falharam'; end if;
 perform public.admin_save_manual_property(v_payload || jsonb_build_object('id',v_id,'title','Teste temporário editado'));
 if not exists(select 1 from public.properties where id=v_id and title='Teste temporário editado') then raise exception 'edição falhou'; end if;
 update public.properties set publication_status='archived',published_at=null where id=v_id;
 if not exists(select 1 from public.properties where id=v_id and publication_status='archived') then raise exception 'arquivamento falhou'; end if;
end $$;

reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.properties where reference_code='SEC-432') then raise exception 'rascunho exposto publicamente'; end if;
end $$;

reset role;
rollback;
