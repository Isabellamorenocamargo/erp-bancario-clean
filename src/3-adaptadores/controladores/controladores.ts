// CAPA 3 - ADAPTADORES DE ENTRADA: un controlador por cada uno de los 9 dominios funcionales.
import { TipoCuenta, PlazoCDT } from '../../1-dominio/captacion';
import { DatosNuevoCliente, TipoDocumento } from '../../1-dominio/clientes';
import { TipoCredito } from '../../1-dominio/colocacion';
import { Canal } from '../../1-dominio/comun';
import { Rol } from '../../1-dominio/gobierno';
import { Severidad } from '../../1-dominio/riesgos';
import { AnaliticaCasosDeUso } from '../../2-casos-de-uso/analitica.casos';
import { CanalesCasosDeUso } from '../../2-casos-de-uso/canales.casos';
import { CaptacionCasosDeUso } from '../../2-casos-de-uso/captacion.casos';
import { ClientesCasosDeUso } from '../../2-casos-de-uso/clientes.casos';
import { ColocacionCasosDeUso } from '../../2-casos-de-uso/colocacion.casos';
import { FinancieraCasosDeUso } from '../../2-casos-de-uso/financiera.casos';
import { GobiernoCasosDeUso } from '../../2-casos-de-uso/gobierno.casos';
import { OperacionesCasosDeUso } from '../../2-casos-de-uso/operaciones.casos';
import { RiesgosCasosDeUso } from '../../2-casos-de-uso/riesgos.casos';
import { Ruta, aNumero, manejar } from './resultado';

const $ = (n: number) => '$' + Math.round(n).toLocaleString('es-CO');

// 1. CAPTACIÓN
export class CaptacionControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/captacion/cuentas', casoDeUso: 'UC-005' },
    { metodo: 'POST', ruta: '/api/captacion/cuentas', casoDeUso: 'UC-002 / UC-003' },
    { metodo: 'POST', ruta: '/api/captacion/cuentas/{id}/depositos', casoDeUso: 'Depósito' },
    { metodo: 'POST', ruta: '/api/captacion/cuentas/{id}/retiros', casoDeUso: 'Retiro' },
    { metodo: 'POST', ruta: '/api/captacion/cdt', casoDeUso: 'UC-004' },
    { metodo: 'POST', ruta: '/api/captacion/intereses/liquidar', casoDeUso: 'Intereses y saldos' },
  ];
  constructor(private uc: CaptacionCasosDeUso) {}
  cuentas = (clienteId?: string) => this.uc.cuentas(clienteId);
  cdts = (clienteId?: string) => this.uc.cdts(clienteId);
  movimientos = (cuentaId: string) => this.uc.movimientos(cuentaId);
  abrirCuenta = (clienteId: string, tipo: TipoCuenta, monto: string | number, canal: Canal) =>
    manejar(() => this.uc.abrirCuenta(clienteId, tipo, aNumero(monto), canal), (c) => `Cuenta ${c.numero} abierta`);
  depositar = (cuentaId: string, valor: string | number, canal: Canal = 'OFICINA') =>
    manejar(() => this.uc.depositar(cuentaId, aNumero(valor), canal), `Depósito de ${$(aNumero(valor))} realizado`);
  retirar = (cuentaId: string, valor: string | number, canal: Canal = 'OFICINA') =>
    manejar(() => this.uc.retirar(cuentaId, aNumero(valor), canal), `Retiro de ${$(aNumero(valor))} realizado`);
  constituirCDT = (clienteId: string, monto: string | number, plazo: PlazoCDT, cuentaOrigenId: string, canal: Canal) =>
    manejar(() => this.uc.constituirCDT(clienteId, aNumero(monto), plazo, cuentaOrigenId, canal), (c) => `${c.numero} constituido`);
  redimirCDT = (cdtId: string, cuentaId: string) => manejar(() => this.uc.redimirCDT(cdtId, cuentaId), 'CDT redimido y abonado a la cuenta');
  liquidarIntereses = () => manejar(() => this.uc.liquidarIntereses(), (r) => `Intereses liquidados: ${r.cuentas} cuentas, ${$(r.total)}`);
}

