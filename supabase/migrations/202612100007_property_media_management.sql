begin;

alter table public.property_media
  add column is_cover boolean not null default false,
  add column original_name text,
  add column mime_type text,
  add column file_size integer check (file_size is null or file_size > 0),
  add column width integer check (width is null or width > 0),
  add column height integer check (height is null or height > 0);

create unique index property_media_single_cover_idx
  on public.property_media(property_id)
  where is_cover;

alter table public.property_media add constraint property_media_cover_photo_only
  check (not is_cover or kind = 'photo');

alter table public.property_videos
  add column content_type text not null default 'video'
  check (content_type in ('video','virtual_tour'));

alter table public.property_videos add constraint property_videos_allowed_provider
  check (
    (content_type = 'video' and external_url ~ '^https://(www\.)?(youtube\.com/watch\?v=|youtu\.be/)[A-Za-z0-9_-]{6,}')
    or
    (content_type = 'virtual_tour' and external_url ~ '^https://[A-Za-z0-9.-]+(/|$)')
  );

create index property_videos_property_order_idx
  on public.property_videos(property_id,sort_order);

commit;
