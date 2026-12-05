-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 018 · Lo que ya estaba en producción y faltaba en el repo                │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor (Role: postgres) → pegar TODO → Run. Idempotente.
--
-- EN PRODUCCIÓN NO CAMBIA NADA: todo esto ya está ahí. Se encontró el 4-dic comparando la
-- base contra las migraciones (columnas, restricciones, índices, políticas, vistas,
-- permisos, triggers y el código de cada función): coincidía todo menos esto, que se
-- creó directo en el editor y nunca llegó a un archivo. Está copiado TAL CUAL de
-- producción. Sirve para que una base armada desde cero con 001…018 quede igual a la de
-- verdad, y para que la 003 lo pueda probar.
--
-- Son dos reglas:
--
--   1) EL CUPO NO BAJA DE LO CARGADO. Si UADE tiene 4 planes, nadie —ni el superadmin—
--      le puede poner un cupo de 3: quedaría una universidad pasada de su propio límite.
--      Subirlo siempre se puede.
--
--   2) LAS MATERIAS ANUALES (cuatri = 0), y publicar pide que cada correlativa TERMINE
--      ANTES de que empiece la materia que la pide. La 004 comparaba cuatrimestres y no
--      conocía las anuales, que ocupan los dos cuatrimestres del año: una anual de 2° año
--      no puede ser correlativa de una materia del 2° cuatrimestre de 2° año. Igual que
--      antes, si toda previa termina antes, no puede haber ciclos.
--
--      OJO: la base acepta anuales, pero la app TODAVÍA NO (`validarPlan.ts` pide
--      cuatrimestre 1 o 2 y descarta el plan). Hoy no hay ninguna cargada (verificado el
--      4-dic), así que no rompe nada; cargar una anual pide primero enseñársela a la app.

-- ── 1. El cupo no baja de lo cargado ──────────────────────────────────────
create or replace function public.cupo_no_baja_de_lo_cargado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_planes int;
begin
  -- solo cuando BAJA: subir el cupo nunca deja a nadie en un estado imposible
  if new.limite_planes >= old.limite_planes then
    return new;
  end if;

  if new.limite_planes < 1 then
    raise exception 'El cupo de % no puede ser menor que 1.', old.nombre
      using errcode = 'check_violation';
  end if;

  select count(*) into v_planes from public.plan p where p.universidad_id = new.id;
  if new.limite_planes < v_planes then
    raise exception '% ya tiene % planes cargados: el cupo no puede bajar de ahí.',
      old.nombre, v_planes
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists universidad_cupo_minimo on public.universidad;
create trigger universidad_cupo_minimo
  before update of limite_planes on public.universidad
  for each row execute function public.cupo_no_baja_de_lo_cargado();

-- ── 2. Anuales, y publicar: cada previa termina antes de que empiece la materia ──
-- (solo si todavía no las acepta: en producción no se toca)
do $$
begin
  if pg_get_constraintdef((select oid from pg_constraint
                            where conrelid = 'public.materia'::regclass
                              and conname = 'materia_cuatri_check')) !~ '\m0\M' then
    alter table public.materia drop constraint materia_cuatri_check;
    alter table public.materia add constraint materia_cuatri_check check (cuatri in (0, 1, 2));
  end if;
end $$;

-- Cada cuatrimestre de la carrera es un número: 1° año 1° cuatri = 0, 1° año 2° = 1,
-- 2° año 1° = 2… Una anual (cuatri = 0) empieza en el 1° y termina en el 2° de su año.
create or replace function public.cuatri_inicio(anio integer, cuatri integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (anio - 1) * 2 + case when cuatri = 0 then 0 else cuatri - 1 end
$$;

create or replace function public.cuatri_fin(anio integer, cuatri integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (anio - 1) * 2 + case when cuatri = 0 then 1 else cuatri - 1 end
$$;

-- Las correlativas de un plan cuya previa NO termina antes de que empiece la materia,
-- como texto para el mensaje de error ("3.4.071 ← 3.4.069, …"). `null` = ninguna.
create or replace function public.correlativas_fuera_de_orden(p text)
returns text
language sql
stable
set search_path = ''
as $$
  select string_agg(c.cod || ' ← ' || c.requiere, ', ' order by c.cod, c.requiere)
    from public.correlativa c
    join public.materia m on m.plan_id = c.plan_id and m.cod = c.cod
    join public.materia r on r.plan_id = c.plan_id and r.cod = c.requiere
   where c.plan_id = p
     and public.cuatri_fin(r.anio, r.cuatri) >= public.cuatri_inicio(m.anio, m.cuatri)
$$;

-- En producción, esta no la puede llamar nadie desde la API: solo `publicar_plan`.
revoke execute on function public.correlativas_fuera_de_orden(text) from public, anon, authenticated;

create or replace function public.publicar_plan(p text, nota text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uni  text;
  v_next int;
  v_n    int;
  v_mal  text;
begin
  select universidad_id into v_uni from public.plan where id = p;
  if v_uni is null then
    raise exception 'No existe el plan %', p;
  end if;
  if not public.permiso_uni(v_uni, 'editar') then
    raise exception 'No tenés permiso para publicar planes de %', v_uni;
  end if;

  -- 1) tiene materias
  select count(*) into v_n from public.materia where plan_id = p;
  if v_n = 0 then
    raise exception 'El plan no tiene ninguna materia: no se puede publicar';
  end if;

  -- 2) ninguna materia sin nombre
  if exists (select 1 from public.materia where plan_id = p and btrim(nom) = '') then
    raise exception 'Hay materias sin nombre: no se puede publicar';
  end if;

  -- 3) toda previa termina antes de que empiece la materia que la pide (⇒ sin ciclos)
  v_mal := public.correlativas_fuera_de_orden(p);
  if v_mal is not null then
    raise exception 'Estas correlativas piden una materia que no terminó antes: %', v_mal;
  end if;

  -- 4) ninguna optativa participa de las correlativas (RN-05)
  select string_agg(c.cod || ' ← ' || c.requiere, ', ') into v_mal
    from public.correlativa c
   where c.plan_id = p
     and exists (select 1 from public.materia m
                  where m.plan_id = p and m.opt and m.cod in (c.cod, c.requiere));
  if v_mal is not null then
    raise exception 'Estas correlativas involucran una optativa: %', v_mal;
  end if;

  -- 5) los títulos apuntan a años (y cuatrimestres) que existen
  select string_agg(t.nombre, ', ') into v_mal
    from public.titulo t
   where t.plan_id = p
     and not exists (
       select 1 from public.materia m
        where m.plan_id = p and m.anio = t.hasta_anio
          and (t.hasta_cuatri is null or m.cuatri = t.hasta_cuatri));
  if v_mal is not null then
    raise exception 'Estos títulos apuntan a un año o cuatrimestre que el plan no tiene: %', v_mal;
  end if;

  -- La foto
  select coalesce(max(version), 0) + 1 into v_next
    from public.plan_version where plan_id = p;

  insert into public.plan_version (plan_id, version, data, nota, publicado_por)
  values (p, v_next, public.plan_json(p), nota, auth.uid());

  update public.plan
     set version_publicada = v_next,
         estado = 'publicado',
         publicado_at = now(),
         actualizado_por = auth.uid()
   where id = p;

  return v_next;
end;
$$;
