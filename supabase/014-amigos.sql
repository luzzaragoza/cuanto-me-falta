-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 014 · Amigos: agregarse con un código y ver qué puede cursar cada uno    │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Requiere la 012 (usa el mismo alfabeto de códigos). Se puede correr ANTES del
-- deploy: solo agrega tablas y funciones que el código viejo no conoce. Después
-- conviene correr 015-verificar-amigos.sql (termina deshaciendo todo).
--
-- QUÉ ES: cada cuenta tiene un código personal (y un link con ese código). Quien lo
-- recibe manda una SOLICITUD; recién cuando la otra persona la ACEPTA son amigos.
-- La app sigue siendo íntima: no hay buscador, no se encuentra a nadie por el mail,
-- y sin aceptar no se ve nada.
--
-- QUÉ VE UN AMIGO de vos (y vos de él): tu nombre, tu MAIL, tu FOTO de Google, tu
-- carrera y tu lista de materias disponibles. Lo mismo que un grupo, más el mail — el mail solo lo ven
-- los amigos ACEPTADOS (decisión de producto, 3-dic). Quien te manda una solicitud
-- te muestra su nombre y su mail para que sepas quién es: eligió mandarla.
--
-- LA DECISIÓN QUE ORDENA TODO (la misma que la 012): `progreso` NO SE TOCA. Lo que
-- ve un amigo es una FOTO aparte (`amigo_lista`) que sube la app de cada uno, con
-- códigos y nombres de materias. Y el mail no se copia a ninguna tabla: lo lee
-- `mis_amigos()` de `auth.users` en el momento, solo para amigos aceptados. La foto
-- de Google, igual (la que guarda Supabase en `raw_user_meta_data`, solo si es https).

-- ── Tablas ────────────────────────────────────────────────────────────────
-- Lo que tus amigos ven de vos. Una fila por cuenta (no una por amigo, como en los
-- grupos): todos tus amigos ven la misma lista.
create table if not exists public.amigo_lista (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  nombre          text not null check (char_length(btrim(nombre)) between 1 and 40),
  carreras        text not null default '' check (char_length(carreras) <= 200),
  -- [{ "u": "uade", "c": "3.4.071", "n": "Sistemas Operativos" }, …]
  disponibles     jsonb not null default '[]'::jsonb
                    check (jsonb_typeof(disponibles) = 'array'
                           and jsonb_array_length(disponibles) <= 200),
  actualizado_at  timestamptz not null default now()
);

-- Tu código personal. Se puede cambiar (si el link circuló de más): el viejo deja de
-- andar, y los amigos que ya tenés siguen siendo amigos.
create table if not exists public.amigo_codigo (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  codigo     text not null unique check (codigo ~ '^[A-Z2-9]{8}$'),
  creado_at  timestamptz not null default now()
);

-- Una fila por par. `de` mandó la solicitud a `para`. Aceptada = amigos los dos.
create table if not exists public.amistad (
  de           uuid not null references auth.users(id) on delete cascade,
  para         uuid not null references auth.users(id) on delete cascade,
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'aceptada')),
  creada_at    timestamptz not null default now(),
  aceptada_at  timestamptz,
  primary key (de, para),
  check (de <> para)
);
create index if not exists amistad_para_idx on public.amistad (para);

-- ── RLS ───────────────────────────────────────────────────────────────────
-- Nadie lee las tablas de otros directo: lo que se ve de los amigos sale de
-- `mis_amigos()`, que decide qué mostrar según el estado de cada amistad.
alter table public.amigo_lista enable row level security;
alter table public.amigo_codigo enable row level security;
alter table public.amistad enable row level security;

drop policy if exists amigo_lista_propia on public.amigo_lista;
create policy amigo_lista_propia on public.amigo_lista
  for select to authenticated using (user_id = auth.uid());

drop policy if exists amigo_lista_insertar on public.amigo_lista;
create policy amigo_lista_insertar on public.amigo_lista
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists amigo_lista_actualizar on public.amigo_lista;
create policy amigo_lista_actualizar on public.amigo_lista
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists amigo_codigo_propio on public.amigo_codigo;
create policy amigo_codigo_propio on public.amigo_codigo
  for select to authenticated using (user_id = auth.uid());

drop policy if exists amistad_mias on public.amistad;
create policy amistad_mias on public.amistad
  for select to authenticated using (auth.uid() in (de, para));

revoke all on public.amigo_lista, public.amigo_codigo, public.amistad from anon;
revoke insert, update, delete on public.amigo_lista, public.amigo_codigo, public.amistad
  from authenticated;
grant select on public.amigo_lista, public.amigo_codigo, public.amistad to authenticated;
-- tu lista la subís vos (upsert), y solo estas columnas
grant insert (user_id, nombre, carreras, disponibles, actualizado_at),
      update (nombre, carreras, disponibles, actualizado_at)
  on public.amigo_lista to authenticated;

-- ── Código ────────────────────────────────────────────────────────────────
create or replace function public.codigo_nuevo_amigo()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codigo text;
begin
  loop
    select string_agg(substr(v_alfabeto, 1 + floor(random() * 31)::int, 1), '')
      into v_codigo
      from generate_series(1, 8);
    exit when not exists (select 1 from public.amigo_codigo c where c.codigo = v_codigo);
  end loop;
  return v_codigo;
end;
$$;

