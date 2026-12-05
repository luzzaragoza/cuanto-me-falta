-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 016 · Packs de inscripción y fotos de Google en los grupos               │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Requiere la 012 (grupos) y la 014 (amigos). Se puede correr ANTES del deploy:
-- solo agrega una tabla y funciones que el código viejo no conoce. Después conviene
-- correr 017-verificar-packs-y-fotos.sql (termina deshaciendo todo).
--
-- QUÉ ES (packs): en UADE, lo primero que se habilita es la inscripción a un PACK de
-- materias: un número (por ejemplo 1478) para una carrera, un año académico y un
-- turno. Cada cuenta puede decir a qué pack se anota en un ciclo y cuatrimestre. Con
-- eso, la próxima persona de la misma carrera ya sabe qué números existen, y los
-- amigos se ponen de acuerdo.
--
-- QUIÉN VE QUÉ (decisión de producto, 3-dic):
--   · tus amigos ACEPTADOS ven a qué pack te anotás, con tu nombre;
--   · el resto de tu carrera ve SOLO EL NÚMERO: ni nombres, ni cuántas personas;
--   · los grupos no ven tu pack (salvo quien además es tu amigo).
-- `progreso` NO SE TOCA.
--
-- QUÉ ES (fotos): la foto de Google de cada integrante de tus grupos. No se copia a
-- ninguna tabla: `fotos_de_mis_grupos()` la lee de `auth.users` en el momento, solo
-- de quienes están en un grupo con vos, y solo si es una dirección https.
-- Y SOLO de quien aceptó la Privacidad 2026-12-03 o posterior: quien se sumó a un grupo
-- antes aceptó compartir su nombre, su carrera y su lista, no su foto. La política
-- promete que un cambio se aplica a tu cuenta solo si lo aceptás (lo lee del registro
-- de consentimiento que guarda la app en `progreso.data`; no lee nada más de ahí).

-- ── Packs ─────────────────────────────────────────────────────────────────
-- Una fila por cuenta, plan y cuatrimestre: a qué pack te anotás.
create table if not exists public.pack_eleccion (
  user_id         uuid not null references auth.users(id) on delete cascade,
  plan_id         text not null check (char_length(plan_id) between 1 and 80),
  ciclo           smallint not null check (ciclo between 2024 and 2100),
  periodo         smallint not null check (periodo in (1, 2)),
  anio            smallint not null check (anio between 1 and 8),  -- año académico del pack
  pack            text not null check (pack ~ '^[0-9]{1,8}$'),
  actualizado_at  timestamptz not null default now(),
  primary key (user_id, plan_id, ciclo, periodo)
);
create index if not exists pack_eleccion_plan_idx on public.pack_eleccion (plan_id, ciclo, periodo);

-- RLS: cada uno ve y toca SOLO lo suyo. Lo de los demás sale de las funciones de
-- abajo, que deciden qué se ve.
alter table public.pack_eleccion enable row level security;

drop policy if exists pack_leer on public.pack_eleccion;
create policy pack_leer on public.pack_eleccion
  for select to authenticated using (user_id = auth.uid());
drop policy if exists pack_crear on public.pack_eleccion;
create policy pack_crear on public.pack_eleccion
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists pack_actualizar on public.pack_eleccion;
create policy pack_actualizar on public.pack_eleccion
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists pack_borrar on public.pack_eleccion;
create policy pack_borrar on public.pack_eleccion
  for delete to authenticated using (user_id = auth.uid());

-- (El `upsert` de la app reescribe toda la fila, claves incluidas: el UPDATE va sobre
-- todas las columnas, y el `with check` de arriba asegura que siga siendo tuya.)
revoke all on public.pack_eleccion from anon;
grant select, insert, update, delete on public.pack_eleccion to authenticated;

-- Los packs que cargó cualquiera para un plan y un cuatrimestre: SOLO año y número.
-- Sin user_id, sin nombre, sin conteo (`distinct`): no hay forma de saber quién ni cuántos.
create or replace function public.packs_conocidos(p_plan text, p_ciclo int, p_periodo int)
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
     where e.plan_id = p_plan and e.ciclo = p_ciclo and e.periodo = p_periodo
     order by e.anio, e.pack;
end;
$$;

-- A qué pack se anota cada uno de tus amigos ACEPTADOS (en cualquier plan y cuatrimestre:
-- la app filtra). Una solicitud pendiente no muestra nada.
create or replace function public.packs_de_mis_amigos()
returns table (user_id uuid, plan_id text, ciclo smallint, periodo smallint, anio smallint, pack text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.user_id, e.plan_id, e.ciclo, e.periodo, e.anio, e.pack
    from public.amistad a
    join public.pack_eleccion e
      on e.user_id = case when a.de = auth.uid() then a.para else a.de end
   where a.estado = 'aceptada' and auth.uid() in (a.de, a.para);
$$;

-- ── Fotos en los grupos ───────────────────────────────────────────────────
-- La foto de Google de quienes están en algún grupo con vos (vos incluida), si
-- aceptaron la versión de la Privacidad que la incluye.
create or replace function public.fotos_de_mis_grupos()
returns table (user_id uuid, foto text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct u.id, u.raw_user_meta_data->>'avatar_url'
    from public.grupo_miembro yo
    join public.grupo_miembro m on m.grupo_id = yo.grupo_id
    join auth.users u on u.id = m.user_id
    join public.progreso p on p.user_id = m.user_id
   where yo.user_id = auth.uid()
     and u.raw_user_meta_data->>'avatar_url' like 'https://%'
     and p.data->'consentimiento'->>'version' >= '2026-12-03';
$$;

revoke execute on function public.packs_conocidos(text, int, int) from public, anon;
revoke execute on function public.packs_de_mis_amigos() from public, anon;
revoke execute on function public.fotos_de_mis_grupos() from public, anon;
grant execute on function public.packs_conocidos(text, int, int) to authenticated;
grant execute on function public.packs_de_mis_amigos() to authenticated;
grant execute on function public.fotos_de_mis_grupos() to authenticated;

comment on table public.pack_eleccion is
  'A qué pack de inscripción se anota cada cuenta, por plan y cuatrimestre. Los amigos '
  'aceptados lo ven con el nombre; el resto, solo el número (packs_conocidos). (016)';
