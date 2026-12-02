// DOMINIO 6 - OPERACIONES: Transacciones, Conciliaciones, Pagos y recaudos
import { Canal, generarId, redondear } from './comun';

export type TipoTransaccion =
  | 'DEPOSITO' | 'RETIRO' | 'TRANSFERENCIA' | 'TRANSFERENCIA_ACH' | 'PAGO_CUOTA' | 'RECAUDO'
  | 'DESEMBOLSO' | 'CDT_APERTURA' | 'CDT_REDENCION' | 'INTERES';

export interface Transaccion {
  id: string;
  tipo: TipoTransaccion;
  valor: number;
  canal: Canal;
  cuentaOrigenId?: string;
  cuentaDestinoId?: string;
  clienteId?: string;
  descripcion: string;
  referenciaExterna?: string;
  fecha: string;
  usuario: string;
}

export function crearTransaccion(datos: Omit<Transaccion, 'id'>): Transaccion {
  return { id: generarId('TRX'), ...datos, valor: redondear(datos.valor) };
}

/** Convenios de recaudo (servicios públicos y otros) que el banco recibe en nombre de terceros. */
export const CONVENIOS = [
  { codigo: 'AIRE', nombre: 'Energía - Air-e' },
  { codigo: 'TRIPLEA', nombre: 'Acueducto - Triple A' },
  { codigo: 'GASES', nombre: 'Gas - Gases del Caribe' },
  { codigo: 'DIAN', nombre: 'Impuestos - DIAN' },
  { codigo: 'UNINORTE', nombre: 'Matrícula - Universidad del Norte' },
];

export interface ResultadoConciliacion {
  id: string;
  fecha: string;
  partidas: { concepto: string; saldoOperativo: number; saldoContable: number; diferencia: number }[];
  conciliado: boolean;
  usuario: string;
}

/** Conciliación: compara los saldos operativos (cuentas, CDT, cartera) con la contabilidad. */
export function conciliar(
  partidas: { concepto: string; saldoOperativo: number; saldoContable: number }[],
  fecha: string,
  usuario: string,
): ResultadoConciliacion {
  const p = partidas.map((x) => ({ ...x, diferencia: redondear(x.saldoOperativo - x.saldoContable) }));
  return { id: generarId('CON'), fecha, partidas: p, conciliado: p.every((x) => Math.abs(x.diferencia) < 1), usuario };
}
