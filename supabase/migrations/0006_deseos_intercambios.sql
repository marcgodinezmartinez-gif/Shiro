-- Shiro · Lista de deseos, intercambios, mensajes privados y avisos
-- Ejecutar una vez en Supabase → SQL Editor → Run (después de 0005).

-- 1) Preferencias de avisos en el perfil
alter table public.profiles add column if not exists notify_price boolean not null default true;
alter table public.profiles add column if not exists notify_social boolean not null default true;

-- 2) Lista de deseos (con precio objetivo opcional para el aviso)
create table if not exists public.wishlist (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  card_id text not null check (char_length(card_id) between 1 and 64),
  lang text not null check (lang in ('es', 'en', 'ja', 'fr', 'de', 'it', 'pt')),
  set_id text,
  max_price numeric(10,2) check (max_price is null or max_price > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, card_id, lang)
);
alter table public.wishlist enable row level security;
drop policy if exists "Mi lista de deseos" on public.wishlist;
create policy "Mi lista de deseos" on public.wishlist for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Listas de deseos públicas" on public.wishlist;
create policy "Listas de deseos públicas" on public.wishlist for select using (
  exists (select 1 from public.profiles p where p.id = wishlist.user_id and p.public_profile and p.show_collection)
);
grant select on public.wishlist to anon;
grant select, insert, update, delete on public.wishlist to authenticated;

-- 3) Copias disponibles para cambiar
alter table public.collection_items add column if not exists for_trade boolean not null default false;

-- 4) Mensajes privados
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  card_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender <> recipient)
);
create index if not exists messages_pair_idx on public.messages (least(sender, recipient), greatest(sender, recipient), created_at);
create index if not exists messages_recipient_idx on public.messages (recipient, read_at);
alter table public.messages enable row level security;
drop policy if exists "Ver mis mensajes" on public.messages;
create policy "Ver mis mensajes" on public.messages for select using (auth.uid() in (sender, recipient));
drop policy if exists "Enviar como yo" on public.messages;
create policy "Enviar como yo" on public.messages for insert with check (sender = auth.uid());
drop policy if exists "Marcar como leídos" on public.messages;
create policy "Marcar como leídos" on public.messages for update using (recipient = auth.uid()) with check (recipient = auth.uid());
grant select, insert, update on public.messages to authenticated;

-- 5) Avisos
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('price', 'comment', 'follow', 'reply', 'message', 'trade')),
  actor uuid references public.profiles (id) on delete cascade,
  card_id text,
  lang text,
  ref_id uuid,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "Ver mis avisos" on public.notifications;
create policy "Ver mis avisos" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "Marcar mis avisos" on public.notifications;
create policy "Marcar mis avisos" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Borrar mis avisos" on public.notifications;
create policy "Borrar mis avisos" on public.notifications for delete using (user_id = auth.uid());
grant select, update, delete on public.notifications to authenticated;

-- Avisos automáticos: comentario en tu post, nuevo seguidor, respuesta en tu tema
create or replace function public.notify_social()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  owner uuid;
begin
  if tg_table_name = 'post_comments' then
    select user_id into owner from public.posts where id = new.post_id;
    if owner is not null and owner <> new.user_id and (select notify_social from public.profiles where id = owner) then
      insert into public.notifications (user_id, kind, actor, ref_id, data)
      values (owner, 'comment', new.user_id, new.post_id, jsonb_build_object('text', left(new.body, 120)));
    end if;
  elsif tg_table_name = 'follows' then
    if (select notify_social from public.profiles where id = new.followee) then
      insert into public.notifications (user_id, kind, actor) values (new.followee, 'follow', new.follower);
    end if;
  elsif tg_table_name = 'replies' then
    select user_id into owner from public.threads where id = new.thread_id;
    if owner is not null and owner <> new.user_id and (select notify_social from public.profiles where id = owner) then
      insert into public.notifications (user_id, kind, actor, ref_id, data)
      values (owner, 'reply', new.user_id, new.thread_id, jsonb_build_object('text', left(new.body, 120)));
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists notify_comment on public.post_comments;
create trigger notify_comment after insert on public.post_comments for each row execute function public.notify_social();
drop trigger if exists notify_follow on public.follows;
create trigger notify_follow after insert on public.follows for each row execute function public.notify_social();
drop trigger if exists notify_reply on public.replies;
create trigger notify_reply after insert on public.replies for each row execute function public.notify_social();

-- 6) Coincidencias de intercambio para el usuario actual
--    'tienen': otros tienen para cambiar algo de tu lista de deseos
--    'buscan': otros buscan algo que tú tienes para cambiar
create or replace function public.trade_matches()
returns table (direction text, user_id uuid, username text, display_name text, card_id text, lang text)
language sql
stable
security definer set search_path = public
as $$
  select 'tienen', p.id, p.username, p.display_name, c.card_id, c.lang
  from public.wishlist w
  join public.collection_items c on c.card_id = w.card_id and c.lang = w.lang and c.for_trade and c.user_id <> w.user_id
  join public.profiles p on p.id = c.user_id and p.public_profile and p.show_collection
  where w.user_id = auth.uid()
  union
  select 'buscan', p.id, p.username, p.display_name, w.card_id, w.lang
  from public.collection_items c
  join public.wishlist w on w.card_id = c.card_id and w.lang = c.lang and w.user_id <> c.user_id
  join public.profiles p on p.id = w.user_id and p.public_profile and p.show_collection
  where c.user_id = auth.uid() and c.for_trade;
$$;
revoke all on function public.trade_matches() from public, anon;
grant execute on function public.trade_matches() to authenticated;

-- 7) Avisos de precio: los genera la tarea diaria después de guardar precios
create or replace function public.generate_price_alerts()
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  n integer;
begin
  insert into public.notifications (user_id, kind, card_id, lang, data)
  select w.user_id, 'price', w.card_id, w.lang,
         jsonb_build_object('price', lp.cm_trend, 'max', w.max_price)
  from public.wishlist w
  join public.profiles p on p.id = w.user_id and p.notify_price
  join public.card_prices_latest lp on lp.card_id = w.card_id
  where w.max_price is not null
    and w.lang <> 'ja'
    and lp.cm_trend is not null
    and lp.cm_trend <= w.max_price
    and lp.day >= current_date - 1
    and not exists (
      select 1 from public.notifications n
      where n.user_id = w.user_id and n.kind = 'price' and n.card_id = w.card_id and n.lang = w.lang
        and n.created_at > now() - interval '7 days'
    );
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.generate_price_alerts() from public, anon, authenticated;
grant execute on function public.generate_price_alerts() to service_role;

-- La tarea diaria también sigue los precios de las cartas en listas de deseos
create or replace function public.tracked_card_ids()
returns setof text
language sql
stable
security definer set search_path = public
as $$
  select card_id from public.collection_items where card_id like '%-%'
  union
  select card_id from public.wishlist where card_id like '%-%';
$$;
revoke all on function public.tracked_card_ids() from public, anon, authenticated;
grant execute on function public.tracked_card_ids() to service_role;
