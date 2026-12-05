-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 013 · Verificación de los grupos — los tests de seguridad de la 012      │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor (Role: postgres) → pegar TODO → Run.
-- Requiere la 012. Devuelve UNA TABLA de 18 filas + un TOTAL (mirá la última).
--
-- NO DEJA NADA, igual que la 003: todo pasa dentro de un savepoint que se deshace
-- antes de devolver el resultado. Se puede correr sobre producción.
--
-- Se hace pasar por tres cuentas que YA existen en auth.users:
--   · ana  — está en el grupo de prueba
--   · bea  — también está
--   · caro — no está (hasta que se une con el código, en el chequeo 12)
-- y por `anon`, que es lo que ve alguien sin sesión.

create or replace function public.verificar_grupos()
returns table (n int, chequeo text, esperado text, obtenido text, estado text)
language plpgsql
as $fn$
declare
  v_ana   uuid;
  v_bea   uuid;
  v_caro  uuid;
  v_grupo uuid;
  casos   jsonb;
  caso    jsonb;
  actor   text;
  sent    text;
  filas   bigint;
  obt     text;
  motivo  text;   -- el error de la base, para mostrarlo si no era el esperado
  res     jsonb := '[]'::jsonb;   -- sobrevive al deshacer: no es dato de la base
begin
  select id into v_ana  from auth.users order by created_at, id limit 1;
  select id into v_bea  from auth.users order by created_at, id offset 1 limit 1;
  select id into v_caro from auth.users order by created_at, id offset 2 limit 1;
  if v_caro is null then
    raise exception 'Hacen falta 3 cuentas en auth.users para verificar (hay %)',
      (select count(*) from auth.users);
  end if;

  begin  -- ═══ savepoint: NADA de lo que pasa acá adentro queda ═══
    -- Si alguna de las tres ya usa grupos de verdad, el límite de 10 no puede
    -- cambiar el resultado: se trabaja sobre un grupo propio y conteos filtrados.
    insert into public.grupo (nombre, codigo, creado_por)
    values ('Grupo de prueba 013', 'PRUEBAZZ', v_ana)
    returning id into v_grupo;
    insert into public.grupo_miembro (grupo_id, user_id, nombre, disponibles) values
      (v_grupo, v_ana, 'Ana', '[{"u":"uade","c":"X1","n":"Materia uno"}]'),
      (v_grupo, v_bea, 'Bea', '[{"u":"uade","c":"X1","n":"Materia uno"}]');

    -- tipo 'cuenta' = cuántas filas ve · tipo 'exec' = qué pasa al ejecutar
    -- esperado: CUENTA:n · OK:n (filas afectadas) · ERROR (la base lo rechaza)
    casos := jsonb_build_array(
      -- ═══ LO QUE VE CADA UNA ═══
      jsonb_build_object('n', 1, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'ana ve su grupo',
        'sql', 'select 1 from public.grupo where id = ''{grupo}'''),
      jsonb_build_object('n', 2, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:2',
        'desc', 'ana ve a las 2 integrantes (y sus listas)',
        'sql', 'select 1 from public.grupo_miembro where grupo_id = ''{grupo}'''),
      jsonb_build_object('n', 3, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro, que no está, NO ve el grupo',
        'sql', 'select 1 from public.grupo where id = ''{grupo}'''),
      jsonb_build_object('n', 4, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro NO ve a las integrantes ni sus listas',
        'sql', 'select 1 from public.grupo_miembro where grupo_id = ''{grupo}'''),
      jsonb_build_object('n', 5, 'actor', 'anon', 'tipo', 'cuenta', 'esperado', 'ERROR',
        'desc', 'sin sesión no se lee nada',
        'sql', 'select 1 from public.grupo_miembro'),
      jsonb_build_object('n', 6, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'estar en el mismo grupo NO abre `progreso`: ana no ve el de bea',
        'sql', 'select 1 from public.progreso where user_id = ''{bea}'''),

      -- ═══ LO QUE PUEDE CAMBIAR CADA UNA ═══
      jsonb_build_object('n', 7, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'bea actualiza SU lista de disponibles',
        'sql', $q$update public.grupo_miembro set disponibles = '[]', actualizado_at = now()
                  where grupo_id = '{grupo}' and user_id = '{bea}'$q$),
      jsonb_build_object('n', 8, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'OK:0',
        'desc', 'bea NO puede tocar la lista de ana',
        'sql', $q$update public.grupo_miembro set disponibles = '[]'
                  where grupo_id = '{grupo}' and user_id = '{ana}'$q$),
      jsonb_build_object('n', 9, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'bea NO puede mudar su fila a otro grupo (entrar sin código)',
        'sql', $q$update public.grupo_miembro set grupo_id = gen_random_uuid()
                  where user_id = '{bea}'$q$),
      jsonb_build_object('n', 10, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'caro NO puede meterse con un INSERT directo',
        'sql', $q$insert into public.grupo_miembro (grupo_id, user_id, nombre)
                  values ('{grupo}', '{caro}', 'Caro')$q$),
      jsonb_build_object('n', 11, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'ana NO puede echar a bea',
        'sql', $q$delete from public.grupo_miembro where grupo_id = '{grupo}' and user_id = '{bea}'$q$),

      -- ═══ ENTRAR Y SALIR ═══
      jsonb_build_object('n', 12, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'caro se une con el código, escrito como se lo dictaron',
        'sql', $q$select public.unirse_grupo(' prue-bazz ', 'Caro')$q$),
      jsonb_build_object('n', 13, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:3',
        'desc', 'ahora caro ve a las 3',
        'sql', 'select 1 from public.grupo_miembro where grupo_id = ''{grupo}'''),
      jsonb_build_object('n', 14, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'un código que no existe da error (no un grupo cualquiera)',
        'sql', $q$select public.unirse_grupo('ZZZZZZZZ', 'Caro')$q$),
      jsonb_build_object('n', 15, 'actor', 'anon', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'sin sesión no se puede unir',
        'sql', $q$select public.unirse_grupo('PRUEBAZZ', 'Nadie')$q$),
      jsonb_build_object('n', 16, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'caro sale del grupo',
        'sql', $q$select public.salir_grupo('{grupo}')$q$),
      jsonb_build_object('n', 17, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'y al salir deja de ver el grupo',
        'sql', 'select 1 from public.grupo_miembro where grupo_id = ''{grupo}'''),
      jsonb_build_object('n', 18, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'caro crea un grupo y queda adentro, con un código de 8',
        'sql', $q$select 1 from public.crear_grupo('Otro de prueba 013', 'Caro') c
                  where c.codigo ~ '^[A-Z2-9]{8}$'$q$)
    );

    for caso in select * from jsonb_array_elements(casos) loop
      actor := caso->>'actor';
      sent := replace(replace(replace(replace(caso->>'sql',
                '{grupo}', v_grupo::text),
                '{ana}',   v_ana::text),
                '{bea}',   v_bea::text),
                '{caro}',  v_caro::text);

      -- hacerse pasar por la usuaria: el claim `sub` es lo que lee auth.uid()
      if actor = 'anon' then
        perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
        execute 'set local role anon';
      else
        perform set_config('request.jwt.claims',
          json_build_object('sub', case actor when 'ana' then v_ana
                                              when 'bea' then v_bea
                                              else v_caro end,
                            'role', 'authenticated')::text, true);
        execute 'set local role authenticated';
      end if;
      motivo := null;
      begin
        if caso->>'tipo' = 'cuenta' then
          execute 'select count(*) from (' || sent || ') q' into filas;
          obt := 'CUENTA:' || filas;
        else
          execute sent;
          get diagnostics filas = row_count;
          obt := 'OK:' || filas;
        end if;
      exception when others then
        obt := 'ERROR';
        motivo := sqlerrm;
      end;
      execute 'set local role postgres';

      res := res || jsonb_build_object(
        'n', (caso->>'n')::int,
        'chequeo', caso->>'desc',
        'esperado', caso->>'esperado',
        'obtenido', case when obt <> caso->>'esperado' and motivo is not null
                         then obt || ' — ' || motivo else obt end,
        'estado', case when obt = caso->>'esperado' then '✓' else '✗  REVISAR' end);
    end loop;

    raise exception 'deshacer-verificacion';   -- ← fuerza el rollback del savepoint
  exception when others then
    execute 'set local role postgres';
    if sqlerrm <> 'deshacer-verificacion' then
      res := res || jsonb_build_object('n', 0, 'chequeo', 'ERROR INESPERADO en el armado',
                                       'esperado', '—', 'obtenido', sqlerrm, 'estado', '✗  REVISAR');
    end if;
  end;

  return query
    select (x->>'n')::int, x->>'chequeo', x->>'esperado', x->>'obtenido', x->>'estado'
      from jsonb_array_elements(res) x
    union all
    select 99,
           'TOTAL',
           '18 ✓',
           (count(*) filter (where x->>'estado' = '✓'))::text || ' de ' || count(*)::text,
           case when count(*) filter (where x->>'estado' <> '✓') = 0
                then '✓✓✓  TODO BIEN'
                else '✗✗✗  HAY FALLAS' end
      from jsonb_array_elements(res) x
    order by 1;
end;
$fn$;

-- Que NO quede como un endpoint público (ver la 003).
revoke all on function public.verificar_grupos() from public;
revoke all on function public.verificar_grupos() from anon, authenticated;

-- ↓↓↓ EL RESULTADO ↓↓↓  (mirá la última fila: TOTAL)
select * from public.verificar_grupos();