// 2. COLOCACIÓN
export class ColocacionControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/colocacion/simulador', casoDeUso: 'Simulador' },
    { metodo: 'POST', ruta: '/api/colocacion/creditos', casoDeUso: 'UC-006' },
    { metodo: 'PUT', ruta: '/api/colocacion/creditos/{id}/evaluacion', casoDeUso: 'UC-007' },
    { metodo: 'PUT', ruta: '/api/colocacion/creditos/{id}/aprobacion', casoDeUso: 'UC-007' },
    { metodo: 'POST', ruta: '/api/colocacion/creditos/{id}/desembolso', casoDeUso: 'UC-008' },
    { metodo: 'POST', ruta: '/api/colocacion/creditos/{id}/pagos', casoDeUso: 'UC-009' },
    { metodo: 'GET', ruta: '/api/colocacion/cartera', casoDeUso: 'UC-011' },
  ];
  constructor(private uc: ColocacionCasosDeUso) {}
  creditos = (clienteId?: string) => this.uc.listar(clienteId);
  productos = () => this.uc.productos();
  simular = (tipo: TipoCredito, monto: string | number, plazo: string | number) => manejar(() => this.uc.simular(tipo, aNumero(monto), aNumero(plazo)), '');
  solicitar = (clienteId: string, tipo: TipoCredito, monto: string | number, plazo: string | number, canal: Canal) =>
    manejar(() => this.uc.solicitar(clienteId, tipo, aNumero(monto), aNumero(plazo), canal), (c) => `Solicitud ${c.numero} radicada`);
  evaluar = (id: string) => manejar(() => this.uc.evaluar(id), (c) => `Resultado: ${c.estado} (score ${c.score}). ${c.observacion ?? ''}`);
  aprobar = (id: string) => manejar(() => this.uc.aprobar(id), 'Crédito aprobado');
  rechazar = (id: string, motivo: string) => manejar(() => this.uc.rechazar(id, motivo), 'Crédito rechazado');
  desembolsar = (id: string, cuentaId: string) => manejar(() => this.uc.desembolsar(id, cuentaId), 'Crédito desembolsado');
  pagarCuota = (id: string, cuentaId: string, canal: Canal = 'OFICINA') => manejar(() => this.uc.pagarCuota(id, cuentaId, canal), 'Cuota pagada');
  cartera = () => this.uc.cartera();
  cobrar = (id: string) => manejar(() => this.uc.enviarCobranza(id), 'Mensaje de cobranza enviado');
}

// 3. CLIENTES (CRM)
export class ClientesControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/clientes', casoDeUso: 'UC-001' },
    { metodo: 'POST', ruta: '/api/clientes', casoDeUso: 'UC-001' },
    { metodo: 'POST', ruta: '/api/clientes/{id}/expediente', casoDeUso: 'Expedientes digitales' },
    { metodo: 'PUT', ruta: '/api/clientes/{id}/kyc', casoDeUso: 'KYC / vinculación' },
  ];
  constructor(private uc: ClientesCasosDeUso) {}
  listar = () => this.uc.listar();
  faltantes = (id: string) => this.uc.faltantes(id);
  registrar = (d: Omit<DatosNuevoCliente, 'ingresosMensuales'> & { ingresosMensuales: string | number }) =>
    manejar(() => this.uc.registrar({ ...d, ingresosMensuales: aNumero(d.ingresosMensuales) }), (c) => `Cliente ${c.nombre} registrado (KYC pendiente)`);
  agregarDocumento = (id: string, tipo: TipoDocumento, archivo: string) => manejar(() => this.uc.agregarDocumento(id, tipo, archivo), 'Documento agregado al expediente');
  evaluarKYC = (id: string) => manejar(() => this.uc.evaluarKYC(id), (c) => `KYC ${c.estadoKYC}: ${c.motivoKYC}`);
}

