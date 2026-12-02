# ERP Bancario Integral Cloud – Prototipo (Problema 2)

Taller final – Diseño de Software 2026-30 · Universidad del Norte

Prototipo del ERP bancario diseñado en el Problema 1, construido con **Clean Architecture** y organizado según la
**Arquitectura funcional del ERP** (9 dominios) de la especificación.

- **Demo:** `https://isabellamorenocamargo.github.io/erp-bancario-clean/`
- **Rama:** `prototipo-erp-bancario`
- **Acceso de prueba:** se elige el usuario (actor), PIN `1234` y código MFA `000000`.

## Tecnologías

| Herramienta | Uso |
|---|---|
| React 19 + TypeScript | Interfaz (canales: backoffice, web corporativa, app móvil, portal empresarial) |
| Vite 6 | Compilación y servidor de desarrollo |
| Recharts | Dashboards de BI |
| Vitest | Pruebas de las reglas de negocio y casos de uso |
| GitHub Actions + GitHub Pages | Integración y despliegue continuo (CI/CD) |

## Arquitectura (Clean Architecture)

Las carpetas siguen las 4 capas del diagrama de Enterprise Architect. Las dependencias siempre apuntan hacia adentro:
la capa 1 no conoce a nadie, la 2 solo conoce a la 1, etc.

```
src/
├── 1-dominio/            CAPA 1 – Entidades y reglas de negocio (sin React, sin base de datos)
│   ├── captacion.ts      Cuenta, CDT, intereses
│   ├── colocacion.ts     Crédito, cuotas (sistema francés), evaluación, atribuciones
│   ├── clientes.ts       Cliente, KYC, expediente digital
│   ├── riesgos.ts        Alertas AML/fraude, incidentes, probabilidad de incumplimiento
│   ├── financiera.ts     PUC, asientos (partida doble), presupuesto
│   ├── operaciones.ts    Transacciones, convenios de recaudo, conciliación
│   ├── canales.ts        Canales digitales
│   ├── analitica.ts      Data Lake, regresión lineal
│   └── gobierno.ts       Roles, matriz de permisos, auditoría, eventos
├── 2-casos-de-uso/       CAPA 2 – Casos de uso UC-001 a UC-020 + puertos (interfaces)
├── 3-adaptadores/        CAPA 3 – Controladores (entrada), repositorios y gateways externos (salida)
└── 4-infraestructura/    CAPA 4 – React, almacenamiento, bus de eventos, raíz de composición
```

### Los 9 dominios funcionales

| # | Dominio | Componentes | Casos de uso | Dónde está |
|---|---|---|---|---|
| 1 | Captación | Cuentas de ahorro, Cuentas corrientes, CDT, Intereses y saldos | UC-002, 003, 004, 005 | `captacion.*` |
| 2 | Colocación | Créditos hipotecarios, vehiculares, educativos, Libre inversión | UC-006, 007, 008, 009, 011 | `colocacion.*` |
| 3 | Clientes (CRM) | Personas y empresas, KYC / vinculación, Expedientes digitales | UC-001 | `clientes.*` |
| 4 | Riesgos | Riesgo crediticio, Riesgo operacional, Fraude y AML | UC-013, 014 | `riesgos.*` |
| 5 | Gestión financiera | Contabilidad, Tesorería, Presupuesto | UC-012 | `financiera.*` |
| 6 | Operaciones | Transacciones, Conciliaciones, Pagos y recaudos | UC-010 | `operaciones.*` |
| 7 | Canales digitales | Web corporativa, App móvil, Portal empresarial | UC-020 | `canales.*` |
| 8 | BI y analítica | Data Lake / Warehouse, Dashboards, Modelos predictivos | UC-018 | `analitica.*` |
| 9 | Gobierno, seguridad, auditoría e integración | Identidades y accesos, Auditoría, Integración, Respaldo | UC-015, 016, 017, 019 | `gobierno.*` |

### Integración por eventos

Los módulos se comunican con un bus de eventos (en la nube sería Amazon MSK / Kafka):

- Toda transacción publica `operaciones.transaccion`.
- **Contabilidad** se suscribe y genera el asiento contable automáticamente.
- **Riesgos** se suscribe y revisa las reglas de AML y fraude.
- **BI** se suscribe a todos los tópicos y los guarda en el Data Lake.

### Equivalencia con la solución en AWS (Problema 1)

| Prototipo | Solución cloud |
|---|---|
| `AlmacenNavegador` (localStorage) | Amazon RDS PostgreSQL / DynamoDB |
| `BusEventosMemoria` | Amazon MSK (Kafka) |
| Controladores (`CATALOGO_APIS`) | API Gateway + microservicios en EKS |
| Login con PIN + MFA y matriz de permisos | Amazon Cognito + IAM |
| Bitácora de auditoría | CloudTrail / CloudWatch |
| Data Lake y Data Warehouse | S3 + Lake Formation, Redshift + QuickSight |
| Exportar / restaurar respaldo | AWS Backup |

Para pasar a la nube solo se reemplazan las clases de la capa 4 (y los gateways de la capa 3); las capas 1 y 2 no cambian.

## Usuarios de prueba (actores)

| Usuario | Rol | Qué puede hacer |
|---|---|---|
| Laura Gómez Barrios | Cliente personal | App móvil, transferir, pagar, solicitar crédito, CDT |
| Distribuciones del Caribe | Cliente corporativo | Portal empresarial, pago de nómina |
| Carlos Rojas | Asesor comercial | Registrar clientes, KYC, abrir cuentas, CDT |
| María Fernanda Díaz | Cajero / Operador | Depósitos, retiros, desembolsos, pagos |
| Andrés Herrera | Analista de crédito | Evaluar y aprobar créditos hasta $100 M |
| Patricia Molina | Gerente de oficina | Aprobar créditos de cualquier monto y supervisar |
| Jorge Castillo | Director financiero | Presupuesto, conciliación, intereses |
| Natalia Ruiz | Oficial de riesgos | Alertas AML/fraude, incidentes |
| Sebastián Ortiz | Oficial de seguridad | Usuarios y roles |
| Diana Vargas | Auditor interno | Auditoría y conciliaciones |
| Felipe Mendoza | Administrador de TI | Respaldo, restauración, simular paso del tiempo |

## Cómo ejecutarlo (Mac)

Requisitos: Node.js 20 o superior (`brew install node`).

```bash
npm install
npm run dev        # abre http://localhost:5173
npm test           # pruebas
npm run build      # genera la carpeta dist/
```

## Despliegue en GitHub Pages

1. Crear el repositorio en GitHub y subir el código en la rama `prototipo-erp-bancario`.
2. En el repositorio: **Settings → Pages → Source: GitHub Actions**.
3. Cada `git push` ejecuta `.github/workflows/deploy.yml` (pruebas + build + despliegue).
4. La URL queda en **Actions → Desplegar en GitHub Pages** (`https://<usuario>.github.io/<repositorio>/`).

### Comandos para subirlo (Terminal en Mac)

```bash
cd erp-bancario-clean
git init
git checkout -b prototipo-erp-bancario
git add .
git commit -m "Prototipo ERP bancario - Clean Architecture (9 dominios)"
git remote add origin https://github.com/<usuario>/<repositorio>.git
git push -u origin prototipo-erp-bancario
```
