// DOMINIO 3 - CLIENTES (CRM): Personas y empresas, KYC / vinculación, Expedientes digitales
import { CIUDADES, Ciudad, ErrorDeNegocio, generarId } from './comun';

export type TipoCliente = 'PERSONA' | 'EMPRESA';
export type EstadoKYC = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
export type TipoDocumento = 'IDENTIDAD' | 'RUT' | 'CAMARA_COMERCIO' | 'CERTIFICADO_INGRESOS' | 'OTRO';

export interface DocumentoExpediente {
  id: string;
  tipo: TipoDocumento;
  nombreArchivo: string;
  fecha: string;
}

export interface Cliente {
  id: string;
  tipo: TipoCliente;
  documento: string;
  nombre: string;
  ciudad: Ciudad;
  email: string;
  ingresosMensuales: number;
  estadoKYC: EstadoKYC;
  motivoKYC?: string;
  expediente: DocumentoExpediente[];
  fechaVinculacion: string;
}

export interface DatosNuevoCliente {
  tipo: TipoCliente;
  documento: string;
  nombre: string;
  ciudad: Ciudad;
  email: string;
  ingresosMensuales: number;
}

export function crearCliente(datos: DatosNuevoCliente, fecha: string): Cliente {
  if (!datos.nombre || datos.nombre.trim().length < 3) throw new ErrorDeNegocio('El nombre es obligatorio');
  if (!/^\d{6,12}$/.test(datos.documento)) throw new ErrorDeNegocio('El documento debe tener entre 6 y 12 dígitos');
  if (!CIUDADES.includes(datos.ciudad)) throw new ErrorDeNegocio('El banco solo opera en 5 ciudades');
  if (!datos.email.includes('@')) throw new ErrorDeNegocio('Correo inválido');
  if (datos.ingresosMensuales < 0) throw new ErrorDeNegocio('Los ingresos no pueden ser negativos');
  return {
    id: generarId('CLI'),
    ...datos,
    nombre: datos.nombre.trim(),
    estadoKYC: 'PENDIENTE',
    expediente: [],
    fechaVinculacion: fecha,
  };
}

/** Documentos mínimos que exige el banco para vincular (KYC). */
export function documentosRequeridos(tipo: TipoCliente): TipoDocumento[] {
  return tipo === 'PERSONA' ? ['IDENTIDAD', 'CERTIFICADO_INGRESOS'] : ['RUT', 'CAMARA_COMERCIO'];
}

export function documentosFaltantes(cliente: Cliente): TipoDocumento[] {
  const tiene = new Set(cliente.expediente.map((d) => d.tipo));
  return documentosRequeridos(cliente.tipo).filter((t) => !tiene.has(t));
}

/** Regla KYC: expediente completo y no estar en listas restrictivas. */
export function evaluarKYC(cliente: Cliente, enListaRestrictiva: boolean): { estado: EstadoKYC; motivo: string } {
  if (enListaRestrictiva) return { estado: 'RECHAZADO', motivo: 'Cliente reportado en lista restrictiva (SARLAFT)' };
  const faltan = documentosFaltantes(cliente);
  if (faltan.length > 0) return { estado: 'PENDIENTE', motivo: `Faltan documentos: ${faltan.join(', ')}` };
  return { estado: 'APROBADO', motivo: 'Expediente completo y sin reportes' };
}

export function verificarPuedeOperar(cliente: Cliente): void {
  if (cliente.estadoKYC !== 'APROBADO')
    throw new ErrorDeNegocio(`El cliente ${cliente.nombre} no tiene el KYC aprobado`);
}
