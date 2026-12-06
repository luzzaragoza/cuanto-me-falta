-- ┌──────────────────────────────────────────────────────────────────────────┐
-- │ 024 · Tres carreras de Ciencias Económicas: Administración, Marketing y  │
-- │       Comercio Internacional (planes 424, 22224 y 1924, de 2024)         │
-- └──────────────────────────────────────────────────────────────────────────┘
--
-- Cómo correrlo: Supabase → SQL Editor → pegar TODO → Run. Idempotente.
-- Va ANTES de mergear el código que las suma al bundle.
--
-- Por qué antes: la app usa los planes del backend cuando difieren del bundle (ADR-11).
-- Si el código sale primero, quien abra la app ve las siete carreras, el refresco baja
-- las cuatro del backend y en la visita siguiente las nuevas desaparecen. Con la base
-- primero pasa lo contrario, que está bien: la app vieja ya las muestra desde el
-- backend, y cuando sale el código el bundle dice lo mismo y el caché se borra solo.
--
-- Qué hace:
--   1. Carga las tres carreras (las mismas filas que `seed-planes.sql`, generadas desde
--      `src/data/planes/*.ts` y validadas por `validarPlan()`).
--   2. Les publica la versión 1. Con SQL directo y no con `publicar_plan()` porque el
--      editor corre como `postgres` y `auth.uid()` es nulo (como hizo la 004).
-- No toca las cuatro carreras que ya están ni ningún dato de estudiantes.

begin;

-- ── Lic. en Administración de Empresas (424) · 41 materias · 22 correlativas
insert into public.plan (id, universidad_id, codigo, anio, carrera, estado, publicado_at, orden)
values ('uade-lic-administracion', 'uade', '424', 2024, 'Lic. en Administración de Empresas', 'publicado', now(), 4)
  on conflict (id) do update set
    universidad_id = excluded.universidad_id, codigo = excluded.codigo,
    anio = excluded.anio, carrera = excluded.carrera, orden = excluded.orden,
    estado = 'publicado', publicado_at = coalesce(public.plan.publicado_at, now());

delete from public.correlativa where plan_id = 'uade-lic-administracion';
delete from public.materia     where plan_id = 'uade-lic-administracion';
delete from public.titulo      where plan_id = 'uade-lic-administracion';

