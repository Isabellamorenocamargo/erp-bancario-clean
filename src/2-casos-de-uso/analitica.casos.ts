// Casos de uso del dominio 8 - BI Y ANALÍTICA. UC-018 Gestionar Data Lake y BI
import { agruparSuma, regresionLineal } from '../1-dominio/analitica';
import { PRODUCTOS, diasMora } from '../1-dominio/colocacion';
import { generarId } from '../1-dominio/comun';
import { EventoIntegracion } from '../1-dominio/gobierno';
import { probabilidadIncumplimiento } from '../1-dominio/riesgos';
import { CasoDeUsoBase } from './base';

export class AnaliticaCasosDeUso extends CasoDeUsoBase {
  /** Ingesta al Data Lake: todos los eventos del bus se guardan crudos (suscriptor '*'). */
  alRecibirEvento(evento: EventoIntegracion) {
    this.ctx.repos.dataLake.guardar({ id: generarId('DL'), topico: evento.topico, fecha: evento.fecha, datos: evento.datos });
  }

  dataLake() {
    return this.ctx.repos.dataLake.listar().sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  /** Data Warehouse: tablas agregadas a partir de los datos operativos. */
  dataWarehouse() {
    const { clientes, cuentas, creditos, transacciones, cdts } = this.ctx.repos;
    const cli = clientes.listar();
    const ciudadDe = (id?: string) => cli.find((c) => c.id === id)?.ciudad ?? 'N/D';
    return {
      captacionesPorTipo: [
        ...agruparSuma(cuentas.listar(), (c) => (c.tipo === 'AHORRO' ? 'Cuentas de ahorro' : 'Cuentas corrientes'), (c) => c.saldo),
        { nombre: 'CDT', total: cdts.listar().filter((c) => c.estado === 'VIGENTE').reduce((s, c) => s + c.monto, 0) },
      ],
      carteraPorTipo: agruparSuma(creditos.listar().filter((c) => c.estado === 'DESEMBOLSADO'), (c) => PRODUCTOS[c.tipo].nombre, (c) => c.saldoCapital),
      clientesPorCiudad: agruparSuma(cli, (c) => c.ciudad, () => 1),
      captacionesPorCiudad: agruparSuma(cuentas.listar(), (c) => ciudadDe(c.clienteId), (c) => c.saldo),
      transaccionesPorTipo: agruparSuma(transacciones.listar(), (t) => t.tipo, () => 1),
      transaccionesPorCanal: agruparSuma(transacciones.listar(), (t) => t.canal, (t) => t.valor),
    };
  }

  /** Dashboard: indicadores principales del banco. */
  kpis() {
    const { clientes, cuentas, creditos, cdts, alertas, transacciones } = this.ctx.repos;
    const hoy = this.ahora();
    const cartera = creditos.listar().filter((c) => c.estado === 'DESEMBOLSADO');
    const carteraTotal = cartera.reduce((s, c) => s + c.saldoCapital, 0);
    const carteraVencida = cartera.filter((c) => diasMora(c, hoy) > 30).reduce((s, c) => s + c.saldoCapital, 0);
    const depositos = cuentas.listar().reduce((s, c) => s + c.saldo, 0) + cdts.listar().filter((c) => c.estado === 'VIGENTE').reduce((s, c) => s + c.monto, 0);
    return {
      clientes: clientes.listar().length,
      personas: clientes.listar().filter((c) => c.tipo === 'PERSONA').length,
      empresas: clientes.listar().filter((c) => c.tipo === 'EMPRESA').length,
      captaciones: depositos,
      cartera: carteraTotal,
      indiceMora: carteraTotal ? (carteraVencida / carteraTotal) * 100 : 0,
      creditosPendientes: creditos.listar().filter((c) => ['SOLICITADO', 'PREAPROBADO', 'APROBADO'].includes(c.estado)).length,
      alertasAbiertas: alertas.listar().filter((a) => a.estado === 'ABIERTA').length,
      transacciones: transacciones.listar().length,
    };
  }

  /** Modelo predictivo 1: probabilidad de incumplimiento de cada crédito (modelo logístico sobre el score). */
  riesgoCartera() {
    const cli = this.ctx.repos.clientes.listar();
    return this.ctx.repos.creditos
      .listar()
      .filter((c) => c.estado === 'DESEMBOLSADO' && c.score)
      .map((c) => ({ numero: c.numero, cliente: cli.find((x) => x.id === c.clienteId)?.nombre ?? '', tipo: PRODUCTOS[c.tipo].nombre, score: c.score!, pd: probabilidadIncumplimiento(c.score!), perdidaEsperada: probabilidadIncumplimiento(c.score!) * c.saldoCapital * 0.45 }));
  }

  /** Histórico mensual de captaciones (saldo acumulado) calculado desde las transacciones. */
  historicoCaptaciones() {
    const signo: Record<string, number> = { DEPOSITO: 1, DESEMBOLSO: 1, INTERES: 1, RETIRO: -1, TRANSFERENCIA_ACH: -1, RECAUDO: -1, PAGO_CUOTA: -1 };
    const porMes = new Map<string, number>();
    for (const t of this.ctx.repos.transacciones.listar()) {
      const mes = t.fecha.slice(0, 7);
      porMes.set(mes, (porMes.get(mes) ?? 0) + (signo[t.tipo] ?? 0) * t.valor);
    }
    let acumulado = 0;
    return [...porMes.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([mes, neto]) => ({ mes, valor: Math.round((acumulado += neto)) }));
  }

  /** Modelo predictivo 2: pronóstico de captaciones con regresión lineal sobre el histórico mensual. */
  pronosticoCaptaciones(historico: { mes: string; valor: number }[], mesesFuturos = 3) {
    const r = regresionLineal(historico.map((h, i) => ({ x: i, y: h.valor })));
    const futuros = Array.from({ length: mesesFuturos }, (_, k) => ({ mes: `Pronóstico +${k + 1}`, valor: undefined as number | undefined, pronostico: Math.round(r.predecir(historico.length + k)) }));
    return {
      pendiente: r.pendiente,
      serie: [...historico.map((h, i) => ({ mes: h.mes, valor: h.valor as number | undefined, pronostico: Math.round(r.predecir(i)) })), ...futuros],
    };
  }
}
