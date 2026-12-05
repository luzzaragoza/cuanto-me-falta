-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 022 · Verificación de los grupos entre amigos — los tests de la 021      │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor (Role: postgres) → pegar TODO → Run.
-- Requiere la 012, la 014 y la 021. Devuelve UNA TABLA de 26 filas + un TOTAL.
--
-- NO DEJA NADA, igual que la 013: todo pasa dentro de un savepoint que se deshace
-- antes de devolver el resultado. Se puede correr sobre producción.
--
-- Se hace pasar por cuatro cuentas que YA existen en auth.users:
--   · ana  — está en el grupo de prueba; es amiga de caro y de dani
--   · bea  — también está en el grupo; NO es amiga de caro
--   · caro — no está: ana la invita
--   · dani — le mandó a ana una solicitud que sigue PENDIENTE (no alcanza para invitarla)
-- y por `anon`, que es lo que ve alguien sin sesión.

create or replace function public.verificar_grupos_entre_amigos()
returns table (n int, chequeo text, esperado text, obtenido text, estado text)
language plpgsql
as $fn$
declare
  v_ana   uuid;
  v_bea   uuid;
  v_caro  uuid;
  v_dani  uuid;
  v_grupo uuid;
  casos   jsonb;
  caso    jsonb;
  actor   text;
  sent    text;
  filas   bigint;
  obt     text;
  motivo  text;
  res     jsonb := '[]'::jsonb;   -- sobrevive al deshacer: no es dato de la base
