// DOMINIO 4 - RIESGOS: Riesgo crediticio, Riesgo operacional, Fraude y AML
import { ErrorDeNegocio, generarId } from './comun';

export type TipoAlerta = 'AML' | 'FRAUDE' | 'CREDITICIO';

export interface AlertaRiesgo {
  id: string;
  tipo: TipoAlerta;
  descripcion: string;
  clienteId?: string;
  valor?: number;
  fecha: string;
  estado: 'ABIERTA' | 'CERRADA';
  gestion?: string;
}

export type Severidad = 'BAJA' | 'MEDIA' | 'ALTA';

export interface IncidenteOperacional {
  id: string;
  proceso: string;
  descripcion: string;
  severidad: Severidad;
  perdidaEstimada: number;
  fecha: string;
  estado: 'ABIERTO' | 'CERRADO';
}

/** Umbral de reporte de operaciones en efectivo / transferencias (SARLAFT). */
export const UMBRAL_AML = 10_000_000;

export function crearAlerta(tipo: TipoAlerta, descripcion: string, fecha: string, clienteId?: string, valor?: number): AlertaRiesgo {
  return { id: generarId('ALR'), tipo, descripcion, clienteId, valor, fecha, estado: 'ABIERTA' };
}

/** Reglas AML y de fraude que se revisan con cada transacción. */
export function revisarTransaccion(valor: number, saldoAntes: number, tipo: string): { tipo: TipoAlerta; descripcion: string }[] {
  const alertas: { tipo: TipoAlerta; descripcion: string }[] = [];
  if (valor >= UMBRAL_AML) alertas.push({ tipo: 'AML', descripcion: `Operación de ${tipo.toLowerCase()} igual o mayor a $10.000.000 (reporte UIAF)` });
  if (tipo !== 'DEPOSITO' && saldoAntes > 0 && valor >= 5_000_000 && valor / saldoAntes >= 0.8)
    alertas.push({ tipo: 'FRAUDE', descripcion: 'Movimiento atípico: se retira más del 80% del saldo en una sola operación' });
  return alertas;
}

export function cerrarAlerta(alerta: AlertaRiesgo, gestion: string): AlertaRiesgo {
  if (alerta.estado === 'CERRADA') throw new ErrorDeNegocio('La alerta ya está cerrada');
  if (!gestion.trim()) throw new ErrorDeNegocio('Debe escribir la gestión realizada');
  return { ...alerta, estado: 'CERRADA', gestion };
}

export function registrarIncidente(proceso: string, descripcion: string, severidad: Severidad, perdida: number, fecha: string): IncidenteOperacional {
  if (!proceso || !descripcion) throw new ErrorDeNegocio('Proceso y descripción son obligatorios');
  if (perdida < 0) throw new ErrorDeNegocio('La pérdida no puede ser negativa');
  return { id: generarId('INC'), proceso, descripcion, severidad, perdidaEstimada: perdida, fecha, estado: 'ABIERTO' };
}

/** Modelo predictivo sencillo: probabilidad de incumplimiento (PD) a partir del score (función logística). */
export function probabilidadIncumplimiento(score: number): number {
  return 1 / (1 + Math.exp((score - 600) / 50));
}
