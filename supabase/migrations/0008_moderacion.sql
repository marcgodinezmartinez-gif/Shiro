-- 0008: moderación. Reportar contenido y bloquear usuarios. Se puede ejecutar más de una vez.

-- Reportes: cada usuario reporta una vez cada cosa. Solo ve los suyos; tú los revisas en el panel de Supabase.
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'thread', 'reply', 'user', 'message')),
  target_id text not null check (char_length(target_id) between 1 and 64),
  target_user uuid references auth.users (id) on delete set null,
  reason text not null check (reason in ('spam', 'estafa', 'acoso', 'inapropiado', 'falsificacion', 'otro')),
  details text check (char_length(details) <= 500),
  status text not null default 'pendiente' check (status in ('pendiente', 'revisado', 'descartado')),
  created_at timestamptz not null default now(),
  unique (reporter, target_type, target_id)
);
alter table public.reports enable row level security;
drop policy if exists "Crear mis reportes" on public.reports;
create policy "Crear mis reportes" on public.reports for insert with check (reporter = auth.uid());
drop policy if exists "Ver mis reportes" on public.reports;
create policy "Ver mis reportes" on public.reports for select using (reporter = auth.uid());
grant select, insert on public.reports to authenticated;

-- Bloqueos: a quien bloqueas no ves sus publicaciones, comentarios, temas ni mensajes, y no puede escribirte.
create table if not exists public.blocks (
  blocker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
drop policy if exists "Mis bloqueos" on public.blocks;
create policy "Mis bloqueos" on public.blocks for all using (blocker = auth.uid()) with check (blocker = auth.uid());
grant select, insert, delete on public.blocks to authenticated;

-- Quien te ha bloqueado no puede mandarte mensajes
drop policy if exists "No escribir a quien te bloquea" on public.messages;
create policy "No escribir a quien te bloquea" on public.messages as restrictive for insert
  with check (not exists (select 1 from public.blocks b where b.blocker = messages.recipient and b.blocked = auth.uid()));

-- Vista rápida para revisar en el panel: reportes pendientes, lo más reportado primero
create or replace view public.reports_pending as
  select target_type, target_id, target_user, count(*) as veces, array_agg(distinct reason) as motivos, max(created_at) as ultimo
  from public.reports where status = 'pendiente'
  group by target_type, target_id, target_user
  order by veces desc, ultimo desc;
revoke all on public.reports_pending from anon, authenticated;