// 4. RIESGOS
export class RiesgosControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/riesgos/clientes/{id}/perfil', casoDeUso: 'UC-013' },
    { metodo: 'GET', ruta: '/api/riesgos/alertas', casoDeUso: 'Fraude y AML' },
    { metodo: 'POST', ruta: '/api/riesgos/incidentes', casoDeUso: 'Riesgo operacional' },
    { metodo: 'GET', ruta: '/api/riesgos/informes/regulatorio', casoDeUso: 'UC-014' },
  ];
  constructor(private uc: RiesgosCasosDeUso) {}
  alertas = () => this.uc.alertas();
  incidentes = () => this.uc.incidentes();
  listaRestrictiva = () => this.uc.listaRestrictiva();
  perfil = (clienteId: string) => manejar(() => this.uc.perfilCrediticio(clienteId), '');
  cerrarAlerta = (id: string, gestion: string) => manejar(() => this.uc.cerrarAlerta(id, gestion), 'Alerta cerrada');
  registrarIncidente = (proceso: string, descripcion: string, severidad: Severidad, perdida: string | number) =>
    manejar(() => this.uc.registrarIncidente(proceso, descripcion, severidad, aNumero(perdida)), 'Incidente registrado');
  cerrarIncidente = (id: string) => manejar(() => this.uc.cerrarIncidente(id), 'Incidente cerrado');
  informeRegulatorio = () => this.uc.informeRegulatorio();
}

// 5. GESTIÓN FINANCIERA
export class FinancieraControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/financiera/asientos', casoDeUso: 'UC-012' },
    { metodo: 'GET', ruta: '/api/financiera/balance', casoDeUso: 'UC-012' },
    { metodo: 'GET', ruta: '/api/financiera/tesoreria', casoDeUso: 'Tesorería' },
    { metodo: 'POST', ruta: '/api/financiera/presupuesto', casoDeUso: 'Presupuesto' },
  ];
  constructor(private uc: FinancieraCasosDeUso) {}
  asientos = () => this.uc.asientos();
  balance = () => this.uc.balance();
  puc = () => this.uc.catalogoPUC();
  tesoreria = () => this.uc.tesoreria();
  presupuesto = () => this.uc.presupuesto();
  crearRubro = (rubro: string, cuenta: string, valor: string | number) => manejar(() => this.uc.crearRubro(rubro, cuenta, aNumero(valor)), 'Rubro agregado al presupuesto');
}

// 6. OPERACIONES
export class OperacionesControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/operaciones/transacciones', casoDeUso: 'Transacciones' },
    { metodo: 'POST', ruta: '/api/operaciones/transferencias', casoDeUso: 'Transacciones' },
    { metodo: 'POST', ruta: '/api/operaciones/recaudos', casoDeUso: 'UC-010' },
    { metodo: 'POST', ruta: '/api/operaciones/nomina', casoDeUso: 'Portal empresarial' },
    { metodo: 'POST', ruta: '/api/operaciones/conciliaciones', casoDeUso: 'Conciliaciones' },
  ];
  constructor(private uc: OperacionesCasosDeUso) {}
  transacciones = () => this.uc.transacciones();
  convenios = () => this.uc.convenios();
  conciliaciones = () => this.uc.conciliaciones();
  transferir = (origenId: string, destino: { numero?: string; banco?: string; cuentaExterna?: string }, valor: string | number, canal: Canal) =>
    manejar(() => this.uc.transferir(origenId, destino, aNumero(valor), canal), `Transferencia de ${$(aNumero(valor))} realizada`);
  pagarConvenio = (cuentaId: string, convenio: string, referencia: string, valor: string | number, canal: Canal) =>
    manejar(() => this.uc.pagarConvenio(cuentaId, convenio, referencia, aNumero(valor), canal), 'Pago realizado');
  pagarNomina = (cuentaId: string, pagos: { numeroCuenta: string; valor: string | number }[]) =>
    manejar(() => this.uc.pagarNomina(cuentaId, pagos.map((p) => ({ numeroCuenta: p.numeroCuenta, valor: aNumero(p.valor) }))), (t) => `Nómina pagada: ${t.length} transferencias`);
  conciliar = () => manejar(() => this.uc.conciliar(), (r) => (r.conciliado ? 'Conciliación OK: sin diferencias' : 'Conciliación con diferencias'));
}

// 7. CANALES DIGITALES
export class CanalesControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/canales', casoDeUso: 'UC-020' },
    { metodo: 'GET', ruta: '/api/canales/uso', casoDeUso: 'UC-020' },
    { metodo: 'GET', ruta: '/api/canales/notificaciones', casoDeUso: 'Notificaciones' },
  ];
  constructor(private uc: CanalesCasosDeUso) {}
  canales = () => this.uc.canales();
  uso = () => this.uc.usoPorCanal();
  notificaciones = (clienteId?: string) => this.uc.notificaciones(clienteId);
}

