-- Execute após aplicar a migração, no SQL Editor, antes de autorizar produção.
-- O bloco transacional cria fixtures temporárias e sempre desfaz todas as alterações.

-- 1) RLS deve estar ativa em todas as tabelas públicas da aplicação.
select relname, relrowsecurity
from pg_class
join pg_namespace on pg_namespace.oid=pg_class.relnamespace
where nspname='public' and relkind='r'
order by relname;

-- 2) anon/authenticated não podem possuir privilégios de escrita nas tabelas do projeto.
select grantee,table_name,privilege_type
from information_schema.role_table_grants
where table_schema='public'
 and table_name in ('categories','property_types','builders','locations','developments','properties','commercial_terms','property_media','property_videos','features','property_features','floor_plan_options','units','site_settings')
 and grantee in ('anon','authenticated')
 and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE')
order by grantee,table_name;
-- Resultado esperado: zero linhas.

-- 3) Buckets devem ser privados e limitados.
select id,public,file_size_limit,allowed_mime_types
from storage.buckets
where id in ('property-photos','property-floor-plans','property-materials');

-- 4) Storage deve expor somente SELECT; nenhuma policy de escrita para anon/authenticated.
select policyname,cmd,roles
from pg_policies
where schemaname='storage' and tablename='objects'
order by policyname;

-- 5) Testes funcionais de RLS e Storage. Qualquer violação gera exceção; nada é persistido.
begin;

insert into public.categories(id,name,slug) values ('10000000-0000-0000-0000-000000000001','Teste segurança','teste-seguranca');
insert into public.property_types(id,name,slug) values ('10000000-0000-0000-0000-000000000002','Tipo segurança','tipo-seguranca');
insert into public.developments(id,name,slug,publication_status,is_demo) values
 ('10000000-0000-0000-0000-000000000010','Empreendimento público','seguranca-publico','published',false),
 ('10000000-0000-0000-0000-000000000011','Empreendimento demo','seguranca-demo','published',true),
 ('10000000-0000-0000-0000-000000000012','Empreendimento rascunho','seguranca-rascunho','draft',false);
insert into public.properties(id,development_id,category_id,property_type_id,reference_code,slug,title,description,publication_status,is_demo,published_at) values
 ('10000000-0000-0000-0000-000000000020','10000000-0000-0000-0000-000000000010','10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','SEC-PUBLIC','seguranca-imovel-publico','Público','Fixture','published',false,now()),
 ('10000000-0000-0000-0000-000000000021','10000000-0000-0000-0000-000000000010','10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','SEC-DEMO','seguranca-imovel-demo','Demo','Fixture','published',true,now()),
 ('10000000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000010','10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','SEC-DRAFT','seguranca-imovel-rascunho','Rascunho','Fixture','draft',false,null),
 ('10000000-0000-0000-0000-000000000023','10000000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','SEC-DEMO-DEV','seguranca-empreendimento-demo','Vinculado a demo','Fixture','published',false,now());
insert into public.floor_plan_options(id,development_id,name,is_public) values
 ('10000000-0000-0000-0000-000000000030','10000000-0000-0000-0000-000000000010','Planta pública',true),
 ('10000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000010','Planta privada',false),
 ('10000000-0000-0000-0000-000000000032','10000000-0000-0000-0000-000000000011','Planta demo',true);
insert into public.units(id,floor_plan_id,property_id,unit_label,is_public) values
 ('10000000-0000-0000-0000-000000000040','10000000-0000-0000-0000-000000000030','10000000-0000-0000-0000-000000000020','PUB',true),
 ('10000000-0000-0000-0000-000000000041','10000000-0000-0000-0000-000000000030','10000000-0000-0000-0000-000000000022','DRAFT',true),
 ('10000000-0000-0000-0000-000000000042','10000000-0000-0000-0000-000000000031',null,'PRIVATE',true),
 ('10000000-0000-0000-0000-000000000043','10000000-0000-0000-0000-000000000032',null,'DEMO',true);
