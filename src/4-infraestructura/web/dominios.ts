// Menú de la aplicación: los 9 dominios de la Arquitectura funcional del ERP (página 2 de la especificación).
export const DOMINIOS = [
  { id: 'captacion', numero: 1, titulo: 'Captación', componentes: ['Cuentas de ahorro', 'Cuentas corrientes', 'CDT', 'Intereses y saldos'], casos: 'UC-002 · UC-003 · UC-004 · UC-005' },
  { id: 'colocacion', numero: 2, titulo: 'Colocación', componentes: ['Créditos hipotecarios', 'Créditos vehiculares', 'Créditos educativos', 'Libre inversión'], casos: 'UC-006 · UC-007 · UC-008 · UC-009 · UC-011' },
  { id: 'clientes', numero: 3, titulo: 'Clientes (CRM)', componentes: ['Personas y empresas', 'KYC / vinculación', 'Expedientes digitales'], casos: 'UC-001' },
  { id: 'riesgos', numero: 4, titulo: 'Riesgos', componentes: ['Riesgo crediticio', 'Riesgo operacional', 'Fraude y AML'], casos: 'UC-013 · UC-014' },
  { id: 'financiera', numero: 5, titulo: 'Gestión financiera', componentes: ['Contabilidad', 'Tesorería', 'Presupuesto'], casos: 'UC-012' },
  { id: 'operaciones', numero: 6, titulo: 'Operaciones', componentes: ['Transacciones', 'Conciliaciones', 'Pagos y recaudos'], casos: 'UC-010' },
  { id: 'canales', numero: 7, titulo: 'Canales digitales', componentes: ['Web corporativa', 'App móvil', 'Portal empresarial'], casos: 'UC-020' },
  { id: 'analitica', numero: 8, titulo: 'BI y analítica', componentes: ['Data Lake / Warehouse', 'Dashboards', 'Modelos predictivos'], casos: 'UC-018' },
  { id: 'gobierno', numero: 9, titulo: 'Gobierno, seguridad, auditoría e integración', componentes: ['Identidades y accesos', 'Auditoría y trazabilidad', 'Integración (APIs y eventos)', 'Infraestructura y respaldo'], casos: 'UC-015 · UC-016 · UC-017 · UC-019' },
] as const;
