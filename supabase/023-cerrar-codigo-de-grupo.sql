-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 023 · Se cierra la puerta vieja: ya no se entra a un grupo con su código │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Va DESPUÉS de deployar el código que arma los grupos con invitaciones (021). Antes,
-- el botón "Unirme" de la app vieja daría error.
--
-- Es el paso "contraer" de la 021 (ver el README: expandir → contraer). Desde la 021
-- a un grupo se entra solo invitado por un amigo que ya está adentro; los códigos y
-- links de grupo que hayan circulado dejan de andar acá.
--
-- La columna `grupo.codigo` se queda: `crear_grupo()` la sigue llenando y no molesta.
-- Borrarla obligaría a cambiar `crear_grupo()` y lo que devuelve, sin ganar nada.

revoke execute on function public.unirse_grupo(text, text) from public, anon, authenticated;

comment on function public.unirse_grupo(text, text) is
  'Sin uso desde la 023: a un grupo se entra invitado por un amigo (021).';
