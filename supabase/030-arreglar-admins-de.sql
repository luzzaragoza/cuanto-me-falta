-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 030 · `admins_de()` deja de leer columnas que ya no existen              │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor (Role: postgres) → pegar TODO → Run.
-- Idempotente. Requiere 011 y 029.
--
-- EL PROBLEMA: la 008 creó `admins_de()` devolviendo `crear`, `editar` y `eliminar` de
-- `admin_uni`. La 011 borró esas tres columnas pero no tocó la función, y Postgres no lo
-- impide: una función `language sql` no queda atada a las columnas que lee. Desde la 011,
-- llamarla da `column a.crear does not exist`, así que en `#admin` la lista de admins de
-- una universidad no carga. Se encontró el 7-dic al comparar el repo con producción.
--
-- LA FORMA: la misma función, sin esas tres columnas. La app (`AdminHabilitado.desde`)
-- ya solo lee `user_id`, `email` y `otorgado_at`, así que no hay que cambiar código.
-- Cambia el tipo que devuelve, y eso `create or replace` no lo deja hacer: hay que
-- borrarla y crearla de nuevo, dentro de la misma transacción (nadie la ve faltar).

begin;

drop function if exists public.admins_de(text);

/**
 * Los admins habilitados en una universidad, con su mail.
 * Solo para el superadmin: para cualquier otro, lista vacía.
 */
create function public.admins_de(p_uni text)
returns table (user_id uuid, email text, otorgado_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.user_id, u.email::text, a.otorgado_at
    from public.admin_uni a
    join auth.users u on u.id = a.user_id
   where a.universidad_id = p_uni
     and public.es_superadmin()
   order by u.email;
$$;

revoke all on function public.admins_de(text) from public, anon;
grant execute on function public.admins_de(text) to authenticated;

insert into interno.migracion (numero, nombre) values ('030', 'arreglar-admins-de')
on conflict (numero) do update set aplicada_at = now(), aplicada_por = current_user;

commit;

-- ── Verificación ──────────────────────────────────────────────────────────
-- Tiene que devolver 0 filas y NO un error (como postgres no sos superadmin de la app,
-- la lista sale vacía). Antes de esta migración, esto mismo daba `a.crear does not exist`.
select * from public.admins_de('uade');
