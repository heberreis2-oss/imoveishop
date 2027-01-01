-- Referências dos três vídeos institucionais. Os arquivos permanecem exclusivamente no Cloudflare R2.
create table public.home_videos (
  position smallint primary key check (position between 1 and 3),
  object_key text,
  original_name text,
  mime_type text check (mime_type is null or mime_type = 'video/mp4'),
  file_size bigint check (file_size is null or file_size between 1 and 20971520),
  is_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  check ((object_key is null and original_name is null and mime_type is null and file_size is null and not is_enabled) or
         (object_key is not null and original_name is not null and mime_type = 'video/mp4' and file_size is not null))
);

insert into public.home_videos(position) values (1),(2),(3);
alter table public.home_videos enable row level security;
revoke all on table public.home_videos from anon, authenticated;
grant select on table public.home_videos to anon, authenticated;
grant insert, update, delete on table public.home_videos to authenticated;

create policy home_videos_public_read on public.home_videos for select to anon, authenticated using (is_enabled and object_key is not null);
create policy home_videos_admin_read on public.home_videos for select to authenticated using ((select private.is_admin()));
create policy home_videos_admin_insert on public.home_videos for insert to authenticated with check ((select private.is_admin()));
create policy home_videos_admin_update on public.home_videos for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy home_videos_admin_delete on public.home_videos for delete to authenticated using ((select private.is_admin()));

comment on table public.home_videos is 'Configuração dos três vídeos da página inicial; objetos armazenados no bucket R2 heber-reis-imoveis-videos.';
