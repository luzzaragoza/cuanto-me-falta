-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 012 · Grupos: "¿qué podemos cursar juntas?"  (dic 2026)                  │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Se puede correr ANTES del deploy: solo agrega tablas y funciones que el código
-- viejo no conoce. Después conviene correr 013-verificar-grupos.sql (termina en
-- ROLLBACK, no deja nada).
--
-- QUÉ ES: un grupo de amigas con un código de invitación. Cada integrante comparte
-- con el grupo su nombre, su carrera y la LISTA de materias que tiene disponibles
-- para cursar. Con eso la app cruza las listas y muestra cuáles tienen en común.
--
-- LA DECISIÓN QUE ORDENA TODO: `progreso` NO SE TOCA. Sigue con RLS
-- `user_id = auth.uid()` y nadie más la lee, ni siquiera alguien de tu grupo.
-- Lo que ve el grupo es una FOTO aparte (`grupo_miembro.disponibles`) que arma y
-- sube la app de cada una, y que lleva solo lo necesario: códigos y nombres de
-- materias. Ni notas, ni estados, ni el resto del avance. Salir del grupo borra la
-- foto. Abrir `progreso` a "los de mi grupo" habría sido más corto, y habría
-- mandado las notas de todas a todas.
--
-- Cómo se entra: con el código (8 caracteres, sin 0/O ni 1/I/L para que se pueda
-- dictar). No hay política de INSERT: crear, unirse y salir son funciones
-- `security definer`, porque para unirte tenés que encontrar un grupo que todavía
-- no podés leer.

-- ── Tablas ────────────────────────────────────────────────────────────────
create table if not exists public.grupo (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(btrim(nombre)) between 1 and 40),
  codigo      text not null unique check (codigo ~ '^[A-Z2-9]{8}$'),
  creado_por  uuid references auth.users(id) on delete set null,
  creado_at   timestamptz not null default now()
);