insert into public.materia (plan_id, cod, nom, anio, cuatri, opt, especial, orden) values
  ('uade-lic-administracion', '1.1.083', 'Administración Empresarial I', 1, 1, false, false, 0),
  ('uade-lic-administracion', '1.2.001', 'Marketing', 1, 1, false, false, 1),
  ('uade-lic-administracion', '2.1.174', 'Escritura y Oralidad', 1, 1, false, false, 2),
  ('uade-lic-administracion', '2.3.001', 'Introducción al Derecho', 1, 1, false, false, 3),
  ('uade-lic-administracion', '3.1.038', 'Matemática Empresarial I', 1, 1, false, false, 4),
  ('uade-lic-administracion', '1.1.084', 'Administración Empresarial II', 1, 2, false, false, 5),
  ('uade-lic-administracion', '3.1.036', 'Estadística Empresarial I', 1, 2, false, false, 6),
  ('uade-lic-administracion', '1.1.143', 'Gestión de las Personas en las Organizaciones', 1, 2, false, false, 7),
  ('uade-lic-administracion', '1.3.001', 'Contabilidad I', 1, 2, false, false, 8),
  ('uade-lic-administracion', '2.1.003', 'Historia Económica Mundial', 1, 2, false, false, 9),
  ('uade-lic-administracion', '1.4.001', 'Microeconomía', 2, 1, false, false, 10),
  ('uade-lic-administracion', '3.1.039', 'Matemática Empresarial II', 2, 1, false, false, 11),
  ('uade-lic-administracion', '1.2.080', 'Plataformas y Negocios Web', 2, 1, false, false, 12),
  ('uade-lic-administracion', '2.3.114', 'Derecho del Trabajo Individual', 2, 1, false, false, 13),
  ('uade-lic-administracion', '1.2.091', 'Desarrollo Internacional de Negocios', 2, 1, false, false, 14),
  ('uade-lic-administracion', '2.3.002', 'Obligaciones, Contratos y Sociedades', 2, 2, false, false, 15),
  ('uade-lic-administracion', '1.4.003', 'Macroeconomía', 2, 2, false, false, 16),
  ('uade-lic-administracion', '3.1.037', 'Estadística Empresarial II', 2, 2, false, false, 17),
  ('uade-lic-administracion', '1.1.144', 'Diseño y Auditoría de Sistemas de Información', 2, 2, false, false, 18),
  ('uade-lic-administracion', '1.3.013', 'Contabilidad Gerencial', 2, 2, false, false, 19),
  ('uade-lic-administracion', 'OPT1', 'Optativa I', 3, 1, true, false, 20),
  ('uade-lic-administracion', 'OPT2', 'Optativa II', 3, 1, true, false, 21),
  ('uade-lic-administracion', '1.4.002', 'Cálculo Financiero', 3, 1, false, false, 22),
  ('uade-lic-administracion', '1.3.076', 'Sistemas de Costos', 3, 1, false, false, 23),
  ('uade-lic-administracion', '3.1.017', 'Programación Operativa', 3, 1, false, false, 24),
  ('uade-lic-administracion', 'OPT3', 'Optativa III', 3, 2, true, false, 25),
  ('uade-lic-administracion', '1.3.023', 'Impuestos', 3, 2, false, false, 26),
  ('uade-lic-administracion', '1.1.011', 'Gerencia de Operaciones', 3, 2, false, false, 27),
  ('uade-lic-administracion', '1.1.093', 'Liderazgo y Negociación', 3, 2, false, false, 28),
  ('uade-lic-administracion', '1.4.021', 'Finanzas Corporativas I', 3, 2, false, false, 29),
  ('uade-lic-administracion', 'OPT4', 'Optativa IV', 4, 1, true, false, 30),
  ('uade-lic-administracion', '1.1.087', 'Dirección Estratégica', 4, 1, false, false, 31),
  ('uade-lic-administracion', '1.6.001', 'Control de Gestión', 4, 1, false, false, 32),
  ('uade-lic-administracion', '1.6.002', 'Nuevas Tendencias en Administración', 4, 1, false, false, 33),
  ('uade-lic-administracion', '1.1.146', 'Consultoría', 4, 1, false, true, 34),
  ('uade-lic-administracion', 'OPT5', 'Optativa V', 4, 2, true, false, 35),
  ('uade-lic-administracion', '1.6.003', 'Análisis Estratégico de Datos', 4, 2, false, true, 36),
  ('uade-lic-administracion', '1.1.090', 'Desarrollo Empresarial', 4, 2, false, true, 37),
  ('uade-lic-administracion', '1.6.004', 'Simulaciones y Toma de Decisiones en Negocios', 4, 2, false, false, 38),
  ('uade-lic-administracion', '1.1.170', 'Trabajo Integrador Final en Administración', 4, 2, false, true, 39),
  ('uade-lic-administracion', '2.4.216', 'Examen de Inglés', 4, 2, false, false, 40);

