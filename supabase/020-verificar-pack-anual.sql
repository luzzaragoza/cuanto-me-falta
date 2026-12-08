-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 020 · Verificación de packs, clases, fotos y cursando (016-028)         │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor (Role: postgres) → pegar TODO → Run.
-- Requiere la 012, la 014, la 016, la 019, la 027 y la 028. Devuelve UNA TABLA de 43
-- filas + un TOTAL (mirá la última). Reemplaza a la 017, que pedía la columna `periodo` que la
-- 019 sacó: son sus mismos chequeos, sin cuatrimestre, más los de las materias y (desde
-- la 027) los del número de clase de cada materia y (desde la 028) los de las materias
-- que cada uno está cursando.
--
-- NO DEJA NADA, igual que la 003: todo pasa dentro de un savepoint que se deshace
-- antes de devolver el resultado (también las fotos de prueba). Se puede correr
-- sobre producción.
--
-- Se hace pasar por tres cuentas que YA existen en auth.users:
--   · ana  — amiga de bea, y en un grupo con ella
--   · bea  — amiga de ana
--   · caro — de la misma carrera, pero ni amiga ni del grupo
-- y por `anon`, que es lo que ve alguien sin sesión.

create or replace function public.verificar_pack_anual()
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
    -- Un plan y un ciclo que no usa nadie: si las tres ya cargaron packs de verdad,
    -- no cambian el resultado.
    delete from public.amistad
     where (de, para) in ((v_ana, v_bea), (v_bea, v_ana), (v_ana, v_caro), (v_caro, v_ana),
                          (v_bea, v_caro), (v_caro, v_bea));
    insert into public.amistad (de, para, estado, aceptada_at)
    values (v_ana, v_bea, 'aceptada', now());
    -- caro tiene que arrancar sin grupos: si de verdad comparte uno con ana o bea, el
    -- chequeo 20 vería la foto de prueba de ana por ese grupo (pasó el 8-dic en prod).
    delete from public.grupo_miembro where user_id = v_caro;
    insert into public.grupo (nombre, codigo, creado_por)
    values ('Grupo de prueba 020', 'PRUEBAPK', v_ana)
    returning id into v_grupo;
    insert into public.grupo_miembro (grupo_id, user_id, nombre) values
      (v_grupo, v_ana, 'Ana'),
      (v_grupo, v_bea, 'Bea');
    insert into public.pack_eleccion (user_id, plan_id, ciclo, anio, pack, materias) values
      (v_bea, 'prueba-020', 2099, 3, '1477', '{3.4.071,3.1.051}');
    insert into public.amigo_lista (user_id, nombre) values (v_ana, 'Ana'), (v_caro, 'Caro')
      on conflict (user_id) do nothing;
    delete from public.amigo_codigo where user_id = v_ana or codigo = 'PRUEBAZK';
    insert into public.amigo_codigo (user_id, codigo) values (v_ana, 'PRUEBAZK');
    update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
           || jsonb_build_object('avatar_url', 'https://lh3.googleusercontent.com/a/prueba-020')
     where id in (v_ana, v_caro);
    update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
           || jsonb_build_object('avatar_url', 'javascript:alert(1)')
     where id = v_bea;
    -- ana y bea aceptaron la Privacidad 2026-12-03 (la de las fotos); caro, una anterior
    delete from public.progreso where user_id in (v_ana, v_bea, v_caro);
    insert into public.progreso (user_id, data) values
      (v_ana,  '{"consentimiento": {"version": "2026-12-03"}}'),
      (v_bea,  '{"consentimiento": {"version": "2026-12-03"}}'),
      (v_caro, '{"consentimiento": {"version": "2026-07-01"}}');

    -- tipo 'cuenta' = cuántas filas ve · tipo 'exec' = qué pasa al ejecutar
    -- esperado: CUENTA:n · OK:n (filas afectadas) · ERROR (la base lo rechaza)
    casos := jsonb_build_array(
      -- ═══ TU PACK ═══
      jsonb_build_object('n', 1, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana carga su pack',
        'sql', $q$insert into public.pack_eleccion (user_id, plan_id, ciclo, anio, pack)
                  values ('{ana}', 'prueba-020', 2099, 3, '1478')$q$),
      jsonb_build_object('n', 2, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana lo cambia como lo hace la app (upsert)',
        'sql', $q$insert into public.pack_eleccion (user_id, plan_id, ciclo, anio, pack, materias)
                  values ('{ana}', 'prueba-020', 2099, 3, '1478', '{3.4.071,3.4.072}')
                  on conflict (user_id, plan_id, ciclo)
                  do update set anio = excluded.anio, pack = excluded.pack,
                                materias = excluded.materias$q$),
      jsonb_build_object('n', 3, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'un pack que no es un número no entra',
        'sql', $q$update public.pack_eleccion set pack = '3T1621B'
                  where user_id = '{ana}' and plan_id = 'prueba-020'$q$),
      jsonb_build_object('n', 4, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro NO lee la fila de ana desde la tabla',
        'sql', $q$select 1 from public.pack_eleccion where user_id = '{ana}'$q$),
      jsonb_build_object('n', 5, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'caro NO carga un pack a nombre de ana',
        'sql', $q$insert into public.pack_eleccion (user_id, plan_id, ciclo, anio, pack)
                  values ('{ana}', 'otro-020', 2099, 3, '1')$q$),
      jsonb_build_object('n', 6, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:0',
        'desc', 'caro NO cambia el pack de ana',
        'sql', $q$update public.pack_eleccion set pack = '9999' where user_id = '{ana}'$q$),
      jsonb_build_object('n', 7, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:0',
        'desc', 'caro NO borra el pack de ana',
        'sql', $q$delete from public.pack_eleccion where user_id = '{ana}'$q$),

      -- ═══ LO QUE VE EL RESTO DE LA CARRERA: SOLO NÚMEROS ═══
      jsonb_build_object('n', 8, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:2',
        'desc', 'caro ve los dos números cargados (1477 y 1478), sin nombres',
        'sql', $q$select 1 from public.packs_conocidos('prueba-020', 2099)$q$),
      jsonb_build_object('n', 9, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:2',
        'desc', 'y lo que devuelve son solo 2 columnas: año y número',
        'sql', $q$select 1 from pg_proc p, unnest(p.proargmodes) m
                  where p.proname = 'packs_conocidos' and m = 't'$q$),
      jsonb_build_object('n', 10, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'bea se pasa al mismo pack que ana',
        'sql', $q$update public.pack_eleccion set pack = '1478'
                  where user_id = '{bea}' and plan_id = 'prueba-020'$q$),
      jsonb_build_object('n', 11, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'dos personas en el 1478 se ven como UN número (no se cuenta gente)',
        'sql', $q$select 1 from public.packs_conocidos('prueba-020', 2099)$q$),
      jsonb_build_object('n', 12, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'otro año: nada',
        'sql', $q$select 1 from public.packs_conocidos('prueba-020', 2098)$q$),
      jsonb_build_object('n', 13, 'actor', 'anon', 'tipo', 'cuenta', 'esperado', 'ERROR',
        'desc', 'sin sesión no se ve ni un número',
        'sql', $q$select 1 from public.packs_conocidos('prueba-020', 2099)$q$),

      -- ═══ LO QUE VEN LOS AMIGOS ═══
      jsonb_build_object('n', 14, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'bea, amiga de ana, ve su pack (con quién es)',
        'sql', $q$select 1 from public.packs_de_mis_amigos()
                  where user_id = '{ana}' and plan_id = 'prueba-020' and pack = '1478'$q$),
      jsonb_build_object('n', 15, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro, que no es amiga, no ve el pack de nadie con nombre',
        'sql', $q$select 1 from public.packs_de_mis_amigos()$q$),
      jsonb_build_object('n', 16, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'caro le manda una solicitud a ana con su código…',
        'sql', $q$select public.pedir_amistad('PRUEBAZK', 'Caro')$q$),
      jsonb_build_object('n', 17, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', '…y mientras espera, sigue sin ver el pack de ana',
        'sql', $q$select 1 from public.packs_de_mis_amigos()$q$),
      jsonb_build_object('n', 18, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', '…ni su foto',
        'sql', $q$select 1 from public.mis_amigos() where foto is not null$q$),

      -- ═══ FOTOS ═══
      jsonb_build_object('n', 19, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'bea ve la foto de Google de ana en el grupo',
        'sql', $q$select 1 from public.fotos_de_mis_grupos() where user_id = '{ana}'$q$),
      jsonb_build_object('n', 20, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro, que no está en el grupo, no ve ninguna foto',
        'sql', $q$select 1 from public.fotos_de_mis_grupos()$q$),
      jsonb_build_object('n', 21, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'una "foto" que no es https (javascript:…) no se entrega',
        'sql', $q$select 1 from public.fotos_de_mis_grupos() where user_id = '{bea}'$q$),
      -- desde la 023 a un grupo se entra invitada por una amiga (eso lo prueba la 022):
      -- acá se la suma directo, como dueña de la base
      jsonb_build_object('n', 22, 'actor', 'postgres', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'caro entra al grupo…',
        'sql', $q$insert into public.grupo_miembro (grupo_id, user_id, nombre)
                  values ('{grupo}', '{caro}', 'Caro')$q$),
      jsonb_build_object('n', 23, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', '…pero aceptó una Privacidad anterior a las fotos: la suya no se muestra',
        'sql', $q$select 1 from public.fotos_de_mis_grupos() where user_id = '{caro}'$q$),
      jsonb_build_object('n', 24, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'bea ve la foto de ana como amiga (mis_amigos)',
        'sql', $q$select 1 from public.mis_amigos() where user_id = '{ana}' and foto like 'https://%'$q$),

      -- ═══ EL PACK ES ANUAL Y LLEVA TUS MATERIAS (019) ═══
      jsonb_build_object('n', 25, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'un segundo pack de ana en el mismo año no entra (uno por año)',
        'sql', $q$insert into public.pack_eleccion (user_id, plan_id, ciclo, anio, pack)
                  values ('{ana}', 'prueba-020', 2099, 3, '1500')$q$),
      jsonb_build_object('n', 26, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'bea, amiga de ana, ve en qué materias quedó',
        'sql', $q$select 1 from public.packs_de_mis_amigos()
                  where user_id = '{ana}' and plan_id = 'prueba-020'
                    and materias = '{3.4.071,3.4.072}'$q$),
      jsonb_build_object('n', 27, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro, con la solicitud a ana todavía pendiente, no ve las materias de nadie',
        'sql', $q$select 1 from public.packs_de_mis_amigos() where cardinality(materias) > 0$q$),
      jsonb_build_object('n', 28, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'los packs de la carrera NO devuelven materias (ninguna columna se llama así)',
        'sql', $q$select 1 from pg_proc p, unnest(p.proargnames) a
                  where p.proname = 'packs_conocidos' and a = 'materias'$q$),
      jsonb_build_object('n', 29, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'una "materia" que no es un código no entra',
        'sql', $q$update public.pack_eleccion set materias = array['<script>']
                  where user_id = '{ana}' and plan_id = 'prueba-020'$q$),
      jsonb_build_object('n', 30, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'más de 30 materias no entran',
        'sql', $q$update public.pack_eleccion
                  set materias = array(select 'm' || g from generate_series(1, 31) g)
                  where user_id = '{ana}' and plan_id = 'prueba-020'$q$),

      -- ═══ EL NÚMERO DE CLASE DE CADA MATERIA (027) ═══
      jsonb_build_object('n', 31, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana dice en qué clase de una de sus materias quedó',
        'sql', $q$update public.pack_eleccion set clases = '{"3.4.071": "1234"}'
                  where user_id = '{ana}' and plan_id = 'prueba-020'$q$),
      jsonb_build_object('n', 32, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'bea, amiga de ana, ve su clase',
        'sql', $q$select 1 from public.packs_de_mis_amigos()
                  where user_id = '{ana}' and clases->>'3.4.071' = '1234'$q$),
      jsonb_build_object('n', 33, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro, que no es amiga, no ve la clase de nadie',
        'sql', $q$select 1 from public.packs_de_mis_amigos() where clases <> '{}'::jsonb$q$),
      jsonb_build_object('n', 34, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'los packs de la carrera NO devuelven clases (ninguna columna se llama así)',
        'sql', $q$select 1 from pg_proc p, unnest(p.proargnames) a
                  where p.proname = 'packs_conocidos' and a = 'clases'$q$),
      jsonb_build_object('n', 35, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'una "clase" con cualquier cosa (<script>) no entra',
        'sql', $q$update public.pack_eleccion set clases = '{"3.4.071": "<script>"}'
                  where user_id = '{ana}' and plan_id = 'prueba-020'$q$),
      jsonb_build_object('n', 36, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'una clave que no es un código de materia no entra',
        'sql', $q$update public.pack_eleccion set clases = '{"no es un código": "1234"}'
                  where user_id = '{ana}' and plan_id = 'prueba-020'$q$),
      jsonb_build_object('n', 37, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'algo que no es un objeto (una lista) no entra',
        'sql', $q$update public.pack_eleccion set clases = '["1234"]'
                  where user_id = '{ana}' and plan_id = 'prueba-020'$q$),

      -- ═══ LO QUE ESTÁS CURSANDO, PARA TUS AMIGOS (028) ═══
      jsonb_build_object('n', 38, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana sube las materias que está cursando',
        'sql', $q$update public.amigo_lista
                  set cursando = '[{"u": "uade", "c": "3.4.071", "n": "Programación I"}]'
                  where user_id = '{ana}'$q$),
      jsonb_build_object('n', 39, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'ana aceptó una Privacidad anterior a la 2026-12-06: bea todavía no lo ve',
        'sql', $q$select 1 from public.mis_amigos()
                  where user_id = '{ana}' and jsonb_array_length(cursando) > 0$q$),
      jsonb_build_object('n', 40, 'actor', 'postgres', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana acepta la Privacidad 2026-12-06…',
        'sql', $q$update public.progreso
                  set data = '{"consentimiento": {"version": "2026-12-06"}}'
                  where user_id = '{ana}'$q$),
      jsonb_build_object('n', 41, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', '…y bea, su amiga, ve qué está cursando',
        'sql', $q$select 1 from public.mis_amigos()
                  where user_id = '{ana}' and cursando->0->>'c' = '3.4.071'$q$),
      jsonb_build_object('n', 42, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro, con la solicitud todavía pendiente, no lo ve',
        'sql', $q$select 1 from public.mis_amigos() where jsonb_array_length(cursando) > 0$q$),
      jsonb_build_object('n', 43, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'algo que no es una lista no entra',
        'sql', $q$update public.amigo_lista set cursando = '{"c": "3.4.071"}'
                  where user_id = '{ana}'$q$)
    );

    for caso in select * from jsonb_array_elements(casos) loop
      actor := caso->>'actor';
      sent := replace(replace(replace(replace(caso->>'sql',
                '{grupo}', v_grupo::text),
                '{ana}',   v_ana::text),
                '{bea}',   v_bea::text),
                '{caro}',  v_caro::text);

      -- hacerse pasar por la usuaria: el claim `sub` es lo que lee auth.uid()
      if actor = 'postgres' then
        perform set_config('request.jwt.claims', '', true);
      elsif actor = 'anon' then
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
           '43 ✓',
           (count(*) filter (where x->>'estado' = '✓'))::text || ' de ' || count(*)::text,
           case when count(*) filter (where x->>'estado' <> '✓') = 0
                then '✓✓✓  TODO BIEN'
                else '✗✗✗  HAY FALLAS' end
      from jsonb_array_elements(res) x
    order by 1;
end;
$fn$;

-- Que NO quede como un endpoint público (ver la 003).
revoke all on function public.verificar_pack_anual() from public;
revoke all on function public.verificar_pack_anual() from anon, authenticated;

-- ↓↓↓ EL RESULTADO ↓↓↓  (mirá la última fila: TOTAL)
select * from public.verificar_pack_anual();
