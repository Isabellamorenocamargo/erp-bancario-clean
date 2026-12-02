// Casos de uso del dominio 6 - OPERACIONES. UC-010 Gestionar pagos y recaudos
import { depositar, retirar } from '../1-dominio/captacion';
import { Canal, ErrorDeNegocio } from '../1-dominio/comun';
import { saldoCuentaContable } from '../1-dominio/financiera';
import { CONVENIOS, ResultadoConciliacion, Transaccion, conciliar } from '../1-dominio/operaciones';
import { CasoDeUsoBase } from './base';

export class OperacionesCasosDeUso extends CasoDeUsoBase {
  transacciones(): Transaccion[] {
    return this.ctx.repos.transacciones.listar().sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
  convenios() {
    return CONVENIOS;
  }
  conciliaciones(): ResultadoConciliacion[] {
    return this.ctx.repos.conciliaciones.listar().sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  /** Transferencia entre cuentas del banco o a otro banco por ACH (gateway externo). */
  transferir(cuentaOrigenId: string, destino: { numero?: string; banco?: string; cuentaExterna?: string }, valor: number, canal: Canal): Transaccion {
    return this.ejecutar('operaciones.transferir', `Transferencia por $${valor.toLocaleString('es-CO')} (${canal})`, (u) => {
      const origen = this.obtener(this.ctx.repos.cuentas, cuentaOrigenId, 'Cuenta de origen');
      if (u.rol === 'CLIENTE' && u.clienteId !== origen.clienteId) throw new ErrorDeNegocio('Solo puede transferir desde sus propias cuentas');
      if (destino.banco && destino.banco !== 'ESTE BANCO') {
        const r = this.ctx.ach.enviarTransferencia(destino.banco, destino.cuentaExterna ?? '', valor);
        if (!r.aprobada) throw new ErrorDeNegocio('ACH rechazó la transferencia');
        this.ctx.repos.cuentas.guardar(retirar(origen, valor));
        return this.registrarTransaccion({ tipo: 'TRANSFERENCIA_ACH', valor, canal, cuentaOrigenId, clienteId: origen.clienteId, descripcion: `ACH a ${destino.banco} cta ${destino.cuentaExterna}`, referenciaExterna: r.referencia }, { tipoCuentaOrigen: origen.tipo }, origen.saldo);
      }
      const dest = this.ctx.repos.cuentas.listar().find((c) => c.numero === destino.numero);
      if (!dest) throw new ErrorDeNegocio('La cuenta destino no existe');
      if (dest.id === origen.id) throw new ErrorDeNegocio('La cuenta destino debe ser diferente');
      this.ctx.repos.cuentas.guardar(retirar(origen, valor));
      this.ctx.repos.cuentas.guardar(depositar(dest, valor));
      return this.registrarTransaccion({ tipo: 'TRANSFERENCIA', valor, canal, cuentaOrigenId, cuentaDestinoId: dest.id, clienteId: origen.clienteId, descripcion: `Transferencia ${origen.numero} → ${dest.numero}` }, { tipoCuentaOrigen: origen.tipo, tipoCuentaDestino: dest.tipo }, origen.saldo);
    });
  }

  /** UC-010 Pagos y recaudos de convenios (servicios públicos, impuestos, matrículas). */
  pagarConvenio(cuentaId: string, codigoConvenio: string, referencia: string, valor: number, canal: Canal): Transaccion {
    return this.ejecutar('operaciones.recaudo', `UC-010 Pago de convenio ${codigoConvenio}`, () => {
      const conv = CONVENIOS.find((c) => c.codigo === codigoConvenio);
      if (!conv) throw new ErrorDeNegocio('Convenio no existe');
      if (!referencia.trim()) throw new ErrorDeNegocio('Debe indicar la referencia de pago');
      const cuenta = this.obtener(this.ctx.repos.cuentas, cuentaId, 'Cuenta');
      this.ctx.repos.cuentas.guardar(retirar(cuenta, valor));
      return this.registrarTransaccion({ tipo: 'RECAUDO', valor, canal, cuentaOrigenId: cuentaId, clienteId: cuenta.clienteId, descripcion: `Pago ${conv.nombre} ref ${referencia}`, referenciaExterna: referencia }, { tipoCuentaOrigen: cuenta.tipo }, cuenta.saldo);
    });
  }

  /** Portal empresarial: pago de nómina (varias transferencias desde la cuenta de la empresa). */
  pagarNomina(cuentaEmpresaId: string, pagos: { numeroCuenta: string; valor: number }[]): Transaccion[] {
    return this.ejecutar('operaciones.nomina', `Pago de nómina a ${pagos.length} empleados`, () => {
      const total = pagos.reduce((s, p) => s + p.valor, 0);
      const empresa = this.obtener(this.ctx.repos.cuentas, cuentaEmpresaId, 'Cuenta empresa');
      if (total > empresa.saldo + empresa.cupoSobregiro) throw new ErrorDeNegocio('Fondos insuficientes para la nómina');
      return pagos.map((p) => {
        const origen = this.ctx.repos.cuentas.obtener(cuentaEmpresaId)!;
        const dest = this.ctx.repos.cuentas.listar().find((c) => c.numero === p.numeroCuenta);
        if (!dest) throw new ErrorDeNegocio(`Cuenta ${p.numeroCuenta} no existe`);
        this.ctx.repos.cuentas.guardar(retirar(origen, p.valor));
        this.ctx.repos.cuentas.guardar(depositar(dest, p.valor));
        return this.registrarTransaccion({ tipo: 'TRANSFERENCIA', valor: p.valor, canal: 'PORTAL_EMPRESARIAL', cuentaOrigenId: origen.id, cuentaDestinoId: dest.id, clienteId: origen.clienteId, descripcion: `Nómina → ${dest.numero}` }, { tipoCuentaOrigen: origen.tipo, tipoCuentaDestino: dest.tipo }, origen.saldo);
      });
    });
  }

  /** Conciliación: saldos operativos vs. saldos contables. */
  conciliar(): ResultadoConciliacion {
    return this.ejecutar('operaciones.conciliar', 'Conciliación diaria', (u) => {
      const a = this.ctx.repos.asientos.listar();
      const cuentas = this.ctx.repos.cuentas.listar();
      const sum = (tipo: string) => cuentas.filter((c) => c.tipo === tipo).reduce((s, c) => s + c.saldo, 0);
      const cdts = this.ctx.repos.cdts.listar().filter((c) => c.estado === 'VIGENTE').reduce((s, c) => s + c.monto, 0);
      const cartera = this.ctx.repos.creditos.listar().filter((c) => c.estado === 'DESEMBOLSADO').reduce((s, c) => s + c.saldoCapital, 0);
      const r = conciliar(
        [
          { concepto: 'Depósitos de ahorro (2105)', saldoOperativo: sum('AHORRO'), saldoContable: saldoCuentaContable(a, '2105') },
          { concepto: 'Cuentas corrientes (2110)', saldoOperativo: sum('CORRIENTE'), saldoContable: saldoCuentaContable(a, '2110') },
          { concepto: 'CDT vigentes (2107)', saldoOperativo: cdts, saldoContable: saldoCuentaContable(a, '2107') },
          { concepto: 'Cartera de créditos (1411)', saldoOperativo: cartera, saldoContable: saldoCuentaContable(a, '1411') },
        ],
        this.ahora(),
        u.nombre,
      );
      this.ctx.repos.conciliaciones.guardar(r);
      this.ctx.bus.publicar('operaciones.conciliacion', { conciliado: r.conciliado });
      return r;
    });
  }
}