-- Tu nombre visible: si todavía no tenías lista, se crea vacía con ese nombre (así
-- quien te agregue ve a quién le está mandando la solicitud).
create or replace function public.amigo_nombre(p_nombre text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(btrim(coalesce(p_nombre, ''))) not between 1 and 40 then
    raise exception 'Poné tu nombre (hasta 40 letras).';
  end if;
  insert into public.amigo_lista (user_id, nombre) values (auth.uid(), btrim(p_nombre))
  on conflict (user_id) do update set nombre = excluded.nombre;
end;
$$;

-- Tu código (lo crea la primera vez).
create or replace function public.mi_codigo_amigo(p_mi_nombre text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codigo text;
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta.';
  end if;
  perform public.amigo_nombre(p_mi_nombre);
  select codigo into v_codigo from public.amigo_codigo where user_id = auth.uid();
  if v_codigo is null then
    v_codigo := public.codigo_nuevo_amigo();
    insert into public.amigo_codigo (user_id, codigo) values (auth.uid(), v_codigo);
  end if;
  return v_codigo;
end;
$$;

-- Cambiar el código: el link viejo deja de andar.
create or replace function public.renovar_codigo_amigo()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_codigo text;
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta.';
  end if;
  v_codigo := public.codigo_nuevo_amigo();
  insert into public.amigo_codigo (user_id, codigo) values (auth.uid(), v_codigo)
  on conflict (user_id) do update set codigo = excluded.codigo, creado_at = now();
  return v_codigo;
end;
$$;

-- ── Pedir ─────────────────────────────────────────────────────────────────
-- Devuelve qué pasó: 'enviada', 'aceptada' (la otra ya te había mandado una: se
-- aceptan las dos de una) o 'ya' (ya eran amigos, o ya la habías mandado).
create or replace function public.pedir_amistad(p_codigo text, p_mi_nombre text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_otro uuid;
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta.';
  end if;

  select c.user_id into v_otro from public.amigo_codigo c
   where c.codigo = upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_otro is null then
    raise exception 'No encontré a nadie con ese código. Revisá que esté bien escrito.';
  end if;
  if v_otro = auth.uid() then
    raise exception 'Ese es tu propio código.';
  end if;

  perform public.amigo_nombre(p_mi_nombre);

  if exists (select 1 from public.amistad
              where (de = auth.uid() and para = v_otro)
                 or (de = v_otro and para = auth.uid() and estado = 'aceptada')) then
    return 'ya';
  end if;

  -- la otra ya te la había mandado: con esto se aceptan las dos
  update public.amistad set estado = 'aceptada', aceptada_at = now()
   where de = v_otro and para = auth.uid() and estado = 'pendiente';
  if found then
    return 'aceptada';
  end if;

  if (select count(*) from public.amistad where auth.uid() in (de, para)) >= 200 then
    raise exception 'Llegaste a 200 amigos y solicitudes, que es el máximo.';
  end if;
  if (select count(*) from public.amistad where de = auth.uid() and estado = 'pendiente') >= 30 then
    raise exception 'Tenés 30 solicitudes sin responder. Esperá que te acepten alguna.';
  end if;

  insert into public.amistad (de, para) values (auth.uid(), v_otro);
  return 'enviada';
end;
$$;

-- ── Responder, quitar ─────────────────────────────────────────────────────
create or replace function public.responder_amistad(p_de uuid, p_acepta boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_acepta then
    update public.amistad set estado = 'aceptada', aceptada_at = now()
     where de = p_de and para = auth.uid() and estado = 'pendiente';
  else
    delete from public.amistad
     where de = p_de and para = auth.uid() and estado = 'pendiente';
  end if;
end;
$$;

-- Quita la amistad (o cancela la solicitud que mandaste, o rechaza la que te
-- mandaron): borra la fila del par, en la dirección que sea.
create or replace function public.quitar_amistad(p_otro uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.amistad
   where (de = auth.uid() and para = p_otro) or (de = p_otro and para = auth.uid());
end;
$$;

-- ── Lo que ves ────────────────────────────────────────────────────────────
-- estado: 'amigo'    → nombre, mail, foto, carrera y lista
--         'recibida' → nombre, mail y foto de quien te la mandó (nada de su lista todavía)
--         'enviada'  → solo el nombre (todavía no aceptó: no muestra nada más)
-- (drop: si cambian las columnas que devuelve, `create or replace` no alcanza)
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
  actualizado_at timestamptz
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
         case when m.estado = 'amigo' then l.actualizado_at end
    from mias m
    left join public.amigo_lista l on l.user_id = m.otro
    left join auth.users u on u.id = m.otro
   order by (m.estado = 'recibida') desc, m.desde desc;
$$;

-- Las funciones son para cuentas con sesión; las auxiliares, solo para las otras.
revoke execute on function public.codigo_nuevo_amigo() from public, anon, authenticated;
revoke execute on function public.amigo_nombre(text) from public, anon, authenticated;
revoke execute on function public.mi_codigo_amigo(text) from public, anon;
revoke execute on function public.renovar_codigo_amigo() from public, anon;
revoke execute on function public.pedir_amistad(text, text) from public, anon;
revoke execute on function public.responder_amistad(uuid, boolean) from public, anon;
revoke execute on function public.quitar_amistad(uuid) from public, anon;
revoke execute on function public.mis_amigos() from public, anon;
grant execute on function public.mi_codigo_amigo(text) to authenticated;
grant execute on function public.renovar_codigo_amigo() to authenticated;
grant execute on function public.pedir_amistad(text, text) to authenticated;
grant execute on function public.responder_amistad(uuid, boolean) to authenticated;
grant execute on function public.quitar_amistad(uuid) to authenticated;
grant execute on function public.mis_amigos() to authenticated;

comment on table public.amigo_lista is
  'Lo que tus amigos ven de vos: nombre, carrera y materias disponibles (el mail lo '
  'lee mis_amigos() de auth.users, solo para amigos aceptados). `progreso` no se toca (014).';
