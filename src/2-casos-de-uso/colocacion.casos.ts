// Casos de uso del dominio 2 - COLOCACIÓN. UC-006 a UC-009 y UC-011
import { depositar, retirar } from '../1-dominio/captacion';
import {
  Credito, PRODUCTOS, TipoCredito, aprobarCredito, calcularCuota, cuotasVencidas, desembolsarCredito, diasMora,
  evaluarCredito, pagarCuota, rechazarCredito, solicitarCredito, tablaAmortizacion,
} from '../1-dominio/colocacion';
import { Canal, ErrorDeNegocio } from '../1-dominio/comun';
import { CasoDeUsoBase } from './base';

export class ColocacionCasosDeUso extends CasoDeUsoBase {
  listar(clienteId?: string): Credito[] {
    const t = this.ctx.repos.creditos.listar();
    return clienteId ? t.filter((c) => c.clienteId === clienteId) : t;
  }

  productos() {
    return Object.entries(PRODUCTOS).map(([tipo, p]) => ({ tipo: tipo as TipoCredito, ...p }));
  }

  /** Simulador público (no requiere permisos): cuota y tabla de amortización. */
  simular(tipo: TipoCredito, monto: number, plazo: number) {
    const p = PRODUCTOS[tipo];
    return { tasaEA: p.tasaEA, cuota: calcularCuota(monto, p.tasaEA, plazo), tabla: tablaAmortizacion(monto, p.tasaEA, plazo, this.ahora()) };
  }

  /** UC-006 Solicitar crédito */
  solicitar(clienteId: string, tipo: TipoCredito, monto: number, plazo: number, canal: Canal): Credito {
    return this.ejecutar('colocacion.solicitar', `UC-006 Solicitar ${PRODUCTOS[tipo].nombre} por $${monto.toLocaleString('es-CO')} (${canal})`, () => {
      const cliente = this.obtener(this.ctx.repos.clientes, clienteId, 'Cliente');
      const credito = solicitarCredito(cliente, tipo, monto, plazo, this.ahora());
      this.ctx.repos.creditos.guardar(credito);
      this.ctx.bus.publicar('colocacion.solicitado', { creditoId: credito.id, tipo, monto, canal });
      return credito;
    });
  }

  /** UC-007 Evaluar crédito: consulta la central de riesgo y la lista restrictiva (gateways externos). */
  evaluar(creditoId: string): Credito {
    return this.ejecutar('colocacion.evaluar', 'UC-007 Evaluar crédito', () => {
      const credito = this.obtener(this.ctx.repos.creditos, creditoId, 'Crédito');
      const cliente = this.obtener(this.ctx.repos.clientes, credito.clienteId, 'Cliente');
      const score = this.ctx.centralRiesgo.consultarScore(cliente.documento);
      const enLista = this.ctx.listaRestrictiva.estaReportado(cliente.documento);
      const cuotasActuales = this.listar(cliente.id).filter((c) => c.estado === 'DESEMBOLSADO').reduce((s, c) => s + c.cuotaMensual, 0);
      const evaluado = evaluarCredito(credito, cliente, score, enLista, cuotasActuales);
      this.ctx.repos.creditos.guardar(evaluado);
      this.ctx.bus.publicar('riesgos.evaluacionCredito', { creditoId, score, nivel: evaluado.nivelRiesgo, resultado: evaluado.estado });
      return evaluado;
    });
  }

  /** UC-007 Aprobar crédito según atribuciones del rol. */
  aprobar(creditoId: string): Credito {
    return this.ejecutar('colocacion.aprobar', 'UC-007 Aprobar crédito', (u) => {
      const credito = this.obtener(this.ctx.repos.creditos, creditoId, 'Crédito');
      const aprobado = aprobarCredito(credito, u.rol, u.nombre);
      this.ctx.repos.creditos.guardar(aprobado);
      this.ctx.bus.publicar('colocacion.aprobado', { creditoId, monto: credito.monto });
      this.ctx.notificador.enviar(credito.clienteId, `Su ${PRODUCTOS[credito.tipo].nombre} ${credito.numero} fue aprobado`);
      return aprobado;
    });
  }

