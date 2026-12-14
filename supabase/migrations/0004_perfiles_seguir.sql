-- Shiro · Perfiles públicos, seguir y privacidad
-- Ejecutar una vez en Supabase → SQL Editor → Run (después de 0003).

-- 1) Perfil: biografía y qué se enseña a los demás
alter table public.profiles add column if not exists bio text not null default '' check (char_length(bio) <= 200);
alter table public.profiles add column if not exists show_collection boolean not null default true;
alter table public.profiles add column if not exists show_value boolean not null default true;

-- 2) Seguir a otros coleccionistas
create table if not exists public.follows (
  follower uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
create index if not exists follows_followee_idx on public.follows (followee);
alter table public.follows enable row level security;
drop policy if exists "Seguimientos visibles" on public.follows;
create policy "Seguimientos visibles" on public.follows for select using (true);
drop policy if exists "Seguir" on public.follows;
create policy "Seguir" on public.follows for insert with check (follower = auth.uid());
drop policy if exists "Dejar de seguir" on public.follows;
create policy "Dejar de seguir" on public.follows for delete using (follower = auth.uid());
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;

-- 3) Las colecciones y carpetas de perfiles públicos se pueden ver (no editar)
drop policy if exists "Colecciones públicas" on public.collection_items;
create policy "Colecciones públicas" on public.collection_items for select using (
  exists (select 1 from public.profiles p where p.id = collection_items.user_id and p.public_profile and p.show_collection)
);
drop policy if exists "Carpetas públicas" on public.binders;
create policy "Carpetas públicas" on public.binders for select using (
  exists (select 1 from public.profiles p where p.id = binders.user_id and p.public_profile and p.show_collection)
);
grant select on public.collection_items, public.binders to anon;