create table if not exists public.grupo_miembro (
  grupo_id        uuid not null references public.grupo(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  -- lo que ven las demás: nombre de perfil, carrera(s) y la lista de disponibles
  nombre          text not null check (char_length(btrim(nombre)) between 1 and 40),
  carreras        text not null default '' check (char_length(carreras) <= 200),
  -- [{ "u": "uade", "c": "3.4.071", "n": "Sistemas Operativos" }, …]
  disponibles     jsonb not null default '[]'::jsonb
                    check (jsonb_typeof(disponibles) = 'array'
                           and jsonb_array_length(disponibles) <= 200),
  actualizado_at  timestamptz not null default now(),
  unido_at        timestamptz not null default now(),
  primary key (grupo_id, user_id)
);

-- "mis grupos" se pregunta por user_id; la PK ya cubre "los de este grupo"
create index if not exists grupo_miembro_user_idx on public.grupo_miembro (user_id);

-- ── Quién es de qué grupo ─────────────────────────────────────────────────
-- `security definer` por lo mismo que `mi_rol()` en la 002: la política de
-- grupo_miembro pregunta por grupo_miembro, y sin esto se llamaría a sí misma.
create or replace function public.es_miembro(g uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.grupo_miembro
     where grupo_id = g and user_id = auth.uid()
  );
$$;

-- ── RLS ───────────────────────────────────────────────────────────────────
alter table public.grupo enable row level security;
alter table public.grupo_miembro enable row level security;

drop policy if exists grupo_leer on public.grupo;
create policy grupo_leer on public.grupo
  for select to authenticated using (public.es_miembro(id));

drop policy if exists grupo_miembro_leer on public.grupo_miembro;
create policy grupo_miembro_leer on public.grupo_miembro
  for select to authenticated using (public.es_miembro(grupo_id));

-- Cada una actualiza SOLO su propia fila…
drop policy if exists grupo_miembro_actualizar on public.grupo_miembro;
create policy grupo_miembro_actualizar on public.grupo_miembro
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- …y SOLO estas columnas. Sin esto, un UPDATE de `grupo_id` a otro grupo pasaba
-- el `with check` (la fila sigue siendo tuya) y era una forma de entrar a un grupo
-- sin el código.
-- (Supabase le da TODO a `anon` y `authenticated` por defecto; las políticas de
-- arriba ya filtran, pero sin sesión no hay nada que leer acá ni en sombra.)
revoke all on public.grupo, public.grupo_miembro from anon;
revoke insert, update, delete on public.grupo, public.grupo_miembro from authenticated;
grant select on public.grupo, public.grupo_miembro to authenticated;
grant update (nombre, carreras, disponibles, actualizado_at)
  on public.grupo_miembro to authenticated;

-- ── Límites ───────────────────────────────────────────────────────────────
-- Un grupo es de amigas, no un curso entero: 15 personas. Y nadie necesita estar
-- en más de 10 grupos (además frena que alguien junte listas de otros a lo loco).
create or replace function public.grupo_limites(g uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.grupo_miembro where user_id = auth.uid()) >= 10 then
    raise exception 'Ya estás en 10 grupos, que es el máximo. Salí de alguno para sumarte a otro.';
  end if;
  if g is not null and (select count(*) from public.grupo_miembro where grupo_id = g) >= 15 then
    raise exception 'Ese grupo ya tiene 15 personas, que es el máximo.';
  end if;
end;
$$;

-- ── Crear ─────────────────────────────────────────────────────────────────
create or replace function public.crear_grupo(p_nombre text, p_mi_nombre text)
returns table (id uuid, codigo text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codigo text;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta para crear un grupo';
  end if;
  perform public.grupo_limites(null);

  -- 31^8 ≈ 850 mil millones de códigos: el loop casi nunca da una segunda vuelta
  loop
    select string_agg(substr(v_alfabeto, 1 + floor(random() * 31)::int, 1), '')
      into v_codigo
      from generate_series(1, 8);
    exit when not exists (select 1 from public.grupo g where g.codigo = v_codigo);
  end loop;

  insert into public.grupo (nombre, codigo, creado_por)
  values (btrim(p_nombre), v_codigo, auth.uid())
  returning grupo.id into v_id;

  insert into public.grupo_miembro (grupo_id, user_id, nombre)
  values (v_id, auth.uid(), btrim(p_mi_nombre));

  return query select v_id, v_codigo;
end;
$$;

-- ── Unirse ────────────────────────────────────────────────────────────────
-- Acepta el código como lo dicten: minúsculas, con guión o espacios.
create or replace function public.unirse_grupo(p_codigo text, p_mi_nombre text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta para sumarte a un grupo';
  end if;

  select g.id into v_id from public.grupo g
   where g.codigo = upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_id is null then
    raise exception 'No encontré ningún grupo con ese código. Revisá que esté bien escrito.';
  end if;

  -- ya estaba: no es un error, es tocar dos veces el mismo link
  if exists (select 1 from public.grupo_miembro m where m.grupo_id = v_id and m.user_id = auth.uid()) then
    return v_id;
  end if;

  perform public.grupo_limites(v_id);

  insert into public.grupo_miembro (grupo_id, user_id, nombre)
  values (v_id, auth.uid(), btrim(p_mi_nombre));
  return v_id;
end;
$$;

-- ── Salir ─────────────────────────────────────────────────────────────────
-- Borra TU fila (y con ella tu lista). Si eras la última, el grupo se borra entero:
-- un grupo vacío con un código vivo es una puerta abierta sin nadie adentro.
create or replace function public.salir_grupo(p_grupo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.grupo_miembro where grupo_id = p_grupo and user_id = auth.uid();
  if not exists (select 1 from public.grupo_miembro where grupo_id = p_grupo) then
    delete from public.grupo where id = p_grupo;
  end if;
end;
$$;

-- Las funciones son para cuentas con sesión. `es_miembro` y `grupo_limites` las usan
-- las políticas y las otras funciones; nadie las tiene que llamar por API.
revoke execute on function public.crear_grupo(text, text) from public, anon;
revoke execute on function public.unirse_grupo(text, text) from public, anon;
revoke execute on function public.salir_grupo(uuid) from public, anon;
revoke execute on function public.grupo_limites(uuid) from public, anon, authenticated;
grant execute on function public.crear_grupo(text, text) to authenticated;
grant execute on function public.unirse_grupo(text, text) to authenticated;
grant execute on function public.salir_grupo(uuid) to authenticated;

comment on table public.grupo_miembro is
  'Lo que una integrante comparte con su grupo: nombre, carrera y materias disponibles. '
  'Es una foto que sube la app; `progreso` sigue siendo solo de cada una (012).';
