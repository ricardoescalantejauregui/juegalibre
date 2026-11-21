-- JuegaLibre MVP: ejecuta en Supabase SQL Editor antes de conectar el sitio.
-- El acceso administrativo se asigna manualmente; el registro público nunca crea admins.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  membership_tier text not null default 'free' check (membership_tier in ('free','premium')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Users update own display name" on public.profiles;
create policy "Users update own display name" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data->>'display_name')
  on conflict (id) do nothing;
  if new.raw_user_meta_data ? 'policies_version' then
    insert into public.legal_acceptances (user_id, policies_version, accepted_at)
    values (new.id, left(new.raw_user_meta_data->>'policies_version',40), now())
    on conflict (user_id, policies_version) do nothing;
  end if;
  return new;
end;
$$;
create table if not exists public.legal_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  policies_version text not null,
  accepted_at timestamptz not null,
  primary key (user_id, policies_version)
);
alter table public.legal_acceptances enable row level security;
revoke all on public.legal_acceptances from anon, authenticated;
grant select on public.legal_acceptances to authenticated;
drop policy if exists "Users read own policy acceptances" on public.legal_acceptances;
create policy "Users read own policy acceptances" on public.legal_acceptances for select to authenticated using (user_id = (select auth.uid()));

drop trigger if exists on_auth_user_created_juegalibre on auth.users;
create trigger on_auth_user_created_juegalibre
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','editor')),
  created_at timestamptz not null default now()
);
alter table public.user_roles enable row level security;
revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;
drop policy if exists "Users read their own role" on public.user_roles;
create policy "Users read their own role" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_portal_role(requested_user uuid, requested_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = requested_user and role = requested_role
  );
$$;
revoke all on function public.has_portal_role(uuid,text) from public;
grant execute on function public.has_portal_role(uuid,text) to anon, authenticated;

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  creator text not null default 'Comunidad JuegaLibre',
  genre text not null default 'Arcade' check (genre in ('Arcade','Acción','Puzzle','Aventura','Estrategia','Narrativa','Multijugador')),
  summary text not null check (char_length(summary) <= 240),
  description text,
  cover_url text,
  browser_url text,
  download_path text,
  is_new boolean not null default false,
  art_label text,
  art_subtitle text,
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists games_public_catalog_idx on public.games(status,published_at desc);
alter table public.games enable row level security;
grant select on public.games to anon, authenticated;
grant insert, update, delete on public.games to authenticated;
drop policy if exists "Published games are public" on public.games;
create policy "Published games are public" on public.games for select to anon, authenticated using (status = 'published' or (select public.has_portal_role((select auth.uid()),'admin')));
drop policy if exists "Admins create games" on public.games;
create policy "Admins create games" on public.games for insert to authenticated with check ((select public.has_portal_role((select auth.uid()),'admin')));
drop policy if exists "Admins update games" on public.games;
create policy "Admins update games" on public.games for update to authenticated using ((select public.has_portal_role((select auth.uid()),'admin'))) with check ((select public.has_portal_role((select auth.uid()),'admin')));
drop policy if exists "Admins delete games" on public.games;
create policy "Admins delete games" on public.games for delete to authenticated using ((select public.has_portal_role((select auth.uid()),'admin')));

create table if not exists public.site_content (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
drop policy if exists "Homepage content is public" on public.site_content;
create policy "Homepage content is public" on public.site_content for select to anon, authenticated using (true);
drop policy if exists "Admins manage site content" on public.site_content;
create policy "Admins manage site content" on public.site_content for all to authenticated using ((select public.has_portal_role((select auth.uid()),'admin'))) with check ((select public.has_portal_role((select auth.uid()),'admin')));

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  event text not null check (event = 'page_view'),
  page text not null,
  country text not null default 'unknown',
  browser text not null,
  os text not null,
  device text not null,
  app_mode text not null check (app_mode in ('browser','installed_web_app')),
  referrer text,
  created_at timestamptz not null default now()
);
create index if not exists analytics_events_created_idx on public.analytics_events(created_at desc);
alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from anon, authenticated;
grant select on public.analytics_events to authenticated;
grant insert, select on public.analytics_events to service_role;
drop policy if exists "Admins read analytics" on public.analytics_events;
create policy "Admins read analytics" on public.analytics_events for select to authenticated using ((select public.has_portal_role((select auth.uid()),'admin')));

insert into public.site_content(key,value) values
('homepage','{"title":"Juega algo","highlight":"increíble.","description":"Descubre juegos independientes para jugar al instante o descargar. Gratis, sin vueltas y hechos por gente como tú.","creators":"El mundo quiere jugarlo."}'::jsonb)
on conflict (key) do nothing;

-- Bucket público: el catálogo distribuye juegos gratuitos; las políticas dejan cargar o borrar solo a admins.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('game-assets','game-assets',true,104857600,array['image/jpeg','image/png','image/webp','application/zip','application/x-zip-compressed','application/octet-stream'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Admins upload game assets" on storage.objects;
create policy "Admins upload game assets" on storage.objects for insert to authenticated with check (bucket_id = 'game-assets' and (select public.has_portal_role((select auth.uid()),'admin')));
drop policy if exists "Admins update game assets" on storage.objects;
create policy "Admins update game assets" on storage.objects for update to authenticated using (bucket_id = 'game-assets' and (select public.has_portal_role((select auth.uid()),'admin'))) with check (bucket_id = 'game-assets' and (select public.has_portal_role((select auth.uid()),'admin')));
drop policy if exists "Admins delete game assets" on storage.objects;
create policy "Admins delete game assets" on storage.objects for delete to authenticated using (bucket_id = 'game-assets' and (select public.has_portal_role((select auth.uid()),'admin')));

-- No otorgues rol admin desde el registro público. Asigna el primer administrador manualmente
-- desde el SQL Editor de Supabase después de crear su cuenta (ver README.md).
