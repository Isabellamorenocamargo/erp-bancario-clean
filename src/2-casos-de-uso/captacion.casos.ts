// Casos de uso del dominio 1 - CAPTACIÓN. UC-002, UC-003, UC-004, UC-005
import { CDT, Cuenta, PlazoCDT, TipoCuenta, abrirCuenta, calcularInteresMensual, constituirCDT, depositar, redimirCDT, retirar } from '../1-dominio/captacion';
import { Canal, ErrorDeNegocio } from '../1-dominio/comun';
import { Transaccion } from '../1-dominio/operaciones';
import { CasoDeUsoBase } from './base';

export class CaptacionCasosDeUso extends CasoDeUsoBase {
  cuentas(clienteId?: string): Cuenta[] {
    const t = this.ctx.repos.cuentas.listar();
    return clienteId ? t.filter((c) => c.clienteId === clienteId) : t;
  }

  cdts(clienteId?: string): CDT[] {
    const t = this.ctx.repos.cdts.listar();
    return clienteId ? t.filter((c) => c.clienteId === clienteId) : t;
  }

  buscarPorNumero(numero: string): Cuenta | undefined {
    return this.ctx.repos.cuentas.listar().find((c) => c.numero === numero);
  }

  /** UC-002 Abrir cuenta de ahorro / UC-003 Abrir cuenta corriente */
  abrirCuenta(clienteId: string, tipo: TipoCuenta, montoInicial: number, canal: Canal): Cuenta {
    const uc = tipo === 'AHORRO' ? 'UC-002' : 'UC-003';
    return this.ejecutar('captacion.abrirCuenta', `${uc} Abrir cuenta ${tipo.toLowerCase()}`, () => {
      const cliente = this.obtener(this.ctx.repos.clientes, clienteId, 'Cliente');
      const cuenta = abrirCuenta(cliente, tipo, montoInicial, this.ahora());
      this.ctx.repos.cuentas.guardar(cuenta);
      if (montoInicial > 0)
        this.registrarTransaccion({ tipo: 'DEPOSITO', valor: montoInicial, canal, cuentaDestinoId: cuenta.id, clienteId, descripcion: `Depósito de apertura ${cuenta.numero}` }, { tipoCuentaDestino: tipo });
      this.ctx.bus.publicar('captacion.cuentaAbierta', { cuentaId: cuenta.id, tipo, clienteId });
      this.ctx.notificador.enviar(clienteId, `Se abrió su cuenta ${tipo.toLowerCase()} N° ${cuenta.numero}`);
      return cuenta;
    });
  }

  depositar(cuentaId: string, valor: number, canal: Canal): Transaccion {
    return this.ejecutar('captacion.depositar', `Depósito de $${valor.toLocaleString('es-CO')}`, () => {
      const cuenta = this.obtener(this.ctx.repos.cuentas, cuentaId, 'Cuenta');
      this.ctx.repos.cuentas.guardar(depositar(cuenta, valor));
      return this.registrarTransaccion({ tipo: 'DEPOSITO', valor, canal, cuentaDestinoId: cuentaId, clienteId: cuenta.clienteId, descripcion: `Depósito en efectivo a ${cuenta.numero}` }, { tipoCuentaDestino: cuenta.tipo }, cuenta.saldo);
    });
  }

  retirar(cuentaId: string, valor: number, canal: Canal): Transaccion {
    return this.ejecutar('captacion.retirar', `Retiro de $${valor.toLocaleString('es-CO')}`, () => {
      const cuenta = this.obtener(this.ctx.repos.cuentas, cuentaId, 'Cuenta');
      this.ctx.repos.cuentas.guardar(retirar(cuenta, valor));
      return this.registrarTransaccion({ tipo: 'RETIRO', valor, canal, cuentaOrigenId: cuentaId, clienteId: cuenta.clienteId, descripcion: `Retiro en efectivo de ${cuenta.numero}` }, { tipoCuentaOrigen: cuenta.tipo }, cuenta.saldo);
    });
  }

