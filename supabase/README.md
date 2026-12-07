# Supabase — migraciones de datos académicos

Los archivos `.sql` de esta carpeta se corren **a mano** desde el proyecto de Supabase:
**Dashboard → SQL Editor → New query → pegar todo → Run**. No hay CLI ni migraciones
automáticas: son pocas, se corren de a una y conviene ver el resultado de cada una.

## Orden

| # | Archivo | Qué hace | ¿Cuándo? |
|---|---|---|---|
| 1 | `001-datos-academicos.sql` | Crea `universidad`, `plan`, `materia`, `correlativa`, `titulo`, los triggers de "última edición", el RLS de **solo lectura** y la vista `plan_publicado` | una vez |
| 2 | `seed-planes.sql` | Carga los 7 planes del repo (275 materias, 163 correlativas) y sus facultades. **No los publica**: en una base nueva, después de la 004 hay que publicar los que falten (como hace la 024). Desde el 6-dic necesita la tabla `facultad`: en una base nueva va después de la 025 | cada vez que cambien los planes del repo |
| 3 | `002-perfiles-y-permisos.sql` | Crea `perfil`, `admin_uni` y `auditoria`, las funciones que deciden permisos y las políticas de **escritura** (con límite de planes por universidad) | una vez |
| 4 | `003-verificar-permisos.sql` | **Prueba** las 22 reglas de permisos de hoy (tres roles, cupo por universidad) simulando tres usuarios. No deja nada. Reescrita el 4-dic: la versión vieja probaba el modelo de la 002 y frenaba desde la 011 | después de 018, y cada vez que se toque una política |
| 5 | `004-versiones-de-plan.sql` | `plan_version` (las fotos), `publicar_plan()`, `revertir_plan()`, y la vista pasa a leer la foto publicada. Publica la versión 1 de los 4 planes ya cargados | una vez |
| 6 | `005-renombrar-codigos.sql` | `on update cascade` en las FKs de `correlativa`, para poder corregir un código mal tipeado sin perder el grafo | una vez |
| 7 | `006-correcciones-de-esquema.sql` | Las 5 correcciones de la auditoría del 11-ago: el límite de planes pasa a `universidad`, se va `plan.version`, entra el índice de `correlativa (plan_id, requiere)`, sale el índice redundante de `plan_version`, y `auditar()` deja de duplicar filas | una vez · **se puede correr cuando quieras** |
| 8 | `007-sacar-limite-de-admin-uni.sql` | Borra `admin_uni.limite_planes` (el paso "contraer") | una vez · **DESPUÉS de deployar el código nuevo** |
| 9 | `008-habilitar-admins.sql` | `admins_de()`, `habilitar_admin()` y `revocar_admin()`: el superadmin da y saca permisos desde `#admin`, sin tocar el SQL Editor | una vez |
| 10 | `009-cambios-sin-publicar-de-verdad.sql` | La vista `plan_editable` decide "cambios sin publicar" comparando el JSON del borrador contra el de la foto, no dos fechas | una vez |
| 11 | `010-tres-roles-sin-intermedios.sql` | Tres roles y nada en el medio: un admin habilitado puede todo en su universidad; `habilitar_admin()` pasa a pedir solo mail y universidad. Deja las columnas `crear`/`editar`/`eliminar` vestigiales (el paso "expandir") | una vez · antes de la 011 |
| 12 | `011-borrar-permisos-por-accion.sql` | Borra esas tres columnas (el paso "contraer") | una vez · **DESPUÉS de deployar el código que ya no las lee** |
| 13 | `012-grupos.sql` | `grupo` y `grupo_miembro` (la lista de disponibles que cada una comparte), RLS para que solo las del grupo se vean, y `crear_grupo()`, `unirse_grupo()`, `salir_grupo()`. **No toca `progreso`** | una vez · **se puede correr cuando quieras** (antes o después del deploy) |
| 14 | `013-verificar-grupos.sql` | **Prueba** las 18 reglas de los grupos simulando tres cuentas. Termina en `ROLLBACK` | después de 012 |
| 15 | `014-amigos.sql` | `amigo_lista`, `amigo_codigo` y `amistad`, RLS de "lo tuyo", y `mi_codigo_amigo()`, `renovar_codigo_amigo()`, `pedir_amistad()`, `responder_amistad()`, `quitar_amistad()`, `mis_amigos()`. **No toca `progreso`** | una vez · **antes del deploy** (la app la usa al entrar con la cuenta) |
| 16 | `015-verificar-amigos.sql` | **Prueba** las 23 reglas de los amigos simulando tres cuentas. No deja nada | después de 014 |
| 17 | `016-packs-y-fotos.sql` | `pack_eleccion` (a qué pack se anota cada uno), `packs_conocidos()` (solo año y número), `packs_de_mis_amigos()` y `fotos_de_mis_grupos()`. **No toca `progreso`** (de ahí solo lee la versión del consentimiento) | una vez · después de 012 y 014 · **antes del deploy** |
| 18 | `017-verificar-packs-y-fotos.sql` | **Prueba** las 24 reglas de packs y fotos simulando tres cuentas. No deja nada. **Desde la 019 no corre** (pide `periodo`): usá la 020 | después de 016 y antes de la 019 |
| 19 | `018-lo-que-ya-estaba-en-produccion.sql` | Lo que se había creado directo en el editor y faltaba en el repo, copiado tal cual: el cupo no baja de lo ya cargado, las materias anuales (`cuatri = 0`) y `publicar_plan()` pidiendo que cada previa termine antes. **En producción no cambia nada** | en una base nueva, después de 017 · en producción, cuando quieras (no hace falta) |
| 20 | `019-pack-anual-y-materias.sql` | El pack pasa a ser **anual** (sale `periodo`; si alguien tenía dos, queda el del 1°) y suma `materias`, los códigos en los que quedó cada uno ese año. `packs_conocidos(plan, ciclo)` sigue devolviendo solo año y número; `packs_de_mis_amigos()` suma las materias. **No toca `progreso`** | una vez · **justo antes de mergear** el código que la usa (entre una cosa y la otra, la pestaña Inscripción muestra un error) |
| 21 | `020-verificar-pack-anual.sql` | **Prueba** las 43 reglas de packs (anuales, con materias y número de clase), fotos y lo que tus amigos ven de lo que estás cursando, simulando tres cuentas. Reemplaza a la 017. No deja nada. El chequeo 22 suma a caro al grupo directo (desde la 023 no hay código de grupo) | después de 019, 027 y 028 |
| 22 | `021-grupos-entre-amigos.sql` | A un grupo se entra **invitado por un amigo** que ya está adentro, y el invitado acepta o no: `grupo_invitacion`, `invitar_a_grupo()`, `responder_invitacion_grupo()`, `cancelar_invitacion_grupo()`, `mis_invitaciones_grupo()`. Si dejan de ser amigos o quien invitó sale del grupo, la invitación se cae. **No toca `progreso`** | una vez · **antes del deploy** (la app nueva la usa) |
| 23 | `022-verificar-grupos-entre-amigos.sql` | **Prueba** las 26 reglas de las invitaciones simulando **cuatro** cuentas. No deja nada | después de 021 |
| 24 | `023-cerrar-codigo-de-grupo.sql` | Ya no se entra a un grupo con su código: `unirse_grupo()` queda sin permiso (el paso "contraer" de la 021). Desde acá el chequeo 12 de la 013 da error a propósito: para grupos, la que vale es la 022 | una vez · **DESPUÉS de deployar** el código de la 021 |
| 25 | `024-carreras-de-economicas.sql` | Carga y **publica** (versión 1) Administración de Empresas (424), Marketing (22224) y Comercio Internacional (1924). No toca las otras cuatro carreras ni datos de estudiantes | una vez · **ANTES de mergear** el código que las suma al bundle (si sale primero, las nuevas aparecen y en la visita siguiente desaparecen) |
| 26 | `025-facultades.sql` | Crea `facultad` (universidad 1─N facultad 1─N plan), le pone a cada plan su `facultad_id` (FK compuesta con la universidad, así no se puede colgar de la facultad de otra), crea las dos de UADE con sus siete planes y suma `facultad` a `plan_publicado` (en vivo, no de la foto: cambiarla no pide republicar). `facultad_id` queda nullable | una vez · **ANTES de mergear** el código que la lee (si sale primero, el panel de administración no carga) |
| 27 | `026-facultad-obligatoria.sql` | `facultad_id` pasa a `not null` (el "contraer" de la 025). Si algún plan no tiene facultad, para y dice cuál | una vez · **DESPUÉS de deployar** el código de la 025 (antes, el alta vieja falla porque no la manda) |
| 28 | `027-clase-por-materia.sql` | `pack_eleccion.clases`: el **número de clase** de cada materia en la que te inscribiste (`{código → número}`, opcional por materia; la forma la cuida `clases_validas`). `packs_de_mis_amigos()` lo devuelve a los amigos aceptados; `packs_conocidos()` no cambia (el resto de la carrera sigue viendo solo el número del pack). Desde acá la 020 tiene 37 chequeos | una vez · **ANTES de mergear** el código que la usa (la app vieja no la ve y no la pisa) |
| 29 | `028-amigos-cursando.sql` | `amigo_lista.cursando`: las materias que tenés en «cursando» (`[{u, c, n}]`, hasta 100). `mis_amigos()` la devuelve al final, **solo de amigos aceptados y solo si esa persona aceptó la Privacidad 2026-12-06 o posterior**. Los grupos no la ven. Desde acá la 020 tiene 43 chequeos | una vez · **ANTES de mergear** el código que la usa (si no, tu lista para amigos deja de actualizarse; la app vieja no la ve) |
| 30 | `029-registro-de-migraciones.sql` | Crea `interno.migracion` (una fila por migración que corrió, en un schema que la API no expone) y anota la 001–028 sin fecha, menos las `verificar-*`. Desde acá cada migración se anota sola | una vez · **se puede correr cuando quieras** |
| 31 | `030-arreglar-admins-de.sql` | `admins_de()` deja de devolver `crear`/`editar`/`eliminar`, que borró la 011: desde entonces daba error y la lista de admins de `#admin` no cargaba. La app no cambia | una vez · después de la 029 · **se puede correr cuando quieras** |

