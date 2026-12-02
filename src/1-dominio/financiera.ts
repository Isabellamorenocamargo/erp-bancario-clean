// DOMINIO 5 - GESTIÓN FINANCIERA: Contabilidad, Tesorería, Presupuesto
import { ErrorDeNegocio, generarId, redondear } from './comun';

/** Plan Único de Cuentas (PUC) simplificado del banco. */
export const PUC: Record<string, { nombre: string; naturaleza: 'DEBITO' | 'CREDITO' }> = {
  '1105': { nombre: 'Caja y bancos', naturaleza: 'DEBITO' },
  '1411': { nombre: 'Cartera de créditos', naturaleza: 'DEBITO' },
  '2105': { nombre: 'Depósitos de ahorro', naturaleza: 'CREDITO' },
  '2110': { nombre: 'Cuentas corrientes', naturaleza: 'CREDITO' },
  '2107': { nombre: 'Certificados de depósito (CDT)', naturaleza: 'CREDITO' },
  '2815': { nombre: 'Recaudos por pagar a convenios', naturaleza: 'CREDITO' },
  '3105': { nombre: 'Capital del banco', naturaleza: 'CREDITO' },
  '4102': { nombre: 'Ingresos por intereses', naturaleza: 'CREDITO' },
  '5102': { nombre: 'Gastos por intereses', naturaleza: 'DEBITO' },
};

export interface Movimiento {
  cuenta: string;
  debito: number;
  credito: number;
}

export interface Asiento {
  id: string;
  fecha: string;
  descripcion: string;
  referencia: string;
  movimientos: Movimiento[];
}

/** Regla de partida doble: la suma de débitos debe ser igual a la suma de créditos. */
export function crearAsiento(descripcion: string, referencia: string, movimientos: Movimiento[], fecha: string): Asiento {
  const deb = redondear(movimientos.reduce((s, m) => s + m.debito, 0));
  const cre = redondear(movimientos.reduce((s, m) => s + m.credito, 0));
  if (deb !== cre) throw new ErrorDeNegocio(`Asiento descuadrado: débitos ${deb} ≠ créditos ${cre}`);
  if (movimientos.some((m) => !PUC[m.cuenta])) throw new ErrorDeNegocio('Cuenta contable inexistente');
  return { id: generarId('AST'), fecha, descripcion, referencia, movimientos };
}

export const d = (cuenta: string, valor: number): Movimiento => ({ cuenta, debito: redondear(valor), credito: 0 });
export const c = (cuenta: string, valor: number): Movimiento => ({ cuenta, debito: 0, credito: redondear(valor) });

export const cuentaPasivo = (tipoCuenta: 'AHORRO' | 'CORRIENTE') => (tipoCuenta === 'AHORRO' ? '2105' : '2110');

export interface SaldoContable {
  cuenta: string;
  nombre: string;
  debitos: number;
  creditos: number;
  saldo: number;
}

/** Balance de prueba: saldo de cada cuenta según su naturaleza. */
export function balanceDePrueba(asientos: Asiento[]): SaldoContable[] {
  const mapa = new Map<string, SaldoContable>();
  for (const a of asientos)
    for (const m of a.movimientos) {
      const s = mapa.get(m.cuenta) ?? { cuenta: m.cuenta, nombre: PUC[m.cuenta].nombre, debitos: 0, creditos: 0, saldo: 0 };
      s.debitos = redondear(s.debitos + m.debito);
      s.creditos = redondear(s.creditos + m.credito);
      s.saldo = PUC[m.cuenta].naturaleza === 'DEBITO' ? redondear(s.debitos - s.creditos) : redondear(s.creditos - s.debitos);
      mapa.set(m.cuenta, s);
    }
  return [...mapa.values()].sort((a, b) => a.cuenta.localeCompare(b.cuenta));
}

export function saldoCuentaContable(asientos: Asiento[], cuenta: string): number {
  return balanceDePrueba(asientos).find((s) => s.cuenta === cuenta)?.saldo ?? 0;
}

// ---------- Presupuesto ----------
export interface RubroPresupuesto {
  id: string;
  rubro: string;
  cuentaPUC: string;
  valorAnual: number;
}

export function crearRubro(rubro: string, cuentaPUC: string, valorAnual: number): RubroPresupuesto {
  if (!PUC[cuentaPUC]) throw new ErrorDeNegocio('Cuenta PUC no válida');
  if (valorAnual <= 0) throw new ErrorDeNegocio('El valor presupuestado debe ser mayor que cero');
  return { id: generarId('PRE'), rubro, cuentaPUC, valorAnual };
}

export function ejecucionPresupuesto(rubro: RubroPresupuesto, asientos: Asiento[]) {
  const ejecutado = Math.abs(saldoCuentaContable(asientos, rubro.cuentaPUC));
  return { ...rubro, ejecutado, porcentaje: rubro.valorAnual ? (ejecutado / rubro.valorAnual) * 100 : 0 };
}
