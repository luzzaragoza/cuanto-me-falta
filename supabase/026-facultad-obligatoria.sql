-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 026 · La facultad de un plan pasa a ser obligatoria                      │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Va DESPUÉS de deployar el código de la 025 (el alta que pide la facultad).
--
-- Es el paso "contraer" de la 025. Si se corre antes del deploy, "Cargar un plan" en
-- la administración falla: el alta vieja no manda `facultad_id`.
--
-- Si algún plan sigue sin facultad, para con un mensaje que dice cuál y no cambia nada.

begin;

do $$
declare
  v_sin text;
begin
  select string_agg(id, ', ' order by id) into v_sin from public.plan where facultad_id is null;
  if v_sin is not null then
    raise exception 'Estos planes no tienen facultad: %. Asignásela desde el editor y volvé a correr esto.', v_sin;
  end if;
end $$;

alter table public.plan alter column facultad_id set not null;

commit;

-- ── Verificación ──────────────────────────────────────────────────────────
-- Tiene que decir NO.
select is_nullable from information_schema.columns
 where table_schema = 'public' and table_name = 'plan' and column_name = 'facultad_id';