### Por qué la 006 y la 007 (y la 010 y la 011) están separadas

Patrón **expandir → contraer**. La 006 solo agrega: deja conviviendo `universidad.limite_planes`
(nueva) y `admin_uni.limite_planes` (vieja), así que se puede correr con el código viejo todavía
en producción sin romper nada. Una vez que el código nuevo está deployado y `#admin` muestra bien
el cupo, la 007 borra la vieja. Si se hiciera todo junto habría una ventana —entre la migración y
el deploy— en la que la base y el código no se entienden. La 010 y la 011 repiten el patrón con
los permisos por acción de `admin_uni`, y la 025 y la 026 con la facultad de cada plan.

Todos son **re-ejecutables**: correrlos dos veces deja la base igual.

## Qué migraciones corrieron (desde la 029)

La base anota cada migración en `interno.migracion`. Para ver qué hay:

```sql
select numero, nombre, aplicada_at from interno.migracion order by numero;
```

Si el último número no es el del último archivo de esta carpeta (sin contar las
`verificar-*`), falta correr algo. `aplicada_at` vacía = ya estaba antes de la 029.

**Al escribir una migración nueva**, terminala así, adentro de la transacción:

```sql
insert into interno.migracion (numero, nombre) values ('031', 'nombre-del-archivo')
on conflict (numero) do update set aplicada_at = now(), aplicada_por = current_user;

commit;
```

