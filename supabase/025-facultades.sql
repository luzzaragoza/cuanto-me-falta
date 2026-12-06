-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 025 · Facultades: cada plan dice a qué facultad de su universidad        │
-- │       pertenece (y el selector de carrera las agrupa por eso)            │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Va ANTES de mergear el código que lee `facultad`.
--
-- Por qué antes: la app vieja pide columnas con nombre (`plan_publicado` y
-- `plan_editable`), así que una columna nueva al final no le cambia nada. El código
-- nuevo, en cambio, pide `facultad`: si sale primero, esa consulta falla, la app se
-- queda con el bundle (bien) pero el panel de administración no carga los planes.
--
-- Es el paso "expandir": `facultad_id` queda NULLABLE, así el alta vieja (que no la
-- manda) sigue andando hasta el deploy. La 026 la vuelve obligatoria DESPUÉS.
--
-- Qué hace:
--   1. Crea `facultad` (universidad 1───N facultad 1───N plan). Leerla es público (el
--      nombre sale en el selector de carrera); escribirla, el admin de esa universidad.
--   2. `plan.facultad_id`, con una FK COMPUESTA (universidad_id, facultad_id): la base
--      misma impide colgar un plan de la facultad de otra universidad.
--   3. Crea las dos de UADE y les asigna los siete planes.
--   4. Suma `facultad` al final de `plan_publicado` y `facultad_id` al final de
--      `plan_editable`. Se lee EN VIVO (como `orden`), no de la foto publicada: es
--      cómo se agrupa el selector, no el contenido del plan, así que cambiarla no
--      pide republicar ni marca el plan con "cambios sin publicar".
-- No toca materias, correlativas, fotos ni ningún dato de estudiantes.

begin;

-- ── 1. La tabla ───────────────────────────────────────────────────────────
create table if not exists public.facultad (
  id              bigint generated always as identity primary key,
  universidad_id  text not null references public.universidad(id) on delete restrict,
  nombre          text not null check (length(trim(nombre)) > 0),
  creado_at       timestamptz not null default now(),
  unique (universidad_id, nombre),
  -- lo que referencia la FK compuesta de `plan`
  unique (universidad_id, id)
);

alter table public.facultad enable row level security;

drop policy if exists facultad_lectura on public.facultad;
create policy facultad_lectura on public.facultad
  for select to anon, authenticated using (true);

-- Insert/update/delete: el admin habilitado en ESA universidad (o el superadmin). Borrar
-- una con planes no se puede igual: la FK es `restrict`.
drop policy if exists facultad_escritura on public.facultad;
create policy facultad_escritura on public.facultad
  for all to authenticated
  using (public.permiso_uni(universidad_id, 'editar'))
  with check (public.permiso_uni(universidad_id, 'editar'));

grant select on public.facultad to anon, authenticated;
grant insert, update, delete on public.facultad to authenticated;

-- ── 2. El plan apunta a una ───────────────────────────────────────────────
alter table public.plan add column if not exists facultad_id bigint;

alter table public.plan drop constraint if exists plan_facultad_fk;
alter table public.plan add constraint plan_facultad_fk
  foreign key (universidad_id, facultad_id)
  references public.facultad (universidad_id, id) on delete restrict;

create index if not exists plan_facultad_idx on public.plan (facultad_id);

-- ── 3. Las de UADE ────────────────────────────────────────────────────────
insert into public.facultad (universidad_id, nombre) values
  ('uade', 'Ingeniería y Ciencias Exactas'),
  ('uade', 'Ciencias Económicas')
  on conflict (universidad_id, nombre) do nothing;

update public.plan p
   set facultad_id = f.id
  from public.facultad f
 where f.universidad_id = 'uade'
   and p.universidad_id = 'uade'
   and p.facultad_id is distinct from f.id
   and (
     (f.nombre = 'Ingeniería y Ciencias Exactas' and p.id in (
        'uade-ing-informatica', 'uade-lic-gestion-ti',
        'uade-tec-desarrollo-software', 'uade-lic-ia-ciencia-datos'))
     or
     (f.nombre = 'Ciencias Económicas' and p.id in (
        'uade-lic-administracion', 'uade-lic-marketing', 'uade-lic-comercio-internacional'))
   );

-- ── 4. Las vistas ─────────────────────────────────────────────────────────
-- `create or replace view` solo deja AGREGAR columnas al final: las de antes quedan
-- iguales en nombre, tipo y orden.
create or replace view public.plan_publicado
with (security_invoker = true) as
select
  v.data->>'id'                  as id,
  v.data->>'universidad'         as universidad,
  v.data->>'codigo'              as codigo,
  (v.data->>'anio')::int         as anio,
  v.data->>'carrera'             as carrera,
  v.version                      as version,
  v.publicado_at                 as actualizado_at,
  p.orden                        as orden,
  coalesce(v.data->'materias',     '[]'::jsonb) as materias,
  coalesce(v.data->'correlativas', '[]'::jsonb) as correlativas,
  coalesce(v.data->'titulos',      '[]'::jsonb) as titulos,
  f.nombre                       as facultad
from public.plan p
join public.plan_version v
  on v.plan_id = p.id and v.version = p.version_publicada
left join public.facultad f
  on f.id = p.facultad_id
where p.estado = 'publicado';

grant select on public.plan_publicado to anon, authenticated;

create or replace view public.plan_editable
with (security_invoker = true) as
select
  p.id,
  p.universidad_id,
  p.codigo,
  p.anio,
  p.carrera,
  p.estado,
  p.version_publicada,
  p.actualizado_at,
  p.publicado_at,
  p.orden,
  case
    when p.version_publicada is null then true
    else public.plan_json(p.id) is distinct from (
      select v.data from public.plan_version v
       where v.plan_id = p.id and v.version = p.version_publicada
    )
  end as tiene_cambios,
  p.facultad_id
from public.plan p;

grant select on public.plan_editable to authenticated;

commit;

-- ── Verificación ──────────────────────────────────────────────────────────
-- Tiene que dar 7 filas: 4 de Ingeniería y 3 de Económicas, ninguna con null. Un plan
-- con facultad null es uno que esta migración no conoce: asignale la suya (desde el
-- editor, cuando salga el código) antes de correr la 026.
select id, facultad from public.plan_publicado order by orden;