// 8. BI Y ANALÍTICA
export class AnaliticaControlador {
  static rutas: Ruta[] = [
    { metodo: 'GET', ruta: '/api/bi/kpis', casoDeUso: 'Dashboards' },
    { metodo: 'GET', ruta: '/api/bi/datawarehouse', casoDeUso: 'UC-018' },
    { metodo: 'GET', ruta: '/api/bi/datalake', casoDeUso: 'UC-018' },
    { metodo: 'GET', ruta: '/api/bi/modelos/riesgo-cartera', casoDeUso: 'Modelos predictivos' },
    { metodo: 'GET', ruta: '/api/bi/modelos/pronostico', casoDeUso: 'Modelos predictivos' },
  ];
  constructor(private uc: AnaliticaCasosDeUso) {}
  kpis = () => this.uc.kpis();
  dataWarehouse = () => this.uc.dataWarehouse();
  dataLake = () => this.uc.dataLake();
  riesgoCartera = () => this.uc.riesgoCartera();
  pronostico = (meses = 3) => this.uc.pronosticoCaptaciones(this.uc.historicoCaptaciones(), meses);
}

// 9. GOBIERNO, SEGURIDAD, AUDITORÍA E INTEGRACIÓN
export class GobiernoControlador {
  static rutas: Ruta[] = [
    { metodo: 'POST', ruta: '/api/auth/login', casoDeUso: 'UC-015' },
    { metodo: 'GET', ruta: '/api/gobierno/usuarios', casoDeUso: 'UC-015' },
    { metodo: 'GET', ruta: '/api/gobierno/auditoria', casoDeUso: 'UC-019' },
    { metodo: 'GET', ruta: '/api/gobierno/eventos', casoDeUso: 'Integración' },
    { metodo: 'POST', ruta: '/api/gobierno/respaldos', casoDeUso: 'UC-017' },
  ];
  constructor(private uc: GobiernoCasosDeUso) {}
  usuarios = () => this.uc.usuarios();
  usuarioActual = () => this.uc.usuarioActual();
  permisos = () => this.uc.matrizPermisos();
  iniciarSesion = (id: string, pin: string, mfa: string) => manejar(() => this.uc.iniciarSesion(id, pin, mfa), (u) => `Bienvenido(a), ${u.nombre}`);
  cerrarSesion = () => this.uc.cerrarSesion();
  cambiarEstado = (id: string) => manejar(() => this.uc.cambiarEstadoUsuario(id), (u) => `Usuario ${u.activo ? 'activado' : 'desactivado'}`);
  cambiarRol = (id: string, rol: Rol) => manejar(() => this.uc.cambiarRol(id, rol), 'Rol actualizado');
  auditoria = () => this.uc.auditoria();
  eventos = () => this.uc.eventos();
  exportar = () => manejar(() => this.uc.exportarRespaldo(), 'Respaldo generado');
  restaurar = (json: string) => manejar(() => this.uc.restaurarRespaldo(json), 'Respaldo restaurado');
  reiniciar = () => this.uc.reiniciarDatos();
  avanzarTiempo = (dias: number) => manejar(() => this.uc.avanzarTiempo(dias), `Se simuló el paso de ${dias} días`);
}

export const CATALOGO_APIS = [
  { dominio: '1. Captación', rutas: CaptacionControlador.rutas },
  { dominio: '2. Colocación', rutas: ColocacionControlador.rutas },
  { dominio: '3. Clientes (CRM)', rutas: ClientesControlador.rutas },
  { dominio: '4. Riesgos', rutas: RiesgosControlador.rutas },
  { dominio: '5. Gestión financiera', rutas: FinancieraControlador.rutas },
  { dominio: '6. Operaciones', rutas: OperacionesControlador.rutas },
  { dominio: '7. Canales digitales', rutas: CanalesControlador.rutas },
  { dominio: '8. BI y analítica', rutas: AnaliticaControlador.rutas },
  { dominio: '9. Gobierno, seguridad, auditoría e integración', rutas: GobiernoControlador.rutas },
];
