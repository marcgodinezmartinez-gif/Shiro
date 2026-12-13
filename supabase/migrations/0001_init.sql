-- Shiro: esquema inicial
-- Ejecútalo una vez en Supabase › SQL Editor › New query › Run.

-- ---------- Perfiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_.]{3,24}$'),
  display_name text not null default '' check (char_length(display_name) <= 40),
  langs text[] not null default '{}',
  onboarded boolean not null default false,
  public_profile boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Perfiles públicos visibles" on public.profiles
  for select using (public_profile or id = auth.uid());
create policy "Cada uno edita su perfil" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Crea el perfil al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(split_part(coalesce(new.email, 'coleccionista'), '@', 1), '[^a-z0-9_.]', '', 'g'));
  if char_length(base) < 3 then base := 'coleccionista'; end if;
  base := left(base, 18);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;
  insert into public.profiles (id, username, display_name)
  values (new.id, candidate, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Colección ----------
create table if not exists public.collection_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null check (char_length(card_id) between 1 and 64),
  qty int not null default 1 check (qty between 1 and 999),
  grade numeric(3,1) check (grade between 1 and 10),
  photo_path text,
  added_at timestamptz not null default now(),
  unique (user_id, card_id)
);

alter table public.collection_items enable row level security;

create policy "Ver mi colección" on public.collection_items
  for select using (user_id = auth.uid());
create policy "Añadir a mi colección" on public.collection_items
  for insert with check (user_id = auth.uid());
create policy "Editar mi colección" on public.collection_items
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Quitar de mi colección" on public.collection_items
  for delete using (user_id = auth.uid());

-- ---------- Comunidad ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  card_ids text[] not null default '{}',
  tag text not null default 'Charla' check (tag in ('Charla', 'Aperturas', 'Precios', 'Intercambios')),
  created_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (post_id, user_id)
);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;

create policy "Posts visibles para todos" on public.posts for select using (true);
create policy "Publicar como yo" on public.posts for insert with check (user_id = auth.uid());
create policy "Borrar mis posts" on public.posts for delete using (user_id = auth.uid());

create policy "Likes visibles" on public.post_likes for select using (true);
create policy "Dar like como yo" on public.post_likes for insert with check (user_id = auth.uid());
create policy "Quitar mi like" on public.post_likes for delete using (user_id = auth.uid());

-- ---------- Foro ----------
create table if not exists public.threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category text not null check (category in ('Compras', 'Graduar', 'Japonés y chino', 'Falsificaciones', 'Intercambios')),
  title text not null check (char_length(title) between 5 and 160),
  body text not null default '' check (char_length(body) <= 5000),
  solved boolean not null default false,
  created_at timestamptz not null default now(),
  last_activity timestamptz not null default now()
);

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.thread_votes (
  thread_id uuid not null references public.threads (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (thread_id, user_id)
);

alter table public.threads enable row level security;
alter table public.replies enable row level security;
alter table public.thread_votes enable row level security;

create policy "Temas visibles" on public.threads for select using (true);
create policy "Abrir tema como yo" on public.threads for insert with check (user_id = auth.uid());
create policy "Editar mi tema" on public.threads for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Borrar mi tema" on public.threads for delete using (user_id = auth.uid());

create policy "Respuestas visibles" on public.replies for select using (true);
create policy "Responder como yo" on public.replies for insert with check (user_id = auth.uid());
create policy "Borrar mi respuesta" on public.replies for delete using (user_id = auth.uid());

create policy "Votos visibles" on public.thread_votes for select using (true);
create policy "Votar como yo" on public.thread_votes for insert with check (user_id = auth.uid());
create policy "Quitar mi voto" on public.thread_votes for delete using (user_id = auth.uid());

-- Al responder, el tema sube al principio
create or replace function public.bump_thread()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update public.threads set last_activity = now() where id = new.thread_id;
  return new;
end;
$$;

drop trigger if exists on_reply_created on public.replies;
create trigger on_reply_created
  after insert on public.replies
  for each row execute function public.bump_thread();

-- ---------- Fotos de cartas ----------
insert into storage.buckets (id, name, public)
values ('card-photos', 'card-photos', false)
on conflict (id) do nothing;

create policy "Subir mis fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'card-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Ver mis fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'card-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Borrar mis fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'card-photos' and (storage.foldername(name))[1] = auth.uid()::text);
