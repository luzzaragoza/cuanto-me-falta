-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 027 · El número de clase de cada materia en la que te inscribiste        │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Requiere la 019. Después conviene correr 020-verificar-pack-anual.sql (ahora con
-- los chequeos de las clases; no deja nada).
--
-- CUÁNDO: ANTES de mergear el código que la usa. El código nuevo pide la columna
-- `clases`: si sale primero, la pestaña Inscripción muestra un error. Al revés no
-- pasa nada: la app vieja pide columnas con nombre (no ve `clases`), lee
-- `packs_de_mis_amigos()` por nombre (una columna más al final no le cambia nada) y
-- al guardar no manda `clases`, así que el upsert no la toca. No hace falta
-- expandir → contraer.
--
-- QUÉ CAMBIA (6-dic: "así como el pack tiene su código, el número de clase define a
-- qué materia te inscribís"): el pack dice el año y el turno, pero la clase es la que
-- dice en cuál de las comisiones de una materia quedaste. Con el número, dos amigas
-- saben si van a estar en la MISMA clase, no solo en la misma materia.
--   · `pack_eleccion.clases`: un objeto { código de materia → número de clase },
--     opcional por materia (la que no tiene, no está). Ej.: {"3.4.071": "1234"}.
--   · La forma la cuida la base (`clases_validas`): hasta 30, la clave con la forma
--     de un código de materia y el número de 1 a 12 letras, dígitos, `.` o `-`. No
--     sabemos todavía si en UADE es siempre un número, así que no se exige.
--   · Que cada clave sea una de `materias` lo cuida la app (una materia que sacás
--     se lleva su clase), no la base: así una versión vieja de la app que guarda
--     `materias` sin saber de clases no choca con un chequeo.
--
-- QUIÉN VE QUÉ (igual que las materias, ADR-23):
--   · tus amigos ACEPTADOS ven tus clases, con tu nombre (`packs_de_mis_amigos`);
--   · el resto de tu carrera NO: `packs_conocidos()` sigue devolviendo solo año y
--     número de pack;
--   · los grupos no ven nada de esto.
-- `progreso` NO SE TOCA.

begin;

-- ── 1 · La columna ────────────────────────────────────────────────────────
alter table public.pack_eleccion
  add column if not exists clases jsonb not null default '{}'::jsonb;

-- plpgsql y no sql: así el `if` corta antes de `jsonb_each`, que con algo que no es
-- un objeto da error en vez de false.
create or replace function public.clases_validas(c jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(c) is distinct from 'object' then
    return false;
  end if;
  return (
    select count(*) <= 30
       and coalesce(bool_and(
             e.key ~ '^[A-Za-z0-9._-]{1,20}$'
             and jsonb_typeof(e.value) = 'string'
             and (e.value #>> '{}') ~ '^[A-Za-z0-9.-]{1,12}$'), true)
      from jsonb_each(c) e
  );
end;
$$;

alter table public.pack_eleccion drop constraint if exists pack_eleccion_clases_check;
alter table public.pack_eleccion add constraint pack_eleccion_clases_check
  check (public.clases_validas(clases));

-- ── 2 · Los amigos la ven ─────────────────────────────────────────────────
-- Cambia lo que devuelve: hay que borrarla antes de crearla.
drop function if exists public.packs_de_mis_amigos();

create or replace function public.packs_de_mis_amigos()
returns table (user_id uuid, plan_id text, ciclo smallint, anio smallint, pack text,
               materias text[], clases jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id, e.plan_id, e.ciclo, e.anio, e.pack, e.materias, e.clases
    from public.amistad a
    join public.pack_eleccion e
      on e.user_id = case when a.de = auth.uid() then a.para else a.de end
   where a.estado = 'aceptada' and auth.uid() in (a.de, a.para);
$$;

revoke execute on function public.packs_de_mis_amigos() from public, anon;
grant execute on function public.packs_de_mis_amigos() to authenticated;

comment on table public.pack_eleccion is
  'A qué pack se anota cada cuenta, por plan y ciclo lectivo, en qué materias quedó y, '
  'si lo cargó, en qué clase de cada una. Los amigos aceptados lo ven con el nombre; el '
  'resto, solo el número del pack (packs_conocidos). (016, anual desde la 019, clases '
  'desde la 027)';

commit;

-- ── Verificación ──────────────────────────────────────────────────────────
-- Tiene que dar una fila: la columna nueva, jsonb, not null.
select column_name, data_type, is_nullable
  from information_schema.columns
 where table_schema = 'public' and table_name = 'pack_eleccion' and column_name = 'clases';