begin
  select id into v_ana  from auth.users order by created_at, id limit 1;
  select id into v_bea  from auth.users order by created_at, id offset 1 limit 1;
  select id into v_caro from auth.users order by created_at, id offset 2 limit 1;
  select id into v_dani from auth.users order by created_at, id offset 3 limit 1;
  if v_dani is null then
    raise exception 'Hacen falta 4 cuentas en auth.users para verificar (hay %)',
      (select count(*) from auth.users);
  end if;

  begin  -- ═══ savepoint: NADA de lo que pasa acá adentro queda ═══
    insert into public.grupo (nombre, codigo, creado_por)
    values ('Grupo de prueba 022', 'PRUEBAWW', v_ana)
    returning id into v_grupo;
    insert into public.grupo_miembro (grupo_id, user_id, nombre, disponibles) values
      (v_grupo, v_ana, 'Ana', '[{"u":"uade","c":"X1","n":"Materia uno"}]'),
      (v_grupo, v_bea, 'Bea', '[{"u":"uade","c":"X1","n":"Materia uno"}]');
    -- las amistades de prueba reemplazan a las que ya hubiera entre estas cuentas
    delete from public.amistad
     where de in (v_ana, v_bea, v_caro, v_dani) and para in (v_ana, v_bea, v_caro, v_dani);
    insert into public.amistad (de, para, estado, aceptada_at) values
      (v_ana, v_caro, 'aceptada', now()),
      (v_dani, v_ana, 'pendiente', null);

    -- tipo 'cuenta' = cuántas filas ve · tipo 'exec' = qué pasa al ejecutar
    -- esperado: CUENTA:n · OK:n (filas afectadas) · ERROR (la base lo rechaza)
    casos := jsonb_build_array(
      -- ═══ QUIÉN PUEDE INVITAR A QUIÉN ═══
      jsonb_build_object('n', 1, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'bea NO puede invitar a caro: no son amigas',
        'sql', $q$select public.invitar_a_grupo('{grupo}', '{caro}')$q$),
      jsonb_build_object('n', 2, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'ana NO puede invitar a dani: la solicitud está pendiente',
        'sql', $q$select public.invitar_a_grupo('{grupo}', '{dani}')$q$),
      jsonb_build_object('n', 3, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'caro NO puede invitar a ana a un grupo en el que no está',
        'sql', $q$select public.invitar_a_grupo('{grupo}', '{ana}')$q$),
      jsonb_build_object('n', 4, 'actor', 'anon', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'sin sesión no se invita',
        'sql', $q$select public.invitar_a_grupo('{grupo}', '{caro}')$q$),
      jsonb_build_object('n', 5, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'nadie inserta una invitación a mano',
        'sql', $q$insert into public.grupo_invitacion (grupo_id, para, de)
                  values ('{grupo}', '{caro}', '{ana}')$q$),
      jsonb_build_object('n', 6, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'ana invita a caro, su amiga',
        'sql', $q$select 1 from public.invitar_a_grupo('{grupo}', '{caro}') r where r = 'invitada'$q$),
      jsonb_build_object('n', 7, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'invitarla de nuevo no duplica: ya_invitada',
        'sql', $q$select 1 from public.invitar_a_grupo('{grupo}', '{caro}') r where r = 'ya_invitada'$q$),
      jsonb_build_object('n', 8, 'actor', 'bea', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'bea intenta cancelar la invitación que mandó ana (no pasa nada: lo ve el 9)',
        'sql', $q$select public.cancelar_invitacion_grupo('{grupo}', '{caro}')$q$),

      -- ═══ QUIÉN VE LA INVITACIÓN ═══
      jsonb_build_object('n', 9, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'caro ve su invitación, con el grupo y quién la invitó',
        'sql', $q$select 1 from public.mis_invitaciones_grupo() i
                  where i.grupo_id = '{grupo}' and i.nombre = 'Grupo de prueba 022'
                    and i.de_nombre = 'Ana' and i.personas = 2$q$),
      jsonb_build_object('n', 10, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'ana ve a quién invitó',
        'sql', $q$select 1 from public.grupo_invitacion where grupo_id = '{grupo}'$q$),
      jsonb_build_object('n', 11, 'actor', 'bea', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'bea (del grupo, no amiga de caro) NO ve la invitación',
        'sql', $q$select 1 from public.grupo_invitacion where grupo_id = '{grupo}'$q$),
      jsonb_build_object('n', 12, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'invitada NO es adentro: caro todavía no ve las listas del grupo',
        'sql', $q$select 1 from public.grupo_miembro where grupo_id = '{grupo}'$q$),
      jsonb_build_object('n', 13, 'actor', 'anon', 'tipo', 'cuenta', 'esperado', 'ERROR',
        'desc', 'sin sesión no se lee ninguna invitación',
        'sql', 'select 1 from public.grupo_invitacion'),

      -- ═══ RESPONDER ═══
      jsonb_build_object('n', 14, 'actor', 'dani', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'dani NO puede aceptar una invitación que no tiene',
        'sql', $q$select public.responder_invitacion_grupo('{grupo}', true, 'Dani')$q$),
      jsonb_build_object('n', 15, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'caro acepta',
        'sql', $q$select public.responder_invitacion_grupo('{grupo}', true, 'Caro')$q$),
      jsonb_build_object('n', 16, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:3',
        'desc', 'ahora caro está adentro y ve a las 3',
        'sql', $q$select 1 from public.grupo_miembro where grupo_id = '{grupo}'$q$),
      jsonb_build_object('n', 17, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'y la invitación ya no está',
        'sql', $q$select 1 from public.mis_invitaciones_grupo()$q$),
      jsonb_build_object('n', 18, 'actor', 'ana', 'tipo', 'cuenta', 'esperado', 'CUENTA:1',
        'desc', 'invitar a caro otra vez: miembro',
        'sql', $q$select 1 from public.invitar_a_grupo('{grupo}', '{caro}') r where r = 'miembro'$q$),
      jsonb_build_object('n', 19, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'caro sale del grupo',
        'sql', $q$select public.salir_grupo('{grupo}')$q$),
      jsonb_build_object('n', 20, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana la vuelve a invitar',
        'sql', $q$select public.invitar_a_grupo('{grupo}', '{caro}')$q$),
      jsonb_build_object('n', 21, 'actor', 'caro', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'caro rechaza',
        'sql', $q$select public.responder_invitacion_grupo('{grupo}', false, 'Caro')$q$),
      jsonb_build_object('n', 22, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'rechazar no la suma',
        'sql', $q$select 1 from public.grupo_miembro where grupo_id = '{grupo}' and user_id = '{caro}'$q$),

      -- ═══ LIMPIEZA ═══
      jsonb_build_object('n', 23, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana invita a caro una vez más',
        'sql', $q$select public.invitar_a_grupo('{grupo}', '{caro}')$q$),
      jsonb_build_object('n', 24, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'OK:1',
        'desc', 'ana y caro dejan de ser amigas',
        'sql', $q$select public.quitar_amistad('{caro}')$q$),
      jsonb_build_object('n', 25, 'actor', 'caro', 'tipo', 'cuenta', 'esperado', 'CUENTA:0',
        'desc', 'y la invitación pendiente entre ellas se cae sola',
        'sql', $q$select 1 from public.mis_invitaciones_grupo()$q$),
      jsonb_build_object('n', 26, 'actor', 'ana', 'tipo', 'exec', 'esperado', 'ERROR',
        'desc', 'nadie borra invitaciones a mano',
        'sql', $q$delete from public.grupo_invitacion where grupo_id = '{grupo}'$q$)
    );

    for caso in select * from jsonb_array_elements(casos) loop
      actor := caso->>'actor';
      sent := replace(replace(replace(replace(replace(caso->>'sql',
                '{grupo}', v_grupo::text),
                '{dani}',  v_dani::text),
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
                                              when 'dani' then v_dani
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
           '26 ✓',
           (count(*) filter (where x->>'estado' = '✓'))::text || ' de ' || count(*)::text,
           case when count(*) filter (where x->>'estado' <> '✓') = 0
                then '✓✓✓  TODO BIEN'
                else '✗✗✗  HAY FALLAS' end
      from jsonb_array_elements(res) x
    order by 1;
end;
$fn$;

-- Que NO quede como un endpoint público (ver la 003).
revoke all on function public.verificar_grupos_entre_amigos() from public;
revoke all on function public.verificar_grupos_entre_amigos() from anon, authenticated;

-- ↓↓↓ EL RESULTADO ↓↓↓  (mirá la última fila: TOTAL)
select * from public.verificar_grupos_entre_amigos();
