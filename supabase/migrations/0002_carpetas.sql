-- Shiro · Carpetas por set e idioma
-- Ejecutar una vez en Supabase → SQL Editor → Run (después de 0001_init.sql).

-- 1) Cada carta guardada lleva su idioma y su set.
--    Las cartas de ejemplo que ya tenías son de la edición japonesa.
alter table public.collection_items add column if not exists lang text not null default 'ja'
  check (lang in ('es', 'en', 'ja', 'fr', 'de', 'it', 'pt'));
alter table public.collection_items add column if not exists set_id text
  check (set_id is null or char_length(set_id) between 1 and 64);

-- La misma carta puede estar en varios idiomas.
alter table public.collection_items drop constraint if exists collection_items_user_id_card_id_key;
alter table public.collection_items drop constraint if exists collection_items_user_card_lang_key;
alter table public.collection_items add constraint collection_items_user_card_lang_key unique (user_id, card_id, lang);
create index if not exists collection_items_user_set_idx on public.collection_items (user_id, set_id, lang);

-- 2) Carpetas: una por set e idioma. Permite tener carpetas vacías y ordenarlas.
create table if not exists public.binders (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  set_id text not null check (char_length(set_id) between 1 and 64),
  lang text not null check (lang in ('es', 'en', 'ja', 'fr', 'de', 'it', 'pt')),
  created_at timestamptz not null default now(),
  primary key (user_id, set_id, lang)
);

alter table public.binders enable row level security;

drop policy if exists "Ver mis carpetas" on public.binders;
create policy "Ver mis carpetas" on public.binders
  for select using (user_id = auth.uid());
drop policy if exists "Crear mis carpetas" on public.binders;
create policy "Crear mis carpetas" on public.binders
  for insert with check (user_id = auth.uid());
drop policy if exists "Borrar mis carpetas" on public.binders;
create policy "Borrar mis carpetas" on public.binders
  for delete using (user_id = auth.uid());

-- 3) Registro con usuario y contraseña: el usuario elegido al registrarse se guarda en el perfil.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  wanted text;
  base text;
  candidate text;
  n int := 0;
begin
  wanted := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  if wanted ~ '^[a-z0-9_.]{3,24}$' and not exists (select 1 from public.profiles where username = wanted) then
    candidate := wanted;
  else
    base := lower(regexp_replace(split_part(coalesce(new.email, 'coleccionista'), '@', 1), '[^a-z0-9_.]', '', 'g'));
    if char_length(base) < 3 then base := 'coleccionista'; end if;
    base := left(base, 18);
    candidate := base;
    while exists (select 1 from public.profiles where username = candidate) loop
      n := n + 1;
      candidate := base || n::text;
    end loop;
  end if;
  insert into public.profiles (id, username, display_name)
  values (new.id, candidate, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'username', ''));
  return new;
end;
$$;

-- ¿Está libre este nombre de usuario? (se puede llamar sin sesión)
create or replace function public.username_available(u text)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select lower(u) ~ '^[a-z0-9_.]{3,24}$' and not exists (select 1 from public.profiles where username = lower(u));
$$;
grant execute on function public.username_available(text) to anon, authenticated;
