-- 0009: Shiro Pro. Hasta cuándo es Pro cada usuario y su cliente de Stripe. Se puede ejecutar más de una vez.
alter table public.profiles add column if not exists pro_until timestamptz;
alter table public.profiles add column if not exists stripe_customer text;

-- Estas dos columnas solo las cambia el servidor (webhook de Stripe con la clave secreta).
-- Si un usuario intenta tocarlas desde la web, se ignora el cambio.
create or replace function public.protect_pro_columns()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.pro_until := old.pro_until;
    new.stripe_customer := old.stripe_customer;
  end if;
  return new;
end $$;
drop trigger if exists protect_pro_columns on public.profiles;
create trigger protect_pro_columns before update on public.profiles
  for each row execute function public.protect_pro_columns();
