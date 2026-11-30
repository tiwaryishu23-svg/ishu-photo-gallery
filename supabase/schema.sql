
create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  password_hash text not null,
  upload_token_hash text,
  created_at timestamptz not null default now()
);

create table if not exists public.album_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  storage_path text not null unique,
  original_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.album_events (
  id uuid primary key default gen_random_uuid(),
  album_id uuid references public.albums(id) on delete cascade,
  event_type text not null check (event_type in ('visit','unlock','download')),
  visitor_name text,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
alter table public.albums enable row level security;
alter table public.album_photos enable row level security;
alter table public.album_events enable row level security;

drop policy if exists "admins can read own admin row" on public.admins;

create policy "admins can read own admin row"
on public.admins for select to authenticated
using (user_id = auth.uid());

drop policy if exists "no direct album access" on public.albums;
drop policy if exists "no direct photo access" on public.album_photos;
drop policy if exists "no direct event access" on public.album_events;

insert into storage.buckets(id,name,public)
values ('gallery-private','gallery-private',false)
on conflict (id) do update set public=false;

