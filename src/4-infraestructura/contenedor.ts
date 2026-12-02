// CAPA 4 - RAÍZ DE COMPOSICIÓN: aquí se "conectan" todas las capas (inyección de dependencias).
// Es el único lugar que conoce las implementaciones concretas.
import { AnaliticaCasosDeUso } from '../2-casos-de-uso/analitica.casos';
import { CanalesCasosDeUso } from '../2-casos-de-uso/canales.casos';
import { CaptacionCasosDeUso } from '../2-casos-de-uso/captacion.casos';
import { ClientesCasosDeUso } from '../2-casos-de-uso/clientes.casos';
import { ColocacionCasosDeUso } from '../2-casos-de-uso/colocacion.casos';
import { FinancieraCasosDeUso } from '../2-casos-de-uso/financiera.casos';
import { GobiernoCasosDeUso } from '../2-casos-de-uso/gobierno.casos';
import { OperacionesCasosDeUso } from '../2-casos-de-uso/operaciones.casos';
import { Contexto, Repositorios } from '../2-casos-de-uso/puertos';
import { RiesgosCasosDeUso } from '../2-casos-de-uso/riesgos.casos';
import {
  AnaliticaControlador, CanalesControlador, CaptacionControlador, ClientesControlador, ColocacionControlador,
  FinancieraControlador, GobiernoControlador, OperacionesControlador, RiesgosControlador,
} from '../3-adaptadores/controladores/controladores';
import { ACHSimulado, CentralRiesgoSimulada, ListaRestrictivaSimulada, NotificadorSimulado } from '../3-adaptadores/gateways/sistemasExternos';
import { RepositorioAlmacen } from '../3-adaptadores/repositorios/repositorioAlmacen';
import { AlmacenNavegador, almacenamientoDisponible } from './db/almacenNavegador';
import { BusEventosMemoria } from './eventos/busEventosMemoria';
import { cargarDatosIniciales } from './datosIniciales';
import { RelojSistema, RespaldoNavegador, SesionNavegador } from './servicios';

export function crearSistema(opciones: { persistente?: boolean; datosIniciales?: boolean } = {}) {
  const almacen = new AlmacenNavegador(opciones.persistente ?? almacenamientoDisponible('localStorage'));
  const r = <T extends { id: string }>(c: string) => new RepositorioAlmacen<T>(almacen, c);
  const repos: Repositorios = {
    clientes: r('clientes'), cuentas: r('cuentas'), cdts: r('cdts'), creditos: r('creditos'), transacciones: r('transacciones'),
    alertas: r('alertas'), incidentes: r('incidentes'), asientos: r('asientos'), presupuesto: r('presupuesto'),
    conciliaciones: r('conciliaciones'), usuarios: r('usuarios'), auditoria: r('auditoria'), eventos: r('eventos'),
    dataLake: r('dataLake'), notificaciones: r('notificaciones'),
  };
  const reloj = new RelojSistema(almacen);
  const sesion = new SesionNavegador(opciones.persistente ?? almacenamientoDisponible('sessionStorage'));
  const bus = new BusEventosMemoria(repos.eventos, reloj);

  const ctx: Contexto = {
    repos, bus, reloj, sesion,
    centralRiesgo: new CentralRiesgoSimulada(),
    listaRestrictiva: new ListaRestrictivaSimulada(),
    ach: new ACHSimulado(),
    notificador: new NotificadorSimulado(repos.notificaciones, reloj),
    respaldo: new RespaldoNavegador(almacen, () => { sesion.establecer(null); cargarDatosIniciales(sistema); }),
  };

  const uc = {
    captacion: new CaptacionCasosDeUso(ctx),
    colocacion: new ColocacionCasosDeUso(ctx),
    clientes: new ClientesCasosDeUso(ctx),
    riesgos: new RiesgosCasosDeUso(ctx),
    financiera: new FinancieraCasosDeUso(ctx),
    operaciones: new OperacionesCasosDeUso(ctx),
    canales: new CanalesCasosDeUso(ctx),
    analitica: new AnaliticaCasosDeUso(ctx),
    gobierno: new GobiernoCasosDeUso(ctx),
  };

  // Integración por eventos (arquitectura dirigida por eventos):
  bus.suscribir('operaciones.transaccion', (e) => uc.financiera.alRecibirTransaccion(e)); // Contabilidad automática
  bus.suscribir('operaciones.transaccion', (e) => uc.riesgos.alRecibirTransaccion(e)); // Fraude y AML
  bus.suscribir('*', (e) => uc.analitica.alRecibirEvento(e)); // Ingesta al Data Lake

  const api = {
    captacion: new CaptacionControlador(uc.captacion),
    colocacion: new ColocacionControlador(uc.colocacion),
    clientes: new ClientesControlador(uc.clientes),
    riesgos: new RiesgosControlador(uc.riesgos),
    financiera: new FinancieraControlador(uc.financiera),
    operaciones: new OperacionesControlador(uc.operaciones),
    canales: new CanalesControlador(uc.canales),
    analitica: new AnaliticaControlador(uc.analitica),
    gobierno: new GobiernoControlador(uc.gobierno),
  };

  const sistema = { api, ctx, almacen, reloj, bus };
  if ((opciones.datosIniciales ?? true) && almacen.estaVacio()) cargarDatosIniciales(sistema);
  return sistema;
}

export type Sistema = ReturnType<typeof crearSistema>;