insert into public.correlativa (plan_id, cod, requiere, orden) values
  ('uade-lic-administracion', '1.1.084', '1.1.083', 0),
  ('uade-lic-administracion', '3.1.039', '3.1.038', 1),
  ('uade-lic-administracion', '2.3.114', '2.3.001', 2),
  ('uade-lic-administracion', '1.2.091', '1.2.001', 3),
  ('uade-lic-administracion', '2.3.002', '2.3.001', 4),
  ('uade-lic-administracion', '3.1.037', '3.1.036', 5),
  ('uade-lic-administracion', '1.1.144', '1.1.084', 6),
  ('uade-lic-administracion', '1.3.013', '1.3.001', 7),
  ('uade-lic-administracion', '1.4.002', '3.1.038', 8),
  ('uade-lic-administracion', '1.3.076', '1.3.001', 9),
  ('uade-lic-administracion', '1.3.023', '1.3.013', 10),
  ('uade-lic-administracion', '1.1.011', '1.1.084', 11),
  ('uade-lic-administracion', '1.1.093', '1.1.084', 12),
  ('uade-lic-administracion', '1.4.021', '1.4.002', 13),
  ('uade-lic-administracion', '1.1.087', '1.1.084', 14),
  ('uade-lic-administracion', '1.6.001', '1.3.076', 15),
  ('uade-lic-administracion', '1.6.002', '1.1.011', 16),
  ('uade-lic-administracion', '1.6.002', '1.1.084', 17),
  ('uade-lic-administracion', '1.1.090', '1.4.021', 18),
  ('uade-lic-administracion', '1.1.090', '1.3.076', 19),
  ('uade-lic-administracion', '1.6.004', '1.3.013', 20),
  ('uade-lic-administracion', '1.6.004', '1.1.087', 21);

insert into public.titulo (plan_id, nombre, hasta_anio, hasta_cuatri, orden) values
  ('uade-lic-administracion', 'Técnico Universitario en Administración de Empresas', 3, 1, 0),
  ('uade-lic-administracion', 'Licenciado en Administración de Empresas', 4, null, 1);

-- ── Lic. en Marketing (22224) · 41 materias · 26 correlativas
insert into public.plan (id, universidad_id, codigo, anio, carrera, estado, publicado_at, orden)
values ('uade-lic-marketing', 'uade', '22224', 2024, 'Lic. en Marketing', 'publicado', now(), 5)
  on conflict (id) do update set
    universidad_id = excluded.universidad_id, codigo = excluded.codigo,
    anio = excluded.anio, carrera = excluded.carrera, orden = excluded.orden,
    estado = 'publicado', publicado_at = coalesce(public.plan.publicado_at, now());

delete from public.correlativa where plan_id = 'uade-lic-marketing';
delete from public.materia     where plan_id = 'uade-lic-marketing';
delete from public.titulo      where plan_id = 'uade-lic-marketing';

