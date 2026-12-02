// Casos de uso del dominio 4 - RIESGOS. UC-013 y UC-014
import { nivelRiesgoPorScore } from '../1-dominio/colocacion';
import { Transaccion } from '../1-dominio/operaciones';
import { EventoIntegracion } from '../1-dominio/gobierno';
import {
  AlertaRiesgo, IncidenteOperacional, Severidad, UMBRAL_AML, cerrarAlerta, crearAlerta, probabilidadIncumplimiento, registrarIncidente, revisarTransaccion,
} from '../1-dominio/riesgos';
import { CasoDeUsoBase } from './base';

export class RiesgosCasosDeUso extends CasoDeUsoBase {
  alertas(): AlertaRiesgo[] {
    return this.ctx.repos.alertas.listar().sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
  incidentes(): IncidenteOperacional[] {
    return this.ctx.repos.incidentes.listar();
  }
  listaRestrictiva() {
    return this.ctx.listaRestrictiva.listar();
  }

  /** Riesgo crediticio: score de central de riesgo + probabilidad de incumplimiento. */
  perfilCrediticio(clienteId: string) {
    const c = this.obtener(this.ctx.repos.clientes, clienteId, 'Cliente');
    const score = this.ctx.centralRiesgo.consultarScore(c.documento);
    return { cliente: c, score, nivel: nivelRiesgoPorScore(score), pd: probabilidadIncumplimiento(score), enLista: this.ctx.listaRestrictiva.estaReportado(c.documento) };
  }

  /** Fraude y AML: se ejecuta automáticamente con cada evento de transacción (suscriptor del bus). */
  alRecibirTransaccion(evento: EventoIntegracion) {
    const trx = evento.datos.transaccion as Transaccion;
    const saldoAntes = Number(evento.datos.saldoAntes ?? 0);
    for (const a of revisarTransaccion(trx.valor, saldoAntes, trx.tipo)) {
      this.ctx.repos.alertas.guardar(crearAlerta(a.tipo, `${a.descripcion} - ${trx.descripcion}`, this.ahora(), trx.clienteId, trx.valor));
      this.ctx.bus.publicar('riesgos.alerta', { tipo: a.tipo, transaccionId: trx.id });
    }
  }

  cerrarAlerta(id: string, gestion: string) {
    return this.ejecutar('riesgos.gestionar', 'Cerrar alerta de riesgo', () => {
      const a = cerrarAlerta(this.obtener(this.ctx.repos.alertas, id, 'Alerta'), gestion);
      this.ctx.repos.alertas.guardar(a);
      return a;
    });
  }

  registrarIncidente(proceso: string, descripcion: string, severidad: Severidad, perdida: number) {
    return this.ejecutar('riesgos.gestionar', `Riesgo operacional: ${proceso}`, () => {
      const i = registrarIncidente(proceso, descripcion, severidad, perdida, this.ahora());
      this.ctx.repos.incidentes.guardar(i);
      this.ctx.bus.publicar('riesgos.incidente', { severidad, proceso });
      return i;
    });
  }

  cerrarIncidente(id: string) {
    return this.ejecutar('riesgos.gestionar', 'Cerrar incidente operacional', () => {
      const i = { ...this.obtener(this.ctx.repos.incidentes, id, 'Incidente'), estado: 'CERRADO' as const };
      this.ctx.repos.incidentes.guardar(i);
      return i;
    });
  }

  /** UC-014 Generar informes regulatorios (reporte de operaciones para UIAF / Superfinanciera). */
  informeRegulatorio() {
    const trx = this.ctx.repos.transacciones.listar().filter((t) => t.valor >= UMBRAL_AML);
    const alertas = this.ctx.repos.alertas.listar();
    return {
      generado: this.ahora(),
      operacionesSobreUmbral: trx.length,
      valorReportado: trx.reduce((s, t) => s + t.valor, 0),
      alertasAML: alertas.filter((a) => a.tipo === 'AML').length,
      alertasFraude: alertas.filter((a) => a.tipo === 'FRAUDE').length,
      incidentesAbiertos: this.ctx.repos.incidentes.listar().filter((i) => i.estado === 'ABIERTO').length,
      detalle: trx,
    };
  }
}