  rechazar(creditoId: string, motivo: string): Credito {
    return this.ejecutar('colocacion.aprobar', 'UC-007 Rechazar crédito', () => {
      const credito = this.obtener(this.ctx.repos.creditos, creditoId, 'Crédito');
      const r = rechazarCredito(credito, motivo || 'Rechazado por el analista');
      this.ctx.repos.creditos.guardar(r);
      return r;
    });
  }

  /** UC-008 Desembolsar crédito a una cuenta del cliente. */
  desembolsar(creditoId: string, cuentaId: string): Credito {
    return this.ejecutar('colocacion.desembolsar', 'UC-008 Desembolsar crédito', () => {
      const credito = this.obtener(this.ctx.repos.creditos, creditoId, 'Crédito');
      const cuenta = this.obtener(this.ctx.repos.cuentas, cuentaId, 'Cuenta');
      if (cuenta.clienteId !== credito.clienteId) throw new ErrorDeNegocio('La cuenta no pertenece al titular del crédito');
      const d = desembolsarCredito(credito, cuentaId, this.ahora());
      this.ctx.repos.creditos.guardar(d);
      this.ctx.repos.cuentas.guardar(depositar(cuenta, credito.monto));
      this.registrarTransaccion({ tipo: 'DESEMBOLSO', valor: credito.monto, canal: 'SISTEMA', cuentaDestinoId: cuentaId, clienteId: credito.clienteId, descripcion: `Desembolso ${credito.numero}` }, { tipoCuentaDestino: cuenta.tipo });
      this.ctx.notificador.enviar(credito.clienteId, `Se desembolsaron $${credito.monto.toLocaleString('es-CO')} en su cuenta ${cuenta.numero}`);
      return d;
    });
  }

  /** UC-009 Administrar cuotas: pago de la siguiente cuota debitando una cuenta. */
  pagarCuota(creditoId: string, cuentaId: string, canal: Canal): Credito {
    return this.ejecutar('colocacion.pagarCuota', 'UC-009 Pagar cuota', () => {
      const credito = this.obtener(this.ctx.repos.creditos, creditoId, 'Crédito');
      const cuenta = this.obtener(this.ctx.repos.cuentas, cuentaId, 'Cuenta');
      const r = pagarCuota(credito);
      this.ctx.repos.cuentas.guardar(retirar(cuenta, r.cuota.valor));
      this.ctx.repos.creditos.guardar(r.credito);
      this.registrarTransaccion(
        { tipo: 'PAGO_CUOTA', valor: r.cuota.valor, canal, cuentaOrigenId: cuentaId, clienteId: credito.clienteId, descripcion: `Cuota ${r.cuota.numero} de ${credito.numero}` },
        { tipoCuentaOrigen: cuenta.tipo, capital: r.cuota.capital, interes: r.cuota.interes },
        cuenta.saldo,
      );
      return r.credito;
    });
  }

  /** UC-011 Gestionar cartera y cobranza: créditos con cuotas vencidas. */
  cartera() {
    const hoy = this.ahora();
    return this.listar()
      .filter((c) => c.estado === 'DESEMBOLSADO')
      .map((c) => ({ credito: c, cuotasVencidas: cuotasVencidas(c, hoy).length, diasMora: diasMora(c, hoy) }));
  }

  enviarCobranza(creditoId: string): void {
    this.ejecutar('colocacion.desembolsar', 'UC-011 Enviar mensaje de cobranza', () => {
      const c = this.obtener(this.ctx.repos.creditos, creditoId, 'Crédito');
      this.ctx.notificador.enviar(c.clienteId, `Recordatorio: su crédito ${c.numero} tiene cuotas vencidas. Evite reportes negativos.`);
    }, false);
  }
}