insert into public.materia (plan_id, cod, nom, anio, cuatri, opt, especial, orden) values
  ('uade-lic-marketing', '1.1.083', 'Administración Empresarial I', 1, 1, false, false, 0),
  ('uade-lic-marketing', '1.2.001', 'Marketing', 1, 1, false, false, 1),
  ('uade-lic-marketing', '1.1.143', 'Gestión de las Personas en las Organizaciones', 1, 1, false, false, 2),
  ('uade-lic-marketing', '2.3.001', 'Introducción al Derecho', 1, 1, false, false, 3),
  ('uade-lic-marketing', '3.1.038', 'Matemática Empresarial I', 1, 1, false, false, 4),
  ('uade-lic-marketing', '1.1.084', 'Administración Empresarial II', 1, 2, false, false, 5),
  ('uade-lic-marketing', '3.1.036', 'Estadística Empresarial I', 1, 2, false, false, 6),
  ('uade-lic-marketing', '1.3.001', 'Contabilidad I', 1, 2, false, false, 7),
  ('uade-lic-marketing', '2.1.174', 'Escritura y Oralidad', 1, 2, false, false, 8),
  ('uade-lic-marketing', '2.1.003', 'Historia Económica Mundial', 1, 2, false, false, 9),
  ('uade-lic-marketing', 'OPT1', 'Optativa I', 2, 1, true, false, 10),
  ('uade-lic-marketing', '1.2.077', 'Comportamiento de Compra y Consumo', 2, 1, false, false, 11),
  ('uade-lic-marketing', '1.4.164', 'Introducción a la Economía', 2, 1, false, false, 12),
  ('uade-lic-marketing', '1.2.092', 'Investigación de Mercados', 2, 1, false, false, 13),
  ('uade-lic-marketing', '1.2.079', 'Publicidad y Promoción', 2, 1, false, false, 14),
  ('uade-lic-marketing', '1.3.013', 'Contabilidad Gerencial', 2, 2, false, false, 15),
  ('uade-lic-marketing', '1.2.082', 'Comunicación Multimedial', 2, 2, false, false, 16),
  ('uade-lic-marketing', '3.1.037', 'Estadística Empresarial II', 2, 2, false, false, 17),
  ('uade-lic-marketing', '1.6.005', 'Logística y Distribución', 2, 2, false, false, 18),
  ('uade-lic-marketing', '1.2.080', 'Plataformas y Negocios Web', 2, 2, false, false, 19),
  ('uade-lic-marketing', 'OPT2', 'Optativa II', 3, 1, true, false, 20),
  ('uade-lic-marketing', '2.3.002', 'Obligaciones, Contratos y Sociedades', 3, 1, false, false, 21),
  ('uade-lic-marketing', '1.2.093', 'Desarrollo e Innovación en Productos', 3, 1, false, false, 22),
  ('uade-lic-marketing', '1.2.094', 'Análisis de Datos de Mercado', 3, 1, false, false, 23),
  ('uade-lic-marketing', '1.3.076', 'Sistemas de Costos', 3, 1, false, false, 24),
  ('uade-lic-marketing', 'OPT3', 'Optativa III', 3, 2, true, false, 25),
  ('uade-lic-marketing', 'OPT4', 'Optativa IV', 3, 2, true, false, 26),
  ('uade-lic-marketing', '1.2.055', 'Marketing Estratégico', 3, 2, false, false, 27),
  ('uade-lic-marketing', '1.2.089', 'Inteligencia de Negocios y Analítica Digital', 3, 2, false, false, 28),
  ('uade-lic-marketing', '1.1.093', 'Liderazgo y Negociación', 3, 2, false, false, 29),
  ('uade-lic-marketing', '1.2.095', 'Dirección Estratégica de Ventas', 4, 1, false, false, 30),
  ('uade-lic-marketing', '1.4.138', 'Herramientas para Análisis Financiero', 4, 1, false, false, 31),
  ('uade-lic-marketing', '1.2.111', 'Estrategias de Precio', 4, 1, false, false, 32),
  ('uade-lic-marketing', '1.2.091', 'Desarrollo Internacional de Negocios', 4, 1, false, false, 33),
  ('uade-lic-marketing', '1.2.084', 'Análisis y Toma de Decisiones en Marketing', 4, 1, false, false, 34),
  ('uade-lic-marketing', 'OPT5', 'Optativa V', 4, 2, true, false, 35),
  ('uade-lic-marketing', '1.2.096', 'Estrategia de Servicios', 4, 2, false, false, 36),
  ('uade-lic-marketing', '1.1.146', 'Consultoría', 4, 2, false, true, 37),
  ('uade-lic-marketing', '1.2.086', 'Construcción y Gestión de Marcas', 4, 2, false, false, 38),
  ('uade-lic-marketing', '1.2.097', 'Trabajo Integrador Final en Marketing', 4, 2, false, true, 39),
  ('uade-lic-marketing', '2.4.216', 'Examen de Inglés', 4, 2, false, false, 40);

