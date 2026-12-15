-- 0007: permisos de tabla que faltaban.
-- Las políticas RLS deciden QUÉ filas ve o cambia cada uno; estos GRANT solo abren la tabla
-- para que esas políticas se apliquen. Sin ellos, Supabase responde 403 / 42501
-- (por ejemplo «No se pudo crear la carpeta»). Se puede ejecutar más de una vez.

grant usage on schema public to anon, authenticated;

-- Lectura pública (las políticas RLS siguen filtrando)
grant select on public.profiles, public.collection_items, public.binders, public.posts, public.post_likes,
  public.threads, public.replies, public.thread_votes to anon, authenticated;

-- Escritura de cada usuario sobre lo suyo (las políticas RLS lo limitan a sus filas)
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.collection_items to authenticated;
grant insert, delete on public.binders to authenticated;
grant insert, update, delete on public.posts to authenticated;
grant insert, delete on public.post_likes to authenticated;
grant insert, update, delete on public.threads to authenticated;
grant insert, update, delete on public.replies to authenticated;
grant insert, update, delete on public.thread_votes to authenticated;
