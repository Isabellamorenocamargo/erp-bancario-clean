// DOMINIO 9 - GOBIERNO, SEGURIDAD, AUDITORÍA E INTEGRACIÓN TRANSVERSAL
import { ErrorDeNegocio } from './comun';

export type Rol =
  | 'CLIENTE' | 'ASESOR' | 'CAJERO' | 'ANALISTA_CREDITO' | 'GERENTE' | 'DIRECTOR_FINANCIERO'
  | 'OFICIAL_RIESGOS' | 'OFICIAL_SEGURIDAD' | 'AUDITOR' | 'ADMIN_TI';

export const NOMBRE_ROL: Record<Rol, string> = {
  CLIENTE: 'Cliente', ASESOR: 'Asesor comercial', CAJERO: 'Cajero / Operador', ANALISTA_CREDITO: 'Analista de crédito',
  GERENTE: 'Gerente de oficina', DIRECTOR_FINANCIERO: 'Director financiero', OFICIAL_RIESGOS: 'Oficial de riesgos',
  OFICIAL_SEGURIDAD: 'Oficial de seguridad', AUDITOR: 'Auditor interno', ADMIN_TI: 'Administrador de TI',
};

export interface Usuario {
  id: string;
  nombre: string;
  rol: Rol;
  ciudad: string;
  clienteId?: string;
  activo: boolean;
}

/** Matriz de permisos (control de acceso basado en roles). */
export const PERMISOS: Record<string, Rol[]> = {
  'clientes.registrar': ['ASESOR', 'GERENTE'],
  'clientes.expediente': ['ASESOR', 'GERENTE', 'CLIENTE'],
  'clientes.kyc': ['ASESOR', 'GERENTE', 'OFICIAL_RIESGOS'],
  'captacion.abrirCuenta': ['ASESOR', 'GERENTE', 'CLIENTE'],
  'captacion.depositar': ['CAJERO', 'GERENTE'],
  'captacion.retirar': ['CAJERO', 'GERENTE'],
  'captacion.cdt': ['ASESOR', 'GERENTE', 'CLIENTE'],
  'captacion.intereses': ['DIRECTOR_FINANCIERO', 'GERENTE'],
  'colocacion.solicitar': ['CLIENTE', 'ASESOR', 'GERENTE'],
  'colocacion.evaluar': ['ANALISTA_CREDITO', 'GERENTE'],
  'colocacion.aprobar': ['ANALISTA_CREDITO', 'GERENTE'],
  'colocacion.desembolsar': ['CAJERO', 'GERENTE'],
  'colocacion.pagarCuota': ['CLIENTE', 'CAJERO', 'GERENTE'],
  'riesgos.gestionar': ['OFICIAL_RIESGOS', 'GERENTE'],
  'financiera.presupuesto': ['DIRECTOR_FINANCIERO'],
  'operaciones.transferir': ['CLIENTE', 'CAJERO', 'GERENTE'],
  'operaciones.recaudo': ['CLIENTE', 'CAJERO', 'GERENTE'],
  'operaciones.conciliar': ['DIRECTOR_FINANCIERO', 'GERENTE', 'AUDITOR'],
  'operaciones.nomina': ['CLIENTE', 'GERENTE'],
  'gobierno.usuarios': ['OFICIAL_SEGURIDAD', 'ADMIN_TI'],
  'gobierno.respaldo': ['ADMIN_TI'],
};

export function tienePermiso(usuario: Usuario, accion: string): boolean {
  return usuario.activo && (PERMISOS[accion]?.includes(usuario.rol) ?? false);
}

export function autorizar(usuario: Usuario | null, accion: string): Usuario {
  if (!usuario) throw new ErrorDeNegocio('Debe iniciar sesión');
  if (!usuario.activo) throw new ErrorDeNegocio('Usuario inactivo');
  if (!tienePermiso(usuario, accion)) throw new ErrorDeNegocio(`Acceso denegado: el rol ${NOMBRE_ROL[usuario.rol]} no puede ejecutar "${accion}"`);
  return usuario;
}

export interface RegistroAuditoria {
  id: string;
  fecha: string;
  usuario: string;
  rol: string;
  accion: string;
  detalle: string;
  resultado: 'OK' | 'DENEGADO' | 'ERROR';
}

/** Evento de integración que viaja por el bus (equivalente a un mensaje de Kafka). */
export interface EventoIntegracion {
  id: string;
  topico: string;
  fecha: string;
  datos: Record<string, unknown>;
}