insert into public.correlativa (plan_id, cod, requiere, orden) values
  ('uade-lic-marketing', '1.1.084', '1.1.083', 0),
  ('uade-lic-marketing', '1.2.092', '1.2.001', 1),
  ('uade-lic-marketing', '1.2.079', '1.2.001', 2),
  ('uade-lic-marketing', '1.3.013', '1.3.001', 3),
  ('uade-lic-marketing', '1.2.082', '1.2.001', 4),
  ('uade-lic-marketing', '3.1.037', '3.1.036', 5),
  ('uade-lic-marketing', '1.6.005', '1.2.001', 6),
  ('uade-lic-marketing', '2.3.002', '2.3.001', 7),
  ('uade-lic-marketing', '1.2.093', '1.2.001', 8),
  ('uade-lic-marketing', '1.2.094', '3.1.037', 9),
  ('uade-lic-marketing', '1.2.094', '1.2.092', 10),
  ('uade-lic-marketing', '1.3.076', '1.3.001', 11),
  ('uade-lic-marketing', '1.2.055', '1.2.001', 12),
  ('uade-lic-marketing', '1.2.089', '1.2.080', 13),
  ('uade-lic-marketing', '1.1.093', '1.1.084', 14),
  ('uade-lic-marketing', '1.2.095', '1.2.001', 15),
  ('uade-lic-marketing', '1.4.138', '1.3.013', 16),
  ('uade-lic-marketing', '1.2.111', '1.2.001', 17),
  ('uade-lic-marketing', '1.2.111', '1.4.164', 18),
  ('uade-lic-marketing', '1.2.091', '1.2.001', 19),
  ('uade-lic-marketing', '1.2.084', '1.2.094', 20),
  ('uade-lic-marketing', '1.2.096', '1.2.001', 21),
  ('uade-lic-marketing', '1.2.086', '1.2.055', 22),
  ('uade-lic-marketing', '1.2.097', '1.2.055', 23),
  ('uade-lic-marketing', '1.2.097', '1.2.094', 24),
  ('uade-lic-marketing', '1.2.097', '1.2.111', 25);

insert into public.titulo (plan_id, nombre, hasta_anio, hasta_cuatri, orden) values
  ('uade-lic-marketing', 'Técnico Universitario en Marketing', 3, 1, 0),
  ('uade-lic-marketing', 'Licenciado en Marketing', 4, null, 1);

-- ── Lic. en Comercio Internacional (1924) · 41 materias · 26 correlativas
insert into public.plan (id, universidad_id, codigo, anio, carrera, estado, publicado_at, orden)
values ('uade-lic-comercio-internacional', 'uade', '1924', 2024, 'Lic. en Comercio Internacional', 'publicado', now(), 6)
  on conflict (id) do update set
    universidad_id = excluded.universidad_id, codigo = excluded.codigo,
    anio = excluded.anio, carrera = excluded.carrera, orden = excluded.orden,
    estado = 'publicado', publicado_at = coalesce(public.plan.publicado_at, now());

delete from public.correlativa where plan_id = 'uade-lic-comercio-internacional';
delete from public.materia     where plan_id = 'uade-lic-comercio-internacional';
delete from public.titulo      where plan_id = 'uade-lic-comercio-internacional';

