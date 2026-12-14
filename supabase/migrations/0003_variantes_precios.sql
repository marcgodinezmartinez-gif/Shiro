-- Shiro · Variantes, copias e historial de precios
-- Ejecutar una vez en Supabase → SQL Editor → Run (después de 0002_carpetas.sql).

-- 1) Variantes: la misma carta puede estar en normal, reverse holo, holo o 1ª edición, con varias copias.
alter table public.collection_items add column if not exists variant text not null default 'normal'
  check (variant in ('normal', 'reverse', 'holo', 'firstEdition', 'wPromo'));
alter table public.collection_items drop constraint if exists collection_items_user_card_lang_key;
alter table public.collection_items drop constraint if exists collection_items_user_card_lang_variant_key;
alter table public.collection_items add constraint collection_items_user_card_lang_variant_key unique (user_id, card_id, lang, variant);

-- 2) Precios diarios (los rellena la tarea automática de GitHub; la web solo los lee).
create table if not exists public.card_prices (
  card_id text not null,
  set_id text not null,
  day date not null default current_date,
  cm_trend numeric(10,2),        -- Cardmarket, tendencia, EUR
  cm_trend_holo numeric(10,2),   -- Cardmarket, versión reverse/holo, EUR
  cm_avg30 numeric(10,2),        -- Cardmarket, media 30 días, EUR
  cm_low numeric(10,2),          -- Cardmarket, precio más bajo, EUR
  tcp_market numeric(10,2),      -- TCGplayer, precio de mercado, USD
  primary key (card_id, day)
);
create index if not exists card_prices_set_day_idx on public.card_prices (set_id, day);

alter table public.card_prices enable row level security;
drop policy if exists "Precios públicos" on public.card_prices;
create policy "Precios públicos" on public.card_prices for select using (true);
-- Sin políticas de escritura: solo la clave de servicio (en GitHub, nunca en la web) puede escribir.

-- Último precio de cada carta
create or replace view public.card_prices_latest
with (security_invoker = true) as
select distinct on (card_id) card_id, set_id, day, cm_trend, cm_trend_holo, cm_avg30, cm_low, tcp_market
from public.card_prices
order by card_id, day desc;

-- Qué cartas seguir aunque sean de sets antiguos: las que alguien tiene en su colección
create or replace function public.tracked_card_ids()
returns setof text
language sql
stable
security definer set search_path = public
as $$
  select distinct card_id from public.collection_items where card_id like '%-%';
$$;
revoke all on function public.tracked_card_ids() from public, anon, authenticated;
grant execute on function public.tracked_card_ids() to service_role;

-- Permisos: la tarea diaria escribe con la clave de servicio; la web solo lee.
grant select, insert, update on public.card_prices to service_role;
grant select on public.card_prices, public.card_prices_latest to anon, authenticated;
