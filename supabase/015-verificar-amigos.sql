-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 015 · Verificación de los amigos — los tests de seguridad de la 014      │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor (Role: postgres) → pegar TODO → Run.
-- Requiere la 014. Devuelve UNA TABLA de 23 filas + un TOTAL (mirá la última).
--
-- NO DEJA NADA, igual que la 013: todo pasa dentro de un savepoint que se deshace
-- antes de devolver el resultado. Se puede correr sobre producción.
--
-- Se hace pasar por tres cuentas que YA existen en auth.users:
--   · ana  — tiene código de amigo, y es amiga de bea
--   · bea  — amiga de ana
--   · caro — no es amiga de nadie (hasta que le pide a ana, en el chequeo 10)
-- y por `anon`, que es lo que ve alguien sin sesión.

create or replace function public.verificar_amigos()
returns table (n int, chequeo text, esperado text, obtenido text, estado text)
language plpgsql
as $fn$
declare
  v_ana   uuid;
  v_bea   uuid;
  v_caro  uuid;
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
    -- Si alguna de las tres ya usa amigos de verdad, se arranca de cero entre ellas.
    delete from public.amistad
     where de in (v_ana, v_bea, v_caro) or para in (v_ana, v_bea, v_caro);
    delete from public.amigo_codigo where user_id in (v_ana, v_bea, v_caro);
    insert into public.amigo_lista (user_id, nombre, disponibles) values
      (v_ana, 'Ana', '[{"u":"uade","c":"X1","n":"Materia uno"}]'),
      (v_bea, 'Bea', '[{"u":"uade","c":"X1","n":"Materia uno"}]')
    on conflict (user_id) do update set nombre = excluded.nombre, disponibles = excluded.disponibles;
    delete from public.amigo_lista where user_id = v_caro;
    insert into public.amigo_codigo (user_id, codigo) values (v_ana, 'PRUEBAAM');
    insert into public.amistad (de, para, estado, aceptada_at) values (v_ana, v_bea, 'aceptada', now());

    -- tipo 'cuenta' = cuántas filas ve · tipo 'exec' = qué pasa al ejecutar
    -- esperado: CUENTA:n · OK:n (filas afectadas) · ERROR (la base lo rechaza)
    casos := jsonb_build_array(
      -- ═══ LO QUE VE CADA UNO ═══
      jsonb_build_object('n', 1, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'ana ve a bea como amiga, con su mail',
        'sql', $q$select 1 from public.mis_amigos()
                  where user_id = '{bea}' and estado = 'amigo' and email is not null$q$),
      jsonb_build_object('n', 2, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'ana ve la lista de disponibles de bea',
        'sql', $q$select 1 from public.mis_amigos()
                  where user_id = '{bea}' and jsonb_array_length(disponibles) = 1$q$),
      jsonb_build_object('n', 3, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro, que no es amiga de nadie, no ve a nadie',
        'sql', 'select 1 from public.mis_amigos()'),
      jsonb_build_object('n', 4, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'caro NO lee la lista de ana desde la tabla',
        'sql', $q$select 1 from public.amigo_lista where user_id = '{ana}'$q$),
      jsonb_build_object('n', 5, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'ni siquiera bea la lee desde la tabla: solo por mis_amigos()',
        'sql', $q$select 1 from public.amigo_lista where user_id = '{ana}'$q$),
      jsonb_build_object('n', 6, 'actor', 'anon', 'tipo', 'cuenta', 'esperado', 'ERROR',
        'desc', 'sin sesión no se lee nada',
        'sql', 'select 1 from public.amigo_lista'),
      jsonb_build_object('n', 7, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'ser amigas NO abre `progreso`: ana no ve el de bea',
        'sql', $q$select 1 from public.progreso where user_id = '{bea}'$q$),

      -- ═══ LO QUE PUEDE CAMBIAR CADA UNO ═══
      jsonb_build_object('n', 8, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'caro NO se hace amiga con un INSERT directo',
        'sql', $q$insert into public.amistad (de, para, estado) values ('{caro}', '{ana}', 'aceptada')$q$),
      jsonb_build_object('n', 9, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:0',
        'desc', 'caro NO puede tocar la lista de ana',
        'sql', $q$update public.amigo_lista set disponibles = '[]' where user_id = '{ana}'$q$),

      -- ═══ PEDIR, ACEPTAR, QUITAR ═══
      jsonb_build_object('n', 10, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'caro le pide a ana con el código, escrito como se lo dictaron',
        'sql', $q$select 1 where public.pedir_amistad(' prue-baam ', 'Caro') = 'enviada'$q$),
      jsonb_build_object('n', 11, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'mientras espera, caro ve el nombre de ana y NADA más (ni mail ni lista)',
        'sql', $q$select 1 from public.mis_amigos() where user_id = '{ana}' and estado = 'enviada'
                  and nombre = 'Ana' and email is null and disponibles = '[]'::jsonb$q$),
      jsonb_build_object('n', 12, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'ana ve la solicitud con el nombre y el mail de caro, sin su lista',
        'sql', $q$select 1 from public.mis_amigos() where user_id = '{caro}' and estado = 'recibida'
                  and email is not null and disponibles = '[]'::jsonb$q$),
      jsonb_build_object('n', 13, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'bea NO puede aceptar una solicitud que no es para ella (no pasa nada)',
        'sql', $q$select public.responder_amistad('{caro}', true)$q$),
      jsonb_build_object('n', 14, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', '…y caro sigue esperando',
        'sql', $q$select 1 from public.mis_amigos() where user_id = '{ana}' and estado = 'enviada'$q$),
      jsonb_build_object('n', 15, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana acepta a caro',
        'sql', $q$select public.responder_amistad('{caro}', true)$q$),
      jsonb_build_object('n', 16, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'ahora caro ve el mail de ana',
        'sql', $q$select 1 from public.mis_amigos() where user_id = '{ana}' and estado = 'amigo'
                  and email is not null$q$),
      jsonb_build_object('n', 17, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'tu propio código da error',
        'sql', $q$select public.pedir_amistad('PRUEBAAM', 'Ana')$q$),
      jsonb_build_object('n', 18, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'un código que no existe da error (no alguien cualquiera)',
        'sql', $q$select public.pedir_amistad('ZZZZZZZZ', 'Caro')$q$),
      jsonb_build_object('n', 19, 'actor', 'anon', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'sin sesión no se pide nada',
        'sql', $q$select public.pedir_amistad('PRUEBAAM', 'Nadie')$q$),
      jsonb_build_object('n', 20, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'bea quita a ana',
        'sql', $q$select public.quitar_amistad('{ana}')$q$),
      jsonb_build_object('n', 21, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', '…y deja de verla (y de ver su mail)',
        'sql', $q$select 1 from public.mis_amigos() where user_id = '{ana}'$q$),
      jsonb_build_object('n', 22, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'caro saca su código: 8 letras y números',
        'sql', $q$select 1 where public.mi_codigo_amigo('Caro') ~ '^[A-Z2-9]{8}$'$q$),
      jsonb_build_object('n', 23, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'caro lo cambia: el nuevo es otro',
        'sql', $q$select 1 from public.amigo_codigo
                  where user_id = '{caro}' and codigo <> public.renovar_codigo_amigo()$q$)
    );

    for caso in select * from jsonb_array_elements(casos) loop
      actor := caso->>'actor';
      sent := replace(replace(replace(caso->>'sql',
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
           '23 ✓',
           (count(*) filter (where x->>'estado' = '✓'))::text || ' de ' || count(*)::text,
           case when count(*) filter (where x->>'estado' <> '✓') = 0
                then '✓✓✓  TODO BIEN'
                else '✗✗✗  HAY FALLAS' end
      from jsonb_array_elements(res) x
    order by 1;
end;
$fn$;

-- Que NO quede como un endpoint público (ver la 003).
revoke all on function public.verificar_amigos() from public;
revoke all on function public.verificar_amigos() from anon, authenticated;

-- ↓↓↓ EL RESULTADO ↓↓↓  (mirá la última fila: TOTAL)
select * from public.verificar_amigos();
