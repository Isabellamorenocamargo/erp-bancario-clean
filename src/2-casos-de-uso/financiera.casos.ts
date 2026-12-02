// Casos de uso del dominio 5 - GESTIÓN FINANCIERA. UC-012 Gestionar contabilidad bancaria
import {
  Asiento, Movimiento, PUC, balanceDePrueba, c, crearAsiento, crearRubro, cuentaPasivo, d, ejecucionPresupuesto, saldoCuentaContable,
} from '../1-dominio/financiera';
import { EventoIntegracion } from '../1-dominio/gobierno';
import { Transaccion } from '../1-dominio/operaciones';
import { CasoDeUsoBase } from './base';

type Tc = 'AHORRO' | 'CORRIENTE';

export class FinancieraCasosDeUso extends CasoDeUsoBase {
  asientos(): Asiento[] {
    return this.ctx.repos.asientos.listar().sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
  balance() {
    return balanceDePrueba(this.ctx.repos.asientos.listar());
  }
  catalogoPUC() {
    return PUC;
  }

  /** Contabilidad automática: cada transacción que llega por el bus genera su asiento (partida doble). */
  alRecibirTransaccion(evento: EventoIntegracion) {
    const t = evento.datos.transaccion as Transaccion;
    const o = cuentaPasivo((evento.datos.tipoCuentaOrigen as Tc) ?? 'AHORRO');
    const de = cuentaPasivo((evento.datos.tipoCuentaDestino as Tc) ?? 'AHORRO');
    const capital = Number(evento.datos.capital ?? 0);
    const interes = Number(evento.datos.interes ?? 0);
    const v = t.valor;
    const reglas: Record<string, Movimiento[]> = {
      DEPOSITO: [d('1105', v), c(de, v)],
      RETIRO: [d(o, v), c('1105', v)],
      TRANSFERENCIA: [d(o, v), c(de, v)],
      TRANSFERENCIA_ACH: [d(o, v), c('1105', v)],
      RECAUDO: [d(o, v), c('2815', v)],
      DESEMBOLSO: [d('1411', v), c(de, v)],
      PAGO_CUOTA: [d(o, v), c('1411', capital), c('4102', interes)],
      CDT_APERTURA: [d(o, v), c('2107', v)],
      CDT_REDENCION: [d('2107', capital), d('5102', interes), c(de, v)],
      INTERES: [d('5102', v), c(de, v)],
    };
    const movs = reglas[t.tipo];
    if (!movs) return;
    const asiento = crearAsiento(t.descripcion, t.id, movs, t.fecha);
    this.ctx.repos.asientos.guardar(asiento);
    this.ctx.bus.publicar('financiera.asiento', { asientoId: asiento.id, referencia: t.id });
  }

  /** Tesorería: posición de liquidez (caja) frente a las obligaciones con los clientes. */
  tesoreria() {
    const a = this.ctx.repos.asientos.listar();
    const caja = saldoCuentaContable(a, '1105');
    const depositos = saldoCuentaContable(a, '2105') + saldoCuentaContable(a, '2110');
    const cdts = saldoCuentaContable(a, '2107');
    const cartera = saldoCuentaContable(a, '1411');
    const trx = this.ctx.repos.transacciones.listar();
    const entradas = trx.filter((t) => t.tipo === 'DEPOSITO').reduce((s, t) => s + t.valor, 0);
    const salidas = trx.filter((t) => ['RETIRO', 'TRANSFERENCIA_ACH'].includes(t.tipo)).reduce((s, t) => s + t.valor, 0);
    return { caja, depositos, cdts, cartera, entradas, salidas, indiceLiquidez: depositos + cdts > 0 ? caja / (depositos + cdts) : 0 };
  }

  presupuesto() {
    const a = this.ctx.repos.asientos.listar();
    return this.ctx.repos.presupuesto.listar().map((r) => ejecucionPresupuesto(r, a));
  }

  crearRubro(rubro: string, cuentaPUC: string, valorAnual: number) {
    return this.ejecutar('financiera.presupuesto', `Presupuesto: rubro ${rubro}`, () => {
      const r = crearRubro(rubro, cuentaPUC, valorAnual);
      this.ctx.repos.presupuesto.guardar(r);
      return r;
    });
  }
}