insert into public.materia (plan_id, cod, nom, anio, cuatri, opt, especial, orden) values
  ('uade-lic-comercio-internacional', '3.1.038', 'Matemática Empresarial I', 1, 1, false, false, 0),
  ('uade-lic-comercio-internacional', '1.1.083', 'Administración Empresarial I', 1, 1, false, false, 1),
  ('uade-lic-comercio-internacional', '4.7.001', 'Introducción a los Negocios Internacionales', 1, 1, false, false, 2),
  ('uade-lic-comercio-internacional', '2.3.001', 'Introducción al Derecho', 1, 1, false, false, 3),
  ('uade-lic-comercio-internacional', '1.2.001', 'Marketing', 1, 1, false, false, 4),
  ('uade-lic-comercio-internacional', '1.3.001', 'Contabilidad I', 1, 2, false, false, 5),
  ('uade-lic-comercio-internacional', '1.2.015', 'Comercio Internacional I', 1, 2, false, false, 6),
  ('uade-lic-comercio-internacional', '3.1.036', 'Estadística Empresarial I', 1, 2, false, false, 7),
  ('uade-lic-comercio-internacional', '2.1.174', 'Escritura y Oralidad', 1, 2, false, false, 8),
  ('uade-lic-comercio-internacional', '4.7.002', 'Geografía Económica Mundial y Argentina', 1, 2, false, false, 9),
  ('uade-lic-comercio-internacional', '1.2.017', 'Logística Internacional I', 2, 1, false, false, 10),
  ('uade-lic-comercio-internacional', '1.2.016', 'Comercio Internacional II', 2, 1, false, false, 11),
  ('uade-lic-comercio-internacional', '1.4.001', 'Microeconomía', 2, 1, false, false, 12),
  ('uade-lic-comercio-internacional', '2.3.003', 'Obligaciones y Contratos', 2, 1, false, false, 13),
  ('uade-lic-comercio-internacional', '1.2.098', 'Investigación en Mercados Internacionales', 2, 1, false, false, 14),
  ('uade-lic-comercio-internacional', '1.2.019', 'Operativa del Comercio Internacional I', 2, 2, false, false, 15),
  ('uade-lic-comercio-internacional', '1.2.018', 'Logística Internacional II', 2, 2, false, false, 16),
  ('uade-lic-comercio-internacional', '1.4.003', 'Macroeconomía', 2, 2, false, false, 17),
  ('uade-lic-comercio-internacional', '1.2.029', 'Operativa Aduanera', 2, 2, false, false, 18),
  ('uade-lic-comercio-internacional', '1.3.013', 'Contabilidad Gerencial', 2, 2, false, false, 19),
  ('uade-lic-comercio-internacional', '4.7.022', 'Operativa del Comercio Internacional II', 3, 1, false, false, 20),
  ('uade-lic-comercio-internacional', '1.3.076', 'Sistemas de Costos', 3, 1, false, false, 21),
  ('uade-lic-comercio-internacional', '2.3.007', 'Derecho Internacional', 3, 1, false, false, 22),
  ('uade-lic-comercio-internacional', '1.2.064', 'Clasificación Arancelaria', 3, 1, false, false, 23),
  ('uade-lic-comercio-internacional', '1.2.041', 'Marketing Internacional', 3, 1, false, false, 24),
  ('uade-lic-comercio-internacional', 'OPT1', 'Optativa I', 3, 2, true, false, 25),
  ('uade-lic-comercio-internacional', 'OPT2', 'Optativa II', 3, 2, true, false, 26),
  ('uade-lic-comercio-internacional', 'OPT3', 'Optativa III', 3, 2, true, false, 27),
  ('uade-lic-comercio-internacional', '1.4.139', 'Economía Internacional', 3, 2, false, false, 28),
  ('uade-lic-comercio-internacional', '1.4.140', 'Matemática Financiera', 3, 2, false, false, 29),
  ('uade-lic-comercio-internacional', 'OPT4', 'Optativa IV', 4, 1, true, false, 30),
  ('uade-lic-comercio-internacional', '1.2.099', 'Integración y Cooperación Económica', 4, 1, false, false, 31),
  ('uade-lic-comercio-internacional', '4.7.006', 'Dirección Estratégica Internacional', 4, 1, false, false, 32),
  ('uade-lic-comercio-internacional', '1.2.100', 'Internacionalización de Servicios', 4, 1, false, false, 33),
  ('uade-lic-comercio-internacional', '1.4.021', 'Finanzas Corporativas I', 4, 1, false, false, 34),
  ('uade-lic-comercio-internacional', '1.6.006', 'Nuevas Tendencias en Negocios Internacionales', 4, 2, false, false, 35),
  ('uade-lic-comercio-internacional', '1.6.003', 'Análisis Estratégico de Datos', 4, 2, false, false, 36),
  ('uade-lic-comercio-internacional', '1.6.007', 'Sistemas de Gestión de Comercio Exterior', 4, 2, false, false, 37),
  ('uade-lic-comercio-internacional', '1.1.146', 'Consultoría', 4, 2, false, true, 38),
  ('uade-lic-comercio-internacional', '1.2.101', 'Trabajo Integrador Final en Comercio Internacional', 4, 2, false, true, 39),
  ('uade-lic-comercio-internacional', '2.4.216', 'Examen de Inglés', 4, 2, false, false, 40);

