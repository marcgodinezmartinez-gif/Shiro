-- Shiro · Comentarios en publicaciones y borrar la cuenta
-- Ejecutar una vez en Supabase → SQL Editor → Run (después de 0004).

-- 1) Comentarios
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);
create index if not exists post_comments_user_idx on public.post_comments (user_id);

alter table public.post_comments enable row level security;
drop policy if exists "Comentarios visibles" on public.post_comments;
create policy "Comentarios visibles" on public.post_comments for select using (true);
drop policy if exists "Comentar como yo" on public.post_comments;
create policy "Comentar como yo" on public.post_comments for insert with check (user_id = auth.uid());
drop policy if exists "Borrar mis comentarios" on public.post_comments;
create policy "Borrar mis comentarios" on public.post_comments for delete using (user_id = auth.uid());
-- El autor de una publicación puede borrar comentarios en ella
drop policy if exists "Borrar comentarios en mis posts" on public.post_comments;
create policy "Borrar comentarios en mis posts" on public.post_comments for delete using (
  exists (select 1 from public.posts p where p.id = post_comments.post_id and p.user_id = auth.uid())
);
grant select on public.post_comments to anon, authenticated;
grant insert, delete on public.post_comments to authenticated;

-- 2) Borrar mi cuenta: elimina el usuario y, en cascada, su perfil, colección, carpetas,
--    publicaciones, comentarios, temas, respuestas, likes, votos y seguimientos.
--    Las fotos de cartas las borra la web antes de llamar a esta función.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'No hay sesión';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
