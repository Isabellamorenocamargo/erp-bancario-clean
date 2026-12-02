# Verificación del prototipo contra la especificación

## Arquitectura funcional del ERP (9 dominios)

Cada dominio es una opción del menú y cada componente es una pestaña dentro de esa pantalla.

| # | Dominio | Componentes (pestañas) | Casos de uso |
|---|---|---|---|
| 1 | Captación | Cuentas de ahorro · Cuentas corrientes · CDT · Intereses y saldos | UC-002, UC-003, UC-004, UC-005 |
| 2 | Colocación | Créditos hipotecarios · Créditos vehiculares · Créditos educativos · Libre inversión | UC-006, UC-007, UC-008, UC-009, UC-011 |
| 3 | Clientes (CRM) | Personas y empresas · KYC / vinculación · Expedientes digitales | UC-001 |
| 4 | Riesgos | Riesgo crediticio · Riesgo operacional · Fraude y AML | UC-013, UC-014 |
| 5 | Gestión financiera | Contabilidad · Tesorería · Presupuesto | UC-012 |
| 6 | Operaciones | Transacciones · Conciliaciones · Pagos y recaudos | UC-010 |
| 7 | Canales digitales | Web corporativa · App móvil · Portal empresarial | UC-020 |
| 8 | BI y analítica | Data Lake / Warehouse · Dashboards · Modelos predictivos | UC-018 |
| 9 | Gobierno, seguridad, auditoría e integración | Identidades y accesos · Auditoría y trazabilidad · Integración (APIs y eventos) · Infraestructura y respaldo | UC-015, UC-016, UC-017, UC-019 |

## Guion de prueba (10 minutos)

Ingreso: elegir usuario, PIN `1234`, código MFA `000000`.

1. **Analista de crédito (Andrés Herrera)** → 2. Colocación → Créditos vehiculares → *Evaluar* la solicitud de Sofía (consulta central de riesgo) → *Aprobar* el crédito de $140 M: el sistema lo rechaza por atribución (máx. $100 M).
2. **Gerente (Patricia Molina)** → aprueba ese mismo crédito.
3. **Cajero (María Fernanda Díaz)** → intenta *Aprobar* un crédito educativo → "Acceso denegado" (seguridad por rol). Luego *Desembolsar* el crédito aprobado.
4. **Cliente (Laura Gómez)** → 7. Canales digitales → App móvil → Transferir / Pagar un servicio.
5. **Director financiero (Jorge Castillo)** → 5. Gestión financiera → Contabilidad: balance de prueba cuadrado; 6. Operaciones → Conciliaciones → *Ejecutar*: sin diferencias.
6. **Oficial de riesgos (Natalia Ruiz)** → 4. Riesgos → Fraude y AML: alertas generadas automáticamente por operaciones ≥ $10 M.
7. **Auditor (Diana Vargas)** → 9. Gobierno → Auditoría y trazabilidad: aparecen todas las acciones anteriores, incluidos los intentos denegados.
8. **Administrador de TI (Felipe Mendoza)** → 9. Gobierno → Infraestructura y respaldo → *Simular +30 días* y *Descargar respaldo*.

## Verificación automática

`npm test` ejecuta 10 pruebas sobre las reglas de negocio y los casos de uso
(partida doble, conciliación, permisos por rol, atribuciones, CDT, KYC, pronóstico).