insert into public.correlativa (plan_id, cod, requiere, orden) values
  ('uade-lic-comercio-internacional', '1.2.016', '1.2.015', 0),
  ('uade-lic-comercio-internacional', '2.3.003', '2.3.001', 1),
  ('uade-lic-comercio-internacional', '1.2.098', '1.2.001', 2),
  ('uade-lic-comercio-internacional', '1.2.098', '3.1.036', 3),
  ('uade-lic-comercio-internacional', '1.2.019', '1.2.017', 4),
  ('uade-lic-comercio-internacional', '1.2.019', '1.2.016', 5),
  ('uade-lic-comercio-internacional', '1.2.018', '1.2.017', 6),
  ('uade-lic-comercio-internacional', '1.2.029', '1.2.017', 7),
  ('uade-lic-comercio-internacional', '1.2.029', '1.2.016', 8),
  ('uade-lic-comercio-internacional', '1.3.013', '1.3.001', 9),
  ('uade-lic-comercio-internacional', '4.7.022', '1.2.017', 10),
  ('uade-lic-comercio-internacional', '4.7.022', '1.2.016', 11),
  ('uade-lic-comercio-internacional', '1.3.076', '1.3.001', 12),
  ('uade-lic-comercio-internacional', '2.3.007', '2.3.003', 13),
  ('uade-lic-comercio-internacional', '1.2.064', '1.2.017', 14),
  ('uade-lic-comercio-internacional', '1.2.064', '1.2.015', 15),
  ('uade-lic-comercio-internacional', '1.2.041', '1.2.001', 16),
  ('uade-lic-comercio-internacional', '1.2.041', '1.2.098', 17),
  ('uade-lic-comercio-internacional', '1.4.139', '1.4.003', 18),
  ('uade-lic-comercio-internacional', '1.4.140', '3.1.038', 19),
  ('uade-lic-comercio-internacional', '4.7.006', '1.2.041', 20),
  ('uade-lic-comercio-internacional', '1.2.100', '1.2.098', 21),
  ('uade-lic-comercio-internacional', '1.4.021', '1.4.140', 22),
  ('uade-lic-comercio-internacional', '1.6.006', '4.7.006', 23),
  ('uade-lic-comercio-internacional', '1.6.007', '1.2.019', 24),
  ('uade-lic-comercio-internacional', '1.6.007', '4.7.022', 25);

insert into public.titulo (plan_id, nombre, hasta_anio, hasta_cuatri, orden) values
  ('uade-lic-comercio-internacional', 'Técnico Universitario en Comercio Internacional', 3, 1, 0),
  ('uade-lic-comercio-internacional', 'Licenciado en Comercio Internacional', 4, null, 1);

-- ── Publicar la versión 1 de las tres (solo si todavía no tienen ninguna) ──
insert into public.plan_version (plan_id, version, data, nota)
select p.id, 1, public.plan_json(p.id), 'Carga inicial (024, desde el repo)'
  from public.plan p
 where p.id in ('uade-lic-administracion', 'uade-lic-marketing', 'uade-lic-comercio-internacional')
   and not exists (select 1 from public.plan_version v where v.plan_id = p.id);

update public.plan p
   set version_publicada = 1,
       estado = 'publicado',
       publicado_at = coalesce(p.publicado_at, now())
 where p.id in ('uade-lic-administracion', 'uade-lic-marketing', 'uade-lic-comercio-internacional')
   and p.version_publicada is null;

commit;

-- ── Verificación: tienen que aparecer las siete, las tres nuevas con 41 materias ──
select id, carrera, version, jsonb_array_length(materias) as materias,
       jsonb_array_length(correlativas) as correlativas,
       jsonb_array_length(titulos) as titulos
  from public.plan_publicado
 order by orden, carrera;
