-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 028 · Tus amigos ven qué materias estás cursando                        │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Requiere la 014. Después conviene correr 020-verificar-pack-anual.sql (ahora con
-- los chequeos de esto; no deja nada).
--
-- CUÁNDO: ANTES de mergear el código que la usa. El código nuevo sube la columna
-- `cursando`: si sale primero, tu lista para amigos deja de actualizarse hasta que se
-- corra. Al revés no pasa nada: la app vieja sube solo las columnas que conoce y lee
-- `mis_amigos()` por nombre (una columna más al final no le cambia nada).
--
-- QUÉ CAMBIA (6-dic: "hay que hacer una diferencia entre quien ya está cursando una
-- materia y quien puede inscribirse", en los redonditos con fotos del plan):
--   · `amigo_lista.cursando`: la misma forma que `disponibles` ([{u, c, n}]), con las
--     materias que tenés en «cursando» en tu plan. La sube tu app.
--   · `mis_amigos()` la devuelve, al final, SOLO de amigos aceptados y SOLO si esa
--     persona aceptó la Privacidad 2026-12-06 o una posterior. Es un dato nuevo que se
--     comparte solo, y la política promete que un cambio se aplica a tu cuenta solo si
--     lo aceptás (igual que las fotos en los grupos, 016). La app tampoco la sube sin
--     esa aceptación: esto es la segunda llave.
--   · Los grupos NO ven esto (siguen viendo solo la lista de disponibles).
-- `progreso` no se toca: de ahí solo se lee la versión del consentimiento.

begin;

-- ── 1 · La columna ────────────────────────────────────────────────────────
alter table public.amigo_lista
  add column if not exists cursando jsonb not null default '[]'::jsonb;

alter table public.amigo_lista drop constraint if exists amigo_lista_cursando_check;
alter table public.amigo_lista add constraint amigo_lista_cursando_check
  check (jsonb_typeof(cursando) = 'array' and jsonb_array_length(cursando) <= 100);

-- tu lista la subís vos: la columna nueva también
grant insert (cursando), update (cursando) on public.amigo_lista to authenticated;

-- ── 2 · Lo que ves de tus amigos ──────────────────────────────────────────
-- Igual que en la 014, con `cursando` al final. Cambia lo que devuelve: drop antes.
drop function if exists public.mis_amigos();
create function public.mis_amigos()
returns table (
  user_id uuid,
  estado text,
  nombre text,
  email text,
  foto text,
  carreras text,
  disponibles jsonb,
  actualizado_at timestamptz,
  cursando jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with mias as (
    select case when a.de = auth.uid() then a.para else a.de end as otro,
           case when a.estado = 'aceptada' then 'amigo'
                when a.para = auth.uid() then 'recibida'
                else 'enviada' end as estado,
           coalesce(a.aceptada_at, a.creada_at) as desde
      from public.amistad a
     where auth.uid() in (a.de, a.para)
  )
  select m.otro,
         m.estado,
         coalesce(l.nombre, '—'),
         case when m.estado in ('amigo', 'recibida') then u.email::text end,
         case when m.estado in ('amigo', 'recibida')
               and u.raw_user_meta_data->>'avatar_url' like 'https://%'
              then u.raw_user_meta_data->>'avatar_url' end,
         case when m.estado = 'amigo' then coalesce(l.carreras, '') else '' end,
         case when m.estado = 'amigo' then coalesce(l.disponibles, '[]'::jsonb) else '[]'::jsonb end,
         case when m.estado = 'amigo' then l.actualizado_at end,
         case when m.estado = 'amigo'
               and p.data->'consentimiento'->>'version' >= '2026-12-06'
              then coalesce(l.cursando, '[]'::jsonb) else '[]'::jsonb end
    from mias m
    left join public.amigo_lista l on l.user_id = m.otro
    left join auth.users u on u.id = m.otro
    left join public.progreso p on p.user_id = m.otro
   order by (m.estado = 'recibida') desc, m.desde desc;
$$;

revoke execute on function public.mis_amigos() from public, anon;
grant execute on function public.mis_amigos() to authenticated;

comment on column public.amigo_lista.cursando is
  'Las materias que la persona tiene en «cursando» ([{u, c, n}]). Solo la ven sus amigos '
  'aceptados, y solo si aceptó la Privacidad 2026-12-06 o posterior (mis_amigos). (028)';

commit;

-- ── Verificación ──────────────────────────────────────────────────────────
-- Tiene que dar una fila: la columna nueva, jsonb, not null.
select column_name, data_type, is_nullable
  from information_schema.columns
 where table_schema = 'public' and table_name = 'amigo_lista' and column_name = 'cursando';
