-- Captain's Collective: database setup for Supabase.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Anyone can read the site content; only crew admins can change it.

-- Who may edit: add a crew member here after creating their login
-- (Authentication > Users > Add user), then:
--   insert into public.admins (user_id) select id from auth.users where email = 'their@email';
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create table if not exists public.settings (
  key text primary key,
  value text
);

create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  title text not null,
  route text,
  meet text,
  time time,
  km integer,
  level text not null default 'Easy',
  created_at timestamptz not null default now()
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  caption text,
  size text not null default '',
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.admins   enable row level security;
alter table public.settings enable row level security;
alter table public.rides    enable row level security;
alter table public.photos   enable row level security;

create policy "admins read own row" on public.admins for select using (user_id = auth.uid());

create policy "public read settings" on public.settings for select using (true);
create policy "admins write settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());

create policy "public read rides" on public.rides for select using (true);
create policy "admins write rides" on public.rides for all using (public.is_admin()) with check (public.is_admin());

create policy "public read photos" on public.photos for select using (true);
create policy "admins write photos" on public.photos for all using (public.is_admin()) with check (public.is_admin());

-- Photo storage: a public bucket that only admins can write to.
insert into storage.buckets (id, name, public) values ('gallery', 'gallery', true)
  on conflict (id) do nothing;

create policy "public read gallery" on storage.objects for select using (bucket_id = 'gallery');
create policy "admins upload gallery" on storage.objects for insert with check (bucket_id = 'gallery' and public.is_admin());
create policy "admins update gallery" on storage.objects for update using (bucket_id = 'gallery' and public.is_admin());
create policy "admins delete gallery" on storage.objects for delete using (bucket_id = 'gallery' and public.is_admin());

-- Starting text (edit any time in the admin panel).
insert into public.settings (key, value) values
  ('motto', 'Roads Beyond Routine'),
  ('tagline', 'Hyderabad''s riding crew. A community, not a competition.'),
  ('stat_followers', '1,700+'),
  ('stat_riders', '20+')
on conflict (key) do nothing;
