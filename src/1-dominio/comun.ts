// CAPA 1 - ENTIDADES: elementos comunes del dominio bancario.
// Esta capa no depende de React, del navegador ni de ninguna base de datos.

export class ErrorDeNegocio extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDeNegocio';
  }
}

export const CIUDADES = ['Barranquilla', 'Bogotá', 'Medellín', 'Cali', 'Cartagena'] as const;
export type Ciudad = (typeof CIUDADES)[number];

export type Canal = 'OFICINA' | 'WEB' | 'APP_MOVIL' | 'PORTAL_EMPRESARIAL' | 'SISTEMA';

export function generarId(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function redondear(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export function sumarDias(fechaISO: string, dias: number): string {
  const f = new Date(fechaISO);
  f.setDate(f.getDate() + dias);
  return f.toISOString();
}

export function sumarMeses(fechaISO: string, meses: number): string {
  const f = new Date(fechaISO);
  f.setMonth(f.getMonth() + meses);
  return f.toISOString();
}

/** Convierte una tasa efectiva anual en tasa mensual equivalente. */
export function tasaMensual(tasaEA: number): number {
  return Math.pow(1 + tasaEA, 1 / 12) - 1;
}

export function validarPositivo(valor: number, campo: string): void {
  if (!Number.isFinite(valor) || valor <= 0) throw new ErrorDeNegocio(`${campo} debe ser mayor que cero`);
}
