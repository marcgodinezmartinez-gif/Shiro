-- 0011: simulador de sobres. Colección digital (lo que sale en los sobres virtuales), aparte de las cartas
-- físicas. Se puede ejecutar más de una vez.
create table if not exists public.digital_cards (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null,
  lang text not null check (lang in ('es', 'en', 'ja', 'fr', 'de', 'it', 'pt')),
  set_id text not null,
  qty int not null default 1 check (qty between 1 and 9999),
  tier text,
  first_at timestamptz not null default now(),
  primary key (user_id, card_id, lang)
);
alter table public.digital_cards enable row level security;
drop policy if exists "Mi colección digital" on public.digital_cards;
create policy "Mi colección digital" on public.digital_cards for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.digital_cards to authenticated;

-- Suma las cartas de un sobre de una vez (si ya la tenías, sube la cantidad)
create or replace function public.add_digital(items jsonb)
returns void language sql security invoker as $$
  insert into public.digital_cards (card_id, lang, set_id, qty, tier)
  select x->>'card_id', x->>'lang', x->>'set_id', coalesce((x->>'qty')::int, 1), x->>'tier'
  from jsonb_array_elements(items) x
  on conflict (user_id, card_id, lang) do update set qty = public.digital_cards.qty + excluded.qty;
$$;
grant execute on function public.add_digital(jsonb) to authenticated;