El número y el nombre son los del archivo sin `.sql`. `src/data/migraciones.test.ts` frena
el CI si falta esa línea, si no coincide con el archivo o si queda después del `commit`.
Las `verificar-*` no se anotan: son pruebas, no cambian el esquema.

## Verificar que quedó bien

```sql
select id, carrera, jsonb_array_length(materias) as materias,
       jsonb_array_length(correlativas) as correlativas
  from public.plan_publicado
 order by orden;
```

Tiene que devolver 7 filas:

| carrera | materias | correlativas |
|---|---|---|
| Ingeniería en Informática | 52 | 35 |
| Lic. en Gestión de Tecnología de la Información | 41 | 20 |
| Tecnicatura en Desarrollo de Software | 20 | 11 |
| Lic. en Inteligencia Artificial y Ciencia de Datos | 39 | 23 |
| Lic. en Administración de Empresas | 41 | 22 |
| Lic. en Marketing | 41 | 26 |
| Lic. en Comercio Internacional | 41 | 26 |

Y en la app, con la consola abierta en `localhost:5173`, el mensaje del refresco pasa de
`[planes] error: Could not find the table 'public.plan_publicado'` a nada (silencio =
`sin-cambios`, o sea que el backend dice exactamente lo mismo que el bundle: es el
resultado esperado el primer día).

## Regenerar el seed

```bash
node scripts/gen-seed-planes.mjs
```

Lo genera desde `src/data/planes/*.ts` y **se niega a emitir un plan que no pase
`validarPlan()`**. No editar `seed-planes.sql` a mano.

## Los permisos en una tabla

Desde la 010 hay tres roles y nada en el medio: un admin habilitado en una universidad puede
todo sobre sus planes, hasta el cupo.


