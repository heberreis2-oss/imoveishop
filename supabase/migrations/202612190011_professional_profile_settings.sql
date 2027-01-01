begin;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('site-assets','site-assets',true,5242880,array['image/webp'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/webp'];

create policy site_assets_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id='site-assets' and name like 'profile/%' and (select private.is_admin()));
create policy site_assets_admin_update on storage.objects for update to authenticated
  using (bucket_id='site-assets' and name like 'profile/%' and (select private.is_admin()))
  with check (bucket_id='site-assets' and name like 'profile/%' and (select private.is_admin()));
create policy site_assets_admin_delete on storage.objects for delete to authenticated
  using (bucket_id='site-assets' and name like 'profile/%' and (select private.is_admin()));
create policy site_assets_admin_select on storage.objects for select to authenticated
  using (bucket_id='site-assets' and name like 'profile/%' and (select private.is_admin()));

insert into public.site_settings(key,value,is_public)
values ('professional_profile','{"name":"Heber Reis","title":"Corretor de Imóveis","creci":"CRECI-PR 55693-F","whatsapp":"5544999569637","email":"heber.reis@yahoo.com.br","region":"Maringá e região","photoPath":null}'::jsonb,true)
on conflict (key) do nothing;

commit;
