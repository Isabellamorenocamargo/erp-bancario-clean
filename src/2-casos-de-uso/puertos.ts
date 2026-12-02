// CAPA 2 - CASOS DE USO: puertos (interfaces). Los casos de uso solo conocen estas interfaces;
// la capa 3 (adaptadores) y la capa 4 (infraestructura) son las que las implementan.
import { RegistroDataLake } from '../1-dominio/analitica';
import { CDT, Cuenta } from '../1-dominio/captacion';
import { Cliente } from '../1-dominio/clientes';
import { Credito } from '../1-dominio/colocacion';
import { Asiento, RubroPresupuesto } from '../1-dominio/financiera';
import { EventoIntegracion, RegistroAuditoria, Usuario } from '../1-dominio/gobierno';
import { ResultadoConciliacion, Transaccion } from '../1-dominio/operaciones';
import { AlertaRiesgo, IncidenteOperacional } from '../1-dominio/riesgos';

export interface Repositorio<T extends { id: string }> {
  listar(): T[];
  obtener(id: string): T | undefined;
  guardar(entidad: T): void;
}

export interface Notificacion {
  id: string;
  clienteId: string;
  canal: 'SMS' | 'CORREO';
  mensaje: string;
  fecha: string;
}

export interface Repositorios {
  clientes: Repositorio<Cliente>;
  cuentas: Repositorio<Cuenta>;
  cdts: Repositorio<CDT>;
  creditos: Repositorio<Credito>;
  transacciones: Repositorio<Transaccion>;
  alertas: Repositorio<AlertaRiesgo>;
  incidentes: Repositorio<IncidenteOperacional>;
  asientos: Repositorio<Asiento>;
  presupuesto: Repositorio<RubroPresupuesto>;
  conciliaciones: Repositorio<ResultadoConciliacion>;
  usuarios: Repositorio<Usuario>;
  auditoria: Repositorio<RegistroAuditoria>;
  eventos: Repositorio<EventoIntegracion>;
  dataLake: Repositorio<RegistroDataLake>;
  notificaciones: Repositorio<Notificacion>;
}

/** Bus de eventos transaccionales (en la nube sería Amazon MSK / Kafka). */
export interface BusEventos {
  publicar(topico: string, datos: Record<string, unknown>): void;
  suscribir(topico: string, manejador: (evento: EventoIntegracion) => void): void;
}

export interface Reloj {
  ahora(): string;
  avanzarDias(dias: number): void;
}

export interface Sesion {
  usuarioActual(): Usuario | null;
  establecer(usuario: Usuario | null): void;
}

/** Gateways a sistemas externos (adaptadores de salida). */
export interface CentralRiesgoGateway {
  consultarScore(documento: string): number;
}
export interface ListaRestrictivaGateway {
  estaReportado(documento: string): boolean;
  listar(): { documento: string; nombre: string; motivo: string }[];
}
export interface ACHGateway {
  enviarTransferencia(banco: string, cuenta: string, valor: number): { aprobada: boolean; referencia: string };
}
export interface Notificador {
  enviar(clienteId: string, mensaje: string): void;
}
export interface Respaldo {
  exportar(): string;
  importar(contenido: string): void;
  reiniciar(): void;
}

export interface Contexto {
  repos: Repositorios;
  bus: BusEventos;
  reloj: Reloj;
  sesion: Sesion;
  centralRiesgo: CentralRiesgoGateway;
  listaRestrictiva: ListaRestrictivaGateway;
  ach: ACHGateway;
  notificador: Notificador;
  respaldo: Respaldo;
}
