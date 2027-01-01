-- Heber Reis Imóveis — Fase 04.1
-- Migração incremental. Não cria usuários nem concede administração automaticamente.
begin;

create schema if not exists private;

create table public.admin_users (
 user_id uuid primary key references auth.users(id) on delete cascade,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 created_by uuid references auth.users(id) on delete set null
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from anon,authenticated;
grant select on table public.admin_users to authenticated;

create policy admin_users_self_read on public.admin_users
 for select to authenticated
 using ((select auth.uid())=user_id);

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path=''
as $$
 select exists(
  select 1 from public.admin_users
  where user_id=(select auth.uid()) and is_active
 );
$$;

revoke all on function private.is_admin() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

grant insert,update,delete on table
 public.categories,public.property_types,public.builders,public.locations,public.developments,public.properties,
 public.commercial_terms,public.property_media,public.property_videos,public.features,public.property_features,
 public.floor_plan_options,public.units,public.site_settings
to authenticated;

create policy categories_admin_all on public.categories for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy property_types_admin_all on public.property_types for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy builders_admin_all on public.builders for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy locations_admin_all on public.locations for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy developments_admin_all on public.developments for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy properties_admin_all on public.properties for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy commercial_terms_admin_all on public.commercial_terms for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy property_media_admin_all on public.property_media for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy property_videos_admin_all on public.property_videos for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy features_admin_all on public.features for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy property_features_admin_all on public.property_features for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy floor_plan_options_admin_all on public.floor_plan_options for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy units_admin_all on public.units for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy site_settings_admin_all on public.site_settings for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy admin_property_files_select on storage.objects for select to authenticated
 using (storage.objects.bucket_id in ('property-photos','property-floor-plans','property-materials') and (select private.is_admin()));
create policy admin_property_files_insert on storage.objects for insert to authenticated
 with check (storage.objects.bucket_id in ('property-photos','property-floor-plans','property-materials') and (select private.is_admin()));
create policy admin_property_files_update on storage.objects for update to authenticated
 using (storage.objects.bucket_id in ('property-photos','property-floor-plans','property-materials') and (select private.is_admin()))
 with check (storage.objects.bucket_id in ('property-photos','property-floor-plans','property-materials') and (select private.is_admin()));
create policy admin_property_files_delete on storage.objects for delete to authenticated
 using (storage.objects.bucket_id in ('property-photos','property-floor-plans','property-materials') and (select private.is_admin()));

commit;