| Acción | Estudiante | Admin de universidad | Superadmin |
|---|---|---|---|
| Ver planes publicados | ✓ | ✓ | ✓ |
| Ver los borradores de su universidad | — | ✓ | ✓ |
| Crear un plan | — | ✓ en su universidad, por debajo de `universidad.limite_planes` | ✓ en cualquiera |
| Editar materias / correlativas / títulos | — | ✓ solo en planes de su universidad | ✓ |
| Publicar y volver a una versión | — | ✓ solo en planes de su universidad | ✓ |
| Eliminar un plan | — | ✓ solo en planes de su universidad | ✓ |
| Mudar un plan a otra universidad | — | **✕** | ✓ |
| Dar de alta universidades, repartir habilitaciones y cupos | — | — | ✓ |
| **Ver el avance de un alumno** | **✕** | **✕** | **✕** |
| Ver la lista de disponibles de alguien de **tu** grupo (012) | ✓ | ✓ | ✓ |
| Ver la de alguien que **no** está en tu grupo | **✕** | **✕** | **✕** |
| Ver la lista y el mail de un **amigo aceptado** (014) | ✓ | ✓ | ✓ |
| Ver la de alguien que **no** es tu amigo (o no te aceptó todavía) | **✕** | **✕** | **✕** |
| Ver a qué pack se anota un **amigo aceptado** (016) | ✓ | ✓ | ✓ |
| Ver el pack de alguien que no es tu amigo: **solo el número**, sin quién ni cuántos | ✓ | ✓ | ✓ |

Los permisos se guardan en la base, **no en el token**: revocar es un `UPDATE` con efecto
inmediato (un claim en el JWT quedaría cacheado hasta que se refresque la sesión).

Cómo convertirte en superadmin: está comentado al pie de `002-perfiles-y-permisos.sql`.
**Habilitar a alguien ya no necesita SQL**: se hace desde `#admin` → *Permisos y cupos* (008), donde
también se fija el cupo y se da de alta una universidad.

## Correr la verificación de permisos (003)

Se puede correr sobre producción: todo lo que hace lo deshace. Devuelve una tabla de 22
filas y un TOTAL al final, que tiene que decir:

```
99 | TOTAL | 22 ✓ | 22 de 22 | ✓✓✓  TODO BIEN
```

Si un chequeo falla, su fila dice `✗  REVISAR` y la columna «obtenido» trae el error de la
base que lo explica. Necesita **al menos 3
cuentas** en `auth.users` (hay 47, así que alcanza) porque se hace pasar por tres usuarios
distintos en vez de abrir tres sesiones de Google.

## Cómo se publica un plan (004)

Las filas de `materia` / `correlativa` / `titulo` son el **borrador**: el admin las edita
y los alumnos no ven nada. Al publicar se guarda una **foto** (el plan entero en JSON) en
`plan_version`, y `plan.version_publicada` apunta a ella — eso es lo único que ve el alumno.

```sql
select public.publicar_plan('uade-ing-informatica', 'Arreglo de correlativas de 3° año');
-- devuelve el número de versión nueva

select public.revertir_plan('uade-ing-informatica', 2);   -- volver a la foto 2
```

`publicar_plan` se niega a publicar un plan estructuralmente roto: sin materias, con
materias sin nombre, con una correlativa que no apunte a un cuatrimestre anterior (lo cual
además hace **imposible** un ciclo), con optativas metidas en las correlativas, o con
títulos que apunten a un año que el plan no tiene. El resto de las reglas las hace cumplir
el editor con `validarPlan()`, y el arranque de la app descarta igual cualquier plan roto.

Ver el historial de un plan:

```sql
select version, publicado_at, nota, jsonb_array_length(data->'materias') as materias
  from public.plan_version where plan_id = 'uade-ing-informatica' order by version desc;
```

## El alta de un plan no necesita nada nuevo

Crear un plan pegando el listado del PDF (`#admin` → *+ Plan nuevo*) inserta el plan, sus materias y
sus correlativas en lote con las mismas políticas de escritura de la 002: no hay migración para
eso. La lectura del texto y el descarte de correlativas imposibles pasan en el navegador.

## Lo que NO está acá

- **La tabla `progreso`** (el avance del alumno: 1 fila JSON por usuario, RLS
  `user_id = auth.uid()`). Se creó a mano en jul-2026 y **no se toca**: ningún rol nuevo
  la alcanza, y el panel agregado del futuro no va a leerla — va a leer vistas agregadas.
- **La lista de cuentas.** `admins_de()` (008, corregida en la 030) devuelve el mail solo de quien YA está
  habilitado en esa universidad. No hay forma de listar ni de buscar el padrón de
  `auth.users` desde el cliente, y así queda.