  /** UC-004 Constituir CDT: el dinero sale de una cuenta de ahorros del cliente. */
  constituirCDT(clienteId: string, monto: number, plazo: PlazoCDT, cuentaOrigenId: string, canal: Canal): CDT {
    return this.ejecutar('captacion.cdt', `UC-004 Constituir CDT por $${monto.toLocaleString('es-CO')} a ${plazo} días`, () => {
      const cliente = this.obtener(this.ctx.repos.clientes, clienteId, 'Cliente');
      const cuenta = this.obtener(this.ctx.repos.cuentas, cuentaOrigenId, 'Cuenta');
      if (cuenta.clienteId !== clienteId) throw new ErrorDeNegocio('La cuenta de origen no pertenece al cliente');
      const cdt = constituirCDT(cliente, monto, plazo, this.ahora());
      this.ctx.repos.cuentas.guardar(retirar(cuenta, monto));
      this.ctx.repos.cdts.guardar(cdt);
      this.registrarTransaccion({ tipo: 'CDT_APERTURA', valor: monto, canal, cuentaOrigenId, clienteId, descripcion: `Apertura ${cdt.numero}` }, { tipoCuentaOrigen: cuenta.tipo }, cuenta.saldo);
      return cdt;
    });
  }

  /** UC-004 Administrar CDT: redención al vencimiento con intereses. */
  redimirCDT(cdtId: string, cuentaDestinoId: string): CDT {
    return this.ejecutar('captacion.cdt', 'UC-004 Redimir CDT', () => {
      const cdt = this.obtener(this.ctx.repos.cdts, cdtId, 'CDT');
      const cuenta = this.obtener(this.ctx.repos.cuentas, cuentaDestinoId, 'Cuenta');
      const r = redimirCDT(cdt, this.ahora());
      this.ctx.repos.cdts.guardar(r.cdt);
      this.ctx.repos.cuentas.guardar(depositar(cuenta, r.total));
      this.registrarTransaccion({ tipo: 'CDT_REDENCION', valor: r.total, canal: 'SISTEMA', cuentaDestinoId, clienteId: cdt.clienteId, descripcion: `Redención ${cdt.numero} (interés $${r.interes.toLocaleString('es-CO')})` }, { tipoCuentaDestino: cuenta.tipo, capital: cdt.monto, interes: r.interes });
      this.ctx.notificador.enviar(cdt.clienteId, `Su ${cdt.numero} fue redimido por $${r.total.toLocaleString('es-CO')}`);
      return r.cdt;
    });
  }

  /** Intereses y saldos: liquidación mensual de intereses de las cuentas de ahorro. */
  liquidarIntereses(): { cuentas: number; total: number } {
    return this.ejecutar('captacion.intereses', 'Liquidar intereses mensuales de ahorro', () => {
      let total = 0, n = 0;
      for (const cuenta of this.ctx.repos.cuentas.listar()) {
        const interes = calcularInteresMensual(cuenta);
        if (interes <= 0) continue;
        this.ctx.repos.cuentas.guardar({ ...depositar(cuenta, interes), interesesPagados: cuenta.interesesPagados + interes });
        this.registrarTransaccion({ tipo: 'INTERES', valor: interes, canal: 'SISTEMA', cuentaDestinoId: cuenta.id, clienteId: cuenta.clienteId, descripcion: `Intereses ${cuenta.numero}` }, { tipoCuentaDestino: cuenta.tipo });
        total += interes; n++;
      }
      return { cuentas: n, total };
    });
  }

  /** UC-005 Consultar saldos y movimientos */
  movimientos(cuentaId: string): Transaccion[] {
    return this.ctx.repos.transacciones
      .listar()
      .filter((t) => t.cuentaOrigenId === cuentaId || t.cuentaDestinoId === cuentaId)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
}
