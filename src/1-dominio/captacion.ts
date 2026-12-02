// DOMINIO 1 - CAPTACIÓN: Cuentas de ahorro, Cuentas corrientes, CDT, Intereses y saldos
import { Cliente, verificarPuedeOperar } from './clientes';
import { ErrorDeNegocio, generarId, redondear, sumarDias, tasaMensual, validarPositivo } from './comun';

export type TipoCuenta = 'AHORRO' | 'CORRIENTE';
export type EstadoCuenta = 'ACTIVA' | 'BLOQUEADA';

export interface Cuenta {
  id: string;
  numero: string;
  clienteId: string;
  tipo: TipoCuenta;
  saldo: number;
  tasaEA: number;
  cupoSobregiro: number;
  estado: EstadoCuenta;
  interesesPagados: number;
  fechaApertura: string;
}

export const TASA_CUENTA: Record<TipoCuenta, number> = { AHORRO: 0.03, CORRIENTE: 0.0 };
export const MINIMO_APERTURA: Record<TipoCuenta, number> = { AHORRO: 0, CORRIENTE: 100_000 };

export function abrirCuenta(cliente: Cliente, tipo: TipoCuenta, montoInicial: number, fecha: string): Cuenta {
  verificarPuedeOperar(cliente);
  if (montoInicial < MINIMO_APERTURA[tipo])
    throw new ErrorDeNegocio(`La cuenta ${tipo.toLowerCase()} requiere un depósito inicial mínimo de $${MINIMO_APERTURA[tipo].toLocaleString('es-CO')}`);
  const cupo = tipo === 'CORRIENTE' ? (cliente.tipo === 'EMPRESA' ? 5_000_000 : 1_000_000) : 0;
  return {
    id: generarId('CTA'),
    numero: (tipo === 'AHORRO' ? '10' : '20') + Math.floor(10_000_000 + Math.random() * 89_999_999),
    clienteId: cliente.id,
    tipo,
    saldo: montoInicial,
    tasaEA: TASA_CUENTA[tipo],
    cupoSobregiro: cupo,
    estado: 'ACTIVA',
    interesesPagados: 0,
    fechaApertura: fecha,
  };
}

function verificarActiva(cuenta: Cuenta) {
  if (cuenta.estado !== 'ACTIVA') throw new ErrorDeNegocio(`La cuenta ${cuenta.numero} está bloqueada`);
}

export function depositar(cuenta: Cuenta, valor: number): Cuenta {
  verificarActiva(cuenta);
  validarPositivo(valor, 'El valor del depósito');
  return { ...cuenta, saldo: redondear(cuenta.saldo + valor) };
}

/** Regla: no se puede retirar más del saldo + cupo de sobregiro (solo cuenta corriente). */
export function retirar(cuenta: Cuenta, valor: number): Cuenta {
  verificarActiva(cuenta);
  validarPositivo(valor, 'El valor del retiro');
  if (valor > cuenta.saldo + cuenta.cupoSobregiro) throw new ErrorDeNegocio(`Fondos insuficientes en la cuenta ${cuenta.numero}`);
  return { ...cuenta, saldo: redondear(cuenta.saldo - valor) };
}

export function disponible(cuenta: Cuenta): number {
  return cuenta.saldo + cuenta.cupoSobregiro;
}

/** Interés mensual de una cuenta de ahorros (tasa EA convertida a mensual). */
export function calcularInteresMensual(cuenta: Cuenta): number {
  if (cuenta.saldo <= 0 || cuenta.tasaEA === 0) return 0;
  return redondear(cuenta.saldo * tasaMensual(cuenta.tasaEA));
}

// ---------------- CDT ----------------
export type PlazoCDT = 90 | 180 | 360;
export const TASA_CDT: Record<PlazoCDT, number> = { 90: 0.09, 180: 0.1, 360: 0.11 };
export const MONTO_MINIMO_CDT = 1_000_000;

export interface CDT {
  id: string;
  numero: string;
  clienteId: string;
  monto: number;
  plazoDias: PlazoCDT;
  tasaEA: number;
  fechaApertura: string;
  fechaVencimiento: string;
  estado: 'VIGENTE' | 'REDIMIDO';
  interesPagado: number;
}

export function constituirCDT(cliente: Cliente, monto: number, plazo: PlazoCDT, fecha: string): CDT {
  verificarPuedeOperar(cliente);
  if (monto < MONTO_MINIMO_CDT) throw new ErrorDeNegocio('El monto mínimo de un CDT es $1.000.000');
  if (!TASA_CDT[plazo]) throw new ErrorDeNegocio('Plazo no permitido (90, 180 o 360 días)');
  return {
    id: generarId('CDT'),
    numero: 'CDT' + Math.floor(100000 + Math.random() * 899999),
    clienteId: cliente.id,
    monto,
    plazoDias: plazo,
    tasaEA: TASA_CDT[plazo],
    fechaApertura: fecha,
    fechaVencimiento: sumarDias(fecha, plazo),
    estado: 'VIGENTE',
    interesPagado: 0,
  };
}

export function interesCDT(monto: number, tasaEA: number, plazoDias: number): number {
  return redondear(monto * (Math.pow(1 + tasaEA, plazoDias / 360) - 1));
}

/** Regla: un CDT no se puede redimir antes de su vencimiento. */
export function redimirCDT(cdt: CDT, hoy: string): { cdt: CDT; interes: number; total: number } {
  if (cdt.estado !== 'VIGENTE') throw new ErrorDeNegocio('El CDT ya fue redimido');
  if (new Date(hoy) < new Date(cdt.fechaVencimiento))
    throw new ErrorDeNegocio('No se permite redimir un CDT antes de su fecha de vencimiento');
  const interes = interesCDT(cdt.monto, cdt.tasaEA, cdt.plazoDias);
  return { cdt: { ...cdt, estado: 'REDIMIDO', interesPagado: interes }, interes, total: cdt.monto + interes };
}
