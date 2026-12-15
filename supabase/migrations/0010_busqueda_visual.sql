-- 0010: búsqueda por imagen. Una huella visual (512 números) por carta del catálogo, y una función que
-- devuelve las cartas más parecidas a una foto. Se puede ejecutar más de una vez.
create extension if not exists vector with schema extensions;

create table if not exists public.card_vectors (
  card_id text not null,
  lang text not null,                 -- 'en' sirve para todos los idiomas occidentales (mismo dibujo e id)
  set_id text not null,
  local_id text not null,
  set_total int,
  name text not null,
  image text not null,                -- dirección base de la imagen en TCGdex
  emb extensions.halfvec(512) not null,
  updated_at timestamptz not null default now(),
  primary key (card_id, lang)
);
create index if not exists card_vectors_emb_idx on public.card_vectors using hnsw (emb extensions.halfvec_cosine_ops);

alter table public.card_vectors enable row level security;
drop policy if exists "Catálogo visible" on public.card_vectors;
create policy "Catálogo visible" on public.card_vectors for select using (true);
grant select on public.card_vectors to anon, authenticated;
grant select, insert, update, delete on public.card_vectors to service_role;

-- Las k cartas más parecidas (similitud de coseno, 1 = idénticas)
create or replace function public.match_cards(q text, k int default 30)
returns table (card_id text, lang text, set_id text, local_id text, set_total int, name text, image text, similarity real)
language sql stable
set search_path = public, extensions
as $$
  select card_id, lang, set_id, local_id, set_total, name, image, (1 - (emb <=> q::halfvec(512)))::real as similarity
  from public.card_vectors
  order by emb <=> q::halfvec(512)
  limit least(greatest(k, 1), 60);
$$;
grant execute on function public.match_cards(text, int) to anon, authenticated;
