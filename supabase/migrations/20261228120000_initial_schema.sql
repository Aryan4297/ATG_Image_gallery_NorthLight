create table public.albums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  album_id uuid not null,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  category text not null default 'unsorted'
    check (category in ('unsorted', 'nature', 'people', 'places')),
  caption text not null default '' check (char_length(caption) <= 500),
  taken_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint photos_album_owner_fkey
    foreign key (album_id, owner_id) references public.albums (id, owner_id) on delete cascade
);

create index photos_album_created_idx on public.photos (album_id, created_at desc);
create index photos_owner_deleted_idx on public.photos (owner_id, deleted_at);

create table public.album_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  album_id uuid not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  constraint shares_album_owner_fkey
    foreign key (album_id, owner_id) references public.albums (id, owner_id) on delete cascade
);

alter table public.albums enable row level security;
alter table public.photos enable row level security;
alter table public.album_shares enable row level security;

create policy "Owners can manage their albums"
  on public.albums for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owners can manage their photos"
  on public.photos for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.albums
      where albums.id = photos.album_id and albums.owner_id = (select auth.uid())
    )
  );

create policy "Owners can manage their album shares"
  on public.album_shares for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.albums
      where albums.id = album_shares.album_id and albums.owner_id = (select auth.uid())
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'northlight-photos',
  'northlight-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Users can upload photos into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'northlight-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can read photos in their own folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'northlight-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete photos in their own folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'northlight-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
