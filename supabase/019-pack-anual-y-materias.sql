-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 019 · El pack es anual, y cada uno dice en qué materias quedó            │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Requiere la 016. Después conviene correr 020-verificar-pack-anual.sql (no deja nada).
--
-- CUÁNDO: justo antes de mergear el código que la usa. Entre esta migración y el
-- deploy, la pestaña Inscripción del código viejo muestra un error (pide la columna
-- `periodo`, que se va); el resto de la app sigue andando. Al revés pasa lo mismo.
-- No vale la pena el expandir → contraer de la 006/007: el 5-dic había UNA fila
-- cargada, y era del 1° cuatrimestre.
--
-- QUÉ CAMBIA:
--   1. EL PACK ES ANUAL. La 016 guardaba uno por cuatrimestre; en UADE el pack se
--      elige una vez por ciclo lectivo. Sale `periodo` y la clave pasa a ser
--      (cuenta, plan, ciclo). Si alguien tenía dos (uno por cuatrimestre), queda el
--      del 1°: es el del principio del año.
--   2. LAS MATERIAS EN LAS QUE QUEDASTE. Todos se bajan de alguna del pack y se
--      anotan a mano en otras, así que el número solo no alcanza: `materias` es la
--      lista de códigos (del mismo plan) en los que quedaste ese año.
--
-- QUIÉN VE QUÉ (decisión de producto, 5-dic — igual que el pack):
--   · tus amigos ACEPTADOS ven tu pack y tus materias, con tu nombre;
--   · el resto de tu carrera sigue viendo SOLO EL NÚMERO del pack (packs_conocidos
--     no devuelve materias);
--   · los grupos no ven nada de esto.
-- `progreso` NO SE TOCA (la app marca "cursando" en tu plan desde el teléfono).

-- ── 1 · Un pack por año ───────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'pack_eleccion'
                and column_name = 'periodo') then
    -- dos filas del mismo año: queda la del 1° cuatrimestre
    delete from public.pack_eleccion e
     where e.periodo = 2
       and exists (select 1 from public.pack_eleccion o
                    where o.user_id = e.user_id and o.plan_id = e.plan_id
                      and o.ciclo = e.ciclo and o.periodo = 1);
    alter table public.pack_eleccion drop constraint if exists pack_eleccion_pkey;
    alter table public.pack_eleccion drop column periodo;
  end if;
end;
$$;

alter table public.pack_eleccion drop constraint if exists pack_eleccion_pkey;
alter table public.pack_eleccion add constraint pack_eleccion_pkey primary key (user_id, plan_id, ciclo);

drop index if exists public.pack_eleccion_plan_idx;
create index if not exists pack_eleccion_plan_idx on public.pack_eleccion (plan_id, ciclo);

-- ── 2 · Las materias en las que quedaste ──────────────────────────────────
-- Códigos del plan (como `3.4.071`), sin nombres: el nombre sale del plan. Hasta 30,
-- y cada código con la forma de los de `materia.cod`.
alter table public.pack_eleccion
  add column if not exists materias text[] not null default '{}';

alter table public.pack_eleccion drop constraint if exists pack_eleccion_materias_check;
alter table public.pack_eleccion add constraint pack_eleccion_materias_check check (
  cardinality(materias) <= 30
  and array_position(materias, null) is null
  and array_to_string(materias, ',') ~ '^([A-Za-z0-9._-]{1,20}(,[A-Za-z0-9._-]{1,20})*)?$'
);

-- ── 3 · Las funciones, sin cuatrimestre ───────────────────────────────────
-- Cambian los argumentos y lo que devuelven: hay que borrarlas antes de crearlas.
drop function if exists public.packs_conocidos(text, int, int);
drop function if exists public.packs_de_mis_amigos();

-- Los packs que cargó cualquiera para un plan y un año: SOLO año académico y número.
-- Sin user_id, sin nombre, sin conteo (`distinct`) y SIN MATERIAS.
create or replace function public.packs_conocidos(p_plan text, p_ciclo int)
returns table (anio smallint, pack text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta.';
  end if;
  return query
    select distinct e.anio, e.pack
      from public.pack_eleccion e
     where e.plan_id = p_plan and e.ciclo = p_ciclo
     order by e.anio, e.pack;
end;
$$;

-- El pack y las materias de cada uno de tus amigos ACEPTADOS (en cualquier plan y año:
-- la app filtra). Una solicitud pendiente no muestra nada.
create or replace function public.packs_de_mis_amigos()
returns table (user_id uuid, plan_id text, ciclo smallint, anio smallint, pack text, materias text[])
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id, e.plan_id, e.ciclo, e.anio, e.pack, e.materias
    from public.amistad a
    join public.pack_eleccion e
      on e.user_id = case when a.de = auth.uid() then a.para else a.de end
   where a.estado = 'aceptada' and auth.uid() in (a.de, a.para);
$$;

revoke execute on function public.packs_conocidos(text, int) from public, anon;
revoke execute on function public.packs_de_mis_amigos() from public, anon;
grant execute on function public.packs_conocidos(text, int) to authenticated;
grant execute on function public.packs_de_mis_amigos() to authenticated;

comment on table public.pack_eleccion is
  'A qué pack se anota cada cuenta, por plan y ciclo lectivo, y en qué materias quedó. '
  'Los amigos aceptados lo ven con el nombre; el resto, solo el número (packs_conocidos). '
  '(016, anual desde la 019)';