insert into public.site_settings(key,value,is_public) values
 ('security-public','"public"'::jsonb,true),('security-private','"private"'::jsonb,false);
insert into public.property_media(id,property_id,kind,storage_bucket,storage_path,is_public) values
 ('10000000-0000-0000-0000-000000000050','10000000-0000-0000-0000-000000000020','photo','property-photos','security/public.jpg',true),
 ('10000000-0000-0000-0000-000000000051','10000000-0000-0000-0000-000000000021','photo','property-photos','security/demo.jpg',true),
 ('10000000-0000-0000-0000-000000000052','10000000-0000-0000-0000-000000000020','photo','property-photos','security/private.jpg',false);
insert into storage.objects(bucket_id,name) values
 ('property-photos','security/public.jpg'),('property-photos','security/demo.jpg'),('property-photos','security/private.jpg');

set local role anon;
do $$
begin
 if (select count(*) from public.properties where id in ('10000000-0000-0000-0000-000000000020','10000000-0000-0000-0000-000000000021','10000000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000023')) <> 1 then raise exception 'anon: filtro de imóveis falhou'; end if;
 if (select count(*) from public.developments where id in ('10000000-0000-0000-0000-000000000010','10000000-0000-0000-0000-000000000011','10000000-0000-0000-0000-000000000012')) <> 1 then raise exception 'anon: filtro de empreendimentos falhou'; end if;
 if (select count(*) from public.floor_plan_options where id in ('10000000-0000-0000-0000-000000000030','10000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000032')) <> 1 then raise exception 'anon: filtro de plantas falhou'; end if;
 if (select count(*) from public.units where id in ('10000000-0000-0000-0000-000000000040','10000000-0000-0000-0000-000000000041','10000000-0000-0000-0000-000000000042','10000000-0000-0000-0000-000000000043')) <> 1 then raise exception 'anon: filtro de unidades falhou'; end if;
 if (select count(*) from public.site_settings where key like 'security-%') <> 1 then raise exception 'anon: filtro de configurações falhou'; end if;
 if (select count(*) from storage.objects where bucket_id='property-photos' and name like 'security/%') <> 1 then raise exception 'anon: filtro de Storage falhou'; end if;
 begin insert into public.site_settings(key,value,is_public) values ('security-anon-write','{}',true); raise exception 'anon: escrita foi permitida'; exception when insufficient_privilege then null; end;
 begin insert into storage.objects(bucket_id,name) values ('property-photos','security/anon-write.jpg'); raise exception 'anon: escrita no Storage foi permitida'; exception when insufficient_privilege then null; end;
end $$;

reset role;
set local role authenticated;
do $$
declare affected_rows bigint;
begin
 if (select count(*) from public.properties where id in ('10000000-0000-0000-0000-000000000020','10000000-0000-0000-0000-000000000021','10000000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000023')) <> 1 then raise exception 'authenticated: filtro de imóveis falhou'; end if;
 if (select count(*) from public.units where id in ('10000000-0000-0000-0000-000000000040','10000000-0000-0000-0000-000000000041','10000000-0000-0000-0000-000000000042','10000000-0000-0000-0000-000000000043')) <> 1 then raise exception 'authenticated: filtro de unidades falhou'; end if;
 if (select count(*) from public.site_settings where key like 'security-%') <> 1 then raise exception 'authenticated: filtro de configurações falhou'; end if;
 if (select count(*) from storage.objects where bucket_id='property-photos' and name like 'security/%') <> 1 then raise exception 'authenticated: filtro de Storage falhou'; end if;
 begin
  update public.properties set title='Não permitido' where id='10000000-0000-0000-0000-000000000020';
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then raise exception 'authenticated: UPDATE alterou % registro(s)', affected_rows; end if;
 exception when insufficient_privilege then null;
 end;
 begin
  delete from storage.objects where bucket_id='property-photos' and name='security/public.jpg';
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then raise exception 'authenticated: DELETE alterou % registro(s)', affected_rows; end if;
 exception when insufficient_privilege then null;
 end;
end $$;

reset role;
rollback;
