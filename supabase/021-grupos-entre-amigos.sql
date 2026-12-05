-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 021 · Grupos entre amigos: a un grupo se entra invitado por un amigo     │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Requiere la 012 y la 014. Se puede correr ANTES del deploy: solo agrega una tabla y
-- funciones que el código viejo no conoce. Después conviene correr
-- 022-verificar-grupos-entre-amigos.sql (no deja nada). La 023 cierra la puerta vieja
-- (unirse con el código del grupo) y va DESPUÉS del deploy.
--
-- QUÉ CAMBIA (5-dic: "a los grupos deberías poder agregar a tus amigos; dejá solo el
-- código para agregar amistades y que los grupos se armen a partir de eso"):
-- el único código que circula es el de AMIGO. Un grupo ya no tiene link: quien está
-- adentro invita a sus amigos, y cada invitado ACEPTA (o no) desde su pestaña Grupos.
--
-- POR QUÉ SE ACEPTA y no se suma directo: en un grupo tu lista de disponibles la ven
-- TODOS los del grupo, no solo el amigo que te invitó, y puede haber gente que no es
-- tu amiga. Que alguien te meta sin preguntarte sería compartir tu lista sin que lo
-- decidas, y la Privacidad dice que lo aceptás de manera explícita. Es el mismo
-- trato que una solicitud de amistad.
--
-- QUÉ VE CADA UNO de una invitación pendiente:
--   · el invitado: el nombre del grupo, el nombre que usa en el grupo quien lo invitó
--     y cuántas personas hay (lo justo para decidir) — `mis_invitaciones_grupo()`;
--   · quien invitó: a quién invitó (es su amigo) — la fila, por RLS;
--   · el resto del grupo: nada. El invitado todavía no aceptó compartir nada con ellos.
--
-- `progreso` NO SE TOCA (la misma decisión que la 012 y la 014).

-- ── Tabla ─────────────────────────────────────────────────────────────────
create table if not exists public.grupo_invitacion (
  grupo_id   uuid not null references public.grupo(id) on delete cascade,
  para       uuid not null references auth.users(id) on delete cascade,
  de         uuid not null references auth.users(id) on delete cascade,
  creada_at  timestamptz not null default now(),
  -- una invitación por persona y grupo, la mande quien la mande
  primary key (grupo_id, para),
  check (de <> para)
);
create index if not exists grupo_invitacion_para_idx on public.grupo_invitacion (para);

alter table public.grupo_invitacion enable row level security;

drop policy if exists grupo_invitacion_mias on public.grupo_invitacion;
create policy grupo_invitacion_mias on public.grupo_invitacion
  for select to authenticated using (auth.uid() in (de, para));

-- Nada se escribe directo: invitar, responder y cancelar son funciones.
revoke all on public.grupo_invitacion from anon;
revoke insert, update, delete on public.grupo_invitacion from authenticated;
grant select on public.grupo_invitacion to authenticated;

-- ── ¿Son amigos? ──────────────────────────────────────────────────────────
-- Amistad ACEPTADA, en la dirección que sea. Una solicitud pendiente no alcanza.
create or replace function public.son_amigos(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.amistad
     where estado = 'aceptada'
       and ((de = a and para = b) or (de = b and para = a))
  );
$$;

-- ── Invitar ───────────────────────────────────────────────────────────────
-- Devuelve 'invitada', 'ya_invitada' (alguien del grupo ya la invitó) o 'miembro'
-- (ya estaba adentro). Solo invita quien está en el grupo, y solo a un amigo suyo.
create or replace function public.invitar_a_grupo(p_grupo uuid, p_amigo uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta para invitar a un grupo';
  end if;
  if not public.es_miembro(p_grupo) then
    raise exception 'No estás en ese grupo.';
  end if;
  if not public.son_amigos(auth.uid(), p_amigo) then
    raise exception 'Solo podés invitar a tus amigos.';
  end if;
  if exists (select 1 from public.grupo_miembro where grupo_id = p_grupo and user_id = p_amigo) then
    return 'miembro';
  end if;
  if exists (select 1 from public.grupo_invitacion where grupo_id = p_grupo and para = p_amigo) then
    return 'ya_invitada';
  end if;
  -- el cupo cuenta a los de adentro y a los invitados: si no, se invita de más y
  -- después nadie puede aceptar
  if (select count(*) from public.grupo_miembro where grupo_id = p_grupo)
     + (select count(*) from public.grupo_invitacion where grupo_id = p_grupo) >= 15 then
    raise exception 'Ese grupo ya tiene 15 personas (contando las invitadas), que es el máximo.';
  end if;

  insert into public.grupo_invitacion (grupo_id, para, de)
  values (p_grupo, p_amigo, auth.uid());
  return 'invitada';
end;
$$;

-- ── Responder ─────────────────────────────────────────────────────────────
-- Aceptar te suma con el nombre que elijas (como al crear); rechazar borra la
-- invitación y nadie se entera de nada más.
create or replace function public.responder_invitacion_grupo(
  p_grupo uuid, p_acepta boolean, p_mi_nombre text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Tenés que entrar con tu cuenta';
  end if;
  if not exists (select 1 from public.grupo_invitacion where grupo_id = p_grupo and para = auth.uid()) then
    raise exception 'Esa invitación ya no está.';
  end if;

  if p_acepta and not public.es_miembro(p_grupo) then
    perform public.grupo_limites(p_grupo);
    insert into public.grupo_miembro (grupo_id, user_id, nombre)
    values (p_grupo, auth.uid(), btrim(p_mi_nombre));
  end if;
  delete from public.grupo_invitacion where grupo_id = p_grupo and para = auth.uid();
end;
$$;

-- ── Cancelar ──────────────────────────────────────────────────────────────
-- Quien invitó puede arrepentirse mientras el otro no respondió.
create or replace function public.cancelar_invitacion_grupo(p_grupo uuid, p_amigo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.grupo_invitacion
   where grupo_id = p_grupo and para = p_amigo and de = auth.uid();
end;
$$;

-- ── Lo que ve el invitado ─────────────────────────────────────────────────
-- (drop: si cambian las columnas que devuelve, `create or replace` no alcanza)
drop function if exists public.mis_invitaciones_grupo();
create function public.mis_invitaciones_grupo()
returns table (grupo_id uuid, nombre text, de_nombre text, personas int, creada_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.grupo_id,
         g.nombre,
         coalesce(m.nombre, ''),
         (select count(*)::int from public.grupo_miembro x where x.grupo_id = i.grupo_id),
         i.creada_at
    from public.grupo_invitacion i
    join public.grupo g on g.id = i.grupo_id
    left join public.grupo_miembro m on m.grupo_id = i.grupo_id and m.user_id = i.de
   where i.para = auth.uid()
   order by i.creada_at desc;
$$;

-- ── Limpieza ──────────────────────────────────────────────────────────────
-- Si dejan de ser amigos, la invitación entre ellos se cae. Y si quien invitó sale
-- del grupo, las que mandó también: nadie queda invitado "de parte de" alguien que
-- ya no está.
create or replace function public.grupo_invitacion_limpiar_amistad()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.grupo_invitacion
   where (de = old.de and para = old.para) or (de = old.para and para = old.de);
  return old;
end;
$$;
drop trigger if exists grupo_invitacion_amistad on public.amistad;
create trigger grupo_invitacion_amistad
  after delete on public.amistad
  for each row execute function public.grupo_invitacion_limpiar_amistad();

create or replace function public.grupo_invitacion_limpiar_salida()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.grupo_invitacion where grupo_id = old.grupo_id and de = old.user_id;
  return old;
end;
$$;
drop trigger if exists grupo_invitacion_salida on public.grupo_miembro;
create trigger grupo_invitacion_salida
  after delete on public.grupo_miembro
  for each row execute function public.grupo_invitacion_limpiar_salida();

-- ── Permisos ──────────────────────────────────────────────────────────────
revoke execute on function public.son_amigos(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.grupo_invitacion_limpiar_amistad() from public, anon, authenticated;
revoke execute on function public.grupo_invitacion_limpiar_salida() from public, anon, authenticated;
revoke execute on function public.invitar_a_grupo(uuid, uuid) from public, anon;
revoke execute on function public.responder_invitacion_grupo(uuid, boolean, text) from public, anon;
revoke execute on function public.cancelar_invitacion_grupo(uuid, uuid) from public, anon;
revoke execute on function public.mis_invitaciones_grupo() from public, anon;
grant execute on function public.invitar_a_grupo(uuid, uuid) to authenticated;
grant execute on function public.responder_invitacion_grupo(uuid, boolean, text) to authenticated;
grant execute on function public.cancelar_invitacion_grupo(uuid, uuid) to authenticated;
grant execute on function public.mis_invitaciones_grupo() to authenticated;

comment on table public.grupo_invitacion is
  'Invitación pendiente a un grupo: un integrante invita a un amigo suyo y el amigo '
  'acepta o no. Mientras tanto el resto del grupo no ve nada (021).';
