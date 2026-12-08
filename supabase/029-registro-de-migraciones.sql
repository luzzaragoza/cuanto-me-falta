-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 029 · Registro de migraciones aplicadas                                  │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor (Role: postgres) → pegar TODO → Run.
-- Idempotente. No toca datos de nadie.
--
-- EL PROBLEMA: las migraciones se corren a mano y la base no guardaba cuáles. Para saber
-- si la 027 ya estaba en producción había que ir a buscar la columna que crea. El 7-dic
-- se comparó objeto por objeto: estaban todas, pero la comparación llevó una tarde.
--
-- LA FORMA: una tabla `interno.migracion`, una fila por migración. Desde la 030, cada
-- archivo termina (antes del `commit`) con un `insert` que lo anota. Si el archivo falla,
-- la transacción se deshace y no queda anotado: una fila quiere decir que corrió entero.
-- Un test (`src/data/migraciones.test.ts`) frena el CI si una migración nueva se olvida
-- de esa línea.
--
-- Por qué en un schema `interno` y no en `public`: PostgREST solo expone los schemas que
-- figuran en la configuración de la API (acá, `public`). Así la tabla no es un endpoint,
-- ni siquiera de solo lectura. Igual le sacamos los permisos y le prendemos RLS sin
-- políticas, por si algún día alguien expone el schema.
--
-- Los scripts `verificar-*` (003, 013, 015, 017, 020, 022) NO se anotan: no cambian el
-- esquema, son pruebas. Tampoco `seed-planes.sql`, que no tiene número.
--
-- Las 001–028 se cargan con `aplicada_at` vacía: sabemos que están (se comprobó el 7-dic
-- contra el catálogo de Postgres), pero no cuándo se corrieron.

begin;

create schema if not exists interno;
revoke all on schema interno from public, anon, authenticated;

create table if not exists interno.migracion (
  numero       text primary key check (numero ~ '^[0-9]{3}$'),
  nombre       text not null,
  aplicada_at  timestamptz default now(),
  aplicada_por text not null default current_user
);

comment on table interno.migracion is
  'Qué archivos de supabase/NNN-*.sql corrieron en esta base. aplicada_at vacía = ya estaba antes de la 029 (fecha desconocida).';

alter table interno.migracion enable row level security;
revoke all on interno.migracion from public, anon, authenticated;

-- Las que ya estaban (comprobado el 7-dic-2026). Sin las verificar-*.
insert into interno.migracion (numero, nombre, aplicada_at) values
  ('001', 'datos-academicos',              null),
  ('002', 'perfiles-y-permisos',           null),
  ('004', 'versiones-de-plan',             null),
  ('005', 'renombrar-codigos',             null),
  ('006', 'correcciones-de-esquema',       null),
  ('007', 'sacar-limite-de-admin-uni',     null),
  ('008', 'habilitar-admins',              null),
  ('009', 'cambios-sin-publicar-de-verdad', null),
  ('010', 'tres-roles-sin-intermedios',    null),
  ('011', 'borrar-permisos-por-accion',    null),
  ('012', 'grupos',                        null),
  ('014', 'amigos',                        null),
  ('016', 'packs-y-fotos',                 null),
  ('018', 'lo-que-ya-estaba-en-produccion', null),
  ('019', 'pack-anual-y-materias',         null),
  ('021', 'grupos-entre-amigos',           null),
  ('023', 'cerrar-codigo-de-grupo',        null),
  ('024', 'carreras-de-economicas',        null),
  ('025', 'facultades',                    null),
  ('026', 'facultad-obligatoria',          null),
  ('027', 'clase-por-materia',             null),
  ('028', 'amigos-cursando',               null)
on conflict (numero) do nothing;

-- La línea que, desde acá, cierra cada migración.
insert into interno.migracion (numero, nombre) values ('029', 'registro-de-migraciones')
on conflict (numero) do update set aplicada_at = now(), aplicada_por = current_user;

commit;

-- ── Verificación ──────────────────────────────────────────────────────────
-- Tiene que devolver 23 filas: de la 001 a la 029, sin las verificar-*.
select numero, nombre, aplicada_at from interno.migracion order by numero;
