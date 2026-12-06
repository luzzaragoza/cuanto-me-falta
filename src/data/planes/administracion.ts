import type { PlanJSON } from '../json'

// UADE · Plan 424 (2024) · Licenciatura en Administración de Empresas.
// Cargado a mano desde el plan oficial (capturas que pasó Luz el 6-dic-2026), con los
// nombres cruzados contra el plan de estudios de uade.edu.ar. 4 años × 2 cuatrimestres.
// Títulos: Técnico Universitario a mitad de 3° (después del 1er cuatrimestre) y
// Licenciado al terminar 4°.
// Especiales: las que piden "cantidad de materias aprobadas 30" (Consultoría, Análisis
// Estratégico de Datos, Desarrollo Empresarial y el Trabajo Integrador Final).
export const administracion: PlanJSON = {
  id: 'uade-lic-administracion',
  universidad: 'uade',
  codigo: '424',
  anio: 2024,
  carrera: 'Lic. en Administración de Empresas',
  facultad: 'Ciencias Económicas',
  titulos: [
    { nombre: 'Técnico Universitario en Administración de Empresas', hastaAnio: 3, hastaCuatri: 1 },
    { nombre: 'Licenciado en Administración de Empresas', hastaAnio: 4 },
  ],
  materias: [
    // 1° año
    { cod: '1.1.083', nom: 'Administración Empresarial I', anio: 1, cuatri: 1 },
    { cod: '1.2.001', nom: 'Marketing', anio: 1, cuatri: 1 },
    { cod: '2.1.174', nom: 'Escritura y Oralidad', anio: 1, cuatri: 1 },
    { cod: '2.3.001', nom: 'Introducción al Derecho', anio: 1, cuatri: 1 },
    { cod: '3.1.038', nom: 'Matemática Empresarial I', anio: 1, cuatri: 1 },
    { cod: '1.1.084', nom: 'Administración Empresarial II', anio: 1, cuatri: 2 },
    { cod: '3.1.036', nom: 'Estadística Empresarial I', anio: 1, cuatri: 2 },
    { cod: '1.1.143', nom: 'Gestión de las Personas en las Organizaciones', anio: 1, cuatri: 2 },
    { cod: '1.3.001', nom: 'Contabilidad I', anio: 1, cuatri: 2 },
    { cod: '2.1.003', nom: 'Historia Económica Mundial', anio: 1, cuatri: 2 },
    // 2° año
    { cod: '1.4.001', nom: 'Microeconomía', anio: 2, cuatri: 1 },
    { cod: '3.1.039', nom: 'Matemática Empresarial II', anio: 2, cuatri: 1 },
    { cod: '1.2.080', nom: 'Plataformas y Negocios Web', anio: 2, cuatri: 1 },
    { cod: '2.3.114', nom: 'Derecho del Trabajo Individual', anio: 2, cuatri: 1 },
    { cod: '1.2.091', nom: 'Desarrollo Internacional de Negocios', anio: 2, cuatri: 1 },
    { cod: '2.3.002', nom: 'Obligaciones, Contratos y Sociedades', anio: 2, cuatri: 2 },
    { cod: '1.4.003', nom: 'Macroeconomía', anio: 2, cuatri: 2 },
    { cod: '3.1.037', nom: 'Estadística Empresarial II', anio: 2, cuatri: 2 },
    { cod: '1.1.144', nom: 'Diseño y Auditoría de Sistemas de Información', anio: 2, cuatri: 2 },
    { cod: '1.3.013', nom: 'Contabilidad Gerencial', anio: 2, cuatri: 2 },
    // 3° año
    { cod: 'OPT1', nom: 'Optativa I', anio: 3, cuatri: 1, opt: true },
    { cod: 'OPT2', nom: 'Optativa II', anio: 3, cuatri: 1, opt: true },
    { cod: '1.4.002', nom: 'Cálculo Financiero', anio: 3, cuatri: 1 },
    { cod: '1.3.076', nom: 'Sistemas de Costos', anio: 3, cuatri: 1 },
    { cod: '3.1.017', nom: 'Programación Operativa', anio: 3, cuatri: 1 },
    { cod: 'OPT3', nom: 'Optativa III', anio: 3, cuatri: 2, opt: true },
    { cod: '1.3.023', nom: 'Impuestos', anio: 3, cuatri: 2 },
    { cod: '1.1.011', nom: 'Gerencia de Operaciones', anio: 3, cuatri: 2 },
    { cod: '1.1.093', nom: 'Liderazgo y Negociación', anio: 3, cuatri: 2 },
    { cod: '1.4.021', nom: 'Finanzas Corporativas I', anio: 3, cuatri: 2 },
    // 4° año
    { cod: 'OPT4', nom: 'Optativa IV', anio: 4, cuatri: 1, opt: true },
    { cod: '1.1.087', nom: 'Dirección Estratégica', anio: 4, cuatri: 1 },
    { cod: '1.6.001', nom: 'Control de Gestión', anio: 4, cuatri: 1 },
    { cod: '1.6.002', nom: 'Nuevas Tendencias en Administración', anio: 4, cuatri: 1 },
    { cod: '1.1.146', nom: 'Consultoría', anio: 4, cuatri: 1, especial: true },
    { cod: 'OPT5', nom: 'Optativa V', anio: 4, cuatri: 2, opt: true },
    { cod: '1.6.003', nom: 'Análisis Estratégico de Datos', anio: 4, cuatri: 2, especial: true },
    { cod: '1.1.090', nom: 'Desarrollo Empresarial', anio: 4, cuatri: 2, especial: true },
    { cod: '1.6.004', nom: 'Simulaciones y Toma de Decisiones en Negocios', anio: 4, cuatri: 2 },
    { cod: '1.1.170', nom: 'Trabajo Integrador Final en Administración', anio: 4, cuatri: 2, especial: true },
    { cod: '2.4.216', nom: 'Examen de Inglés', anio: 4, cuatri: 2 },
  ],
  correlativas: [
    { cod: '1.1.084', requiere: '1.1.083' },
    { cod: '3.1.039', requiere: '3.1.038' },
    { cod: '2.3.114', requiere: '2.3.001' },
    { cod: '1.2.091', requiere: '1.2.001' },
    { cod: '2.3.002', requiere: '2.3.001' },
    { cod: '3.1.037', requiere: '3.1.036' },
    { cod: '1.1.144', requiere: '1.1.084' },
    { cod: '1.3.013', requiere: '1.3.001' },
    { cod: '1.4.002', requiere: '3.1.038' },
    { cod: '1.3.076', requiere: '1.3.001' },
    { cod: '1.3.023', requiere: '1.3.013' },
    { cod: '1.1.011', requiere: '1.1.084' },
    { cod: '1.1.093', requiere: '1.1.084' },
    { cod: '1.4.021', requiere: '1.4.002' },
    { cod: '1.1.087', requiere: '1.1.084' },
    { cod: '1.6.001', requiere: '1.3.076' },
    { cod: '1.6.002', requiere: '1.1.011' },
    { cod: '1.6.002', requiere: '1.1.084' },
    { cod: '1.1.090', requiere: '1.4.021' },
    { cod: '1.1.090', requiere: '1.3.076' },
    { cod: '1.6.004', requiere: '1.3.013' },
    { cod: '1.6.004', requiere: '1.1.087' },
  ],
}
