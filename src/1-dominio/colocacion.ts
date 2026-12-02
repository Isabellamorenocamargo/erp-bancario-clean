// DOMINIO 2 - COLOCACIÓN: Créditos hipotecarios, vehiculares, educativos y de libre inversión
import { Cliente, verificarPuedeOperar } from './clientes';
import { ErrorDeNegocio, generarId, redondear, sumarMeses, tasaMensual } from './comun';

export type TipoCredito = 'HIPOTECARIO' | 'VEHICULAR' | 'EDUCATIVO' | 'LIBRE_INVERSION';
export type EstadoCredito = 'SOLICITADO' | 'PREAPROBADO' | 'APROBADO' | 'RECHAZADO' | 'DESEMBOLSADO' | 'PAGADO';
export type NivelRiesgo = 'BAJO' | 'MEDIO' | 'ALTO';

export interface ProductoCredito {
  nombre: string;
  tasaEA: number;
  plazoMaxMeses: number;
  montoMax: number;
}

export const PRODUCTOS: Record<TipoCredito, ProductoCredito> = {
  HIPOTECARIO: { nombre: 'Crédito hipotecario', tasaEA: 0.12, plazoMaxMeses: 240, montoMax: 500_000_000 },
  VEHICULAR: { nombre: 'Crédito vehicular', tasaEA: 0.15, plazoMaxMeses: 72, montoMax: 150_000_000 },
  EDUCATIVO: { nombre: 'Crédito educativo', tasaEA: 0.1, plazoMaxMeses: 60, montoMax: 80_000_000 },
  LIBRE_INVERSION: { nombre: 'Libre inversión', tasaEA: 0.22, plazoMaxMeses: 60, montoMax: 60_000_000 },
};

export interface Cuota {
  numero: number;
  fecha: string;
  valor: number;
  capital: number;
  interes: number;
  saldo: number;
  estado: 'PENDIENTE' | 'PAGADA';
}

export interface Credito {
  id: string;
  numero: string;
  clienteId: string;
  tipo: TipoCredito;
  monto: number;
  plazoMeses: number;
  tasaEA: number;
  cuotaMensual: number;
  estado: EstadoCredito;
  score?: number;
  nivelRiesgo?: NivelRiesgo;
  observacion?: string;
  aprobadoPor?: string;
  cuentaDesembolsoId?: string;
  fechaSolicitud: string;
  fechaDesembolso?: string;
  saldoCapital: number;
  cuotas: Cuota[];
}

/** Cuota fija (sistema francés). */
export function calcularCuota(monto: number, tasaEA: number, plazoMeses: number): number {
  const i = tasaMensual(tasaEA);
  return redondear((monto * i) / (1 - Math.pow(1 + i, -plazoMeses)));
}

export function tablaAmortizacion(monto: number, tasaEA: number, plazoMeses: number, fechaInicio: string): Cuota[] {
  const i = tasaMensual(tasaEA);
  const cuota = calcularCuota(monto, tasaEA, plazoMeses);
  let saldo = monto;
  const cuotas: Cuota[] = [];
  for (let n = 1; n <= plazoMeses; n++) {
    const interes = redondear(saldo * i);
    let capital = redondear(cuota - interes);
    if (n === plazoMeses) capital = redondear(saldo);
    saldo = redondear(saldo - capital);
    cuotas.push({ numero: n, fecha: sumarMeses(fechaInicio, n), valor: redondear(capital + interes), capital, interes, saldo: Math.max(saldo, 0), estado: 'PENDIENTE' });
  }
  return cuotas;
}

export function solicitarCredito(cliente: Cliente, tipo: TipoCredito, monto: number, plazoMeses: number, fecha: string): Credito {
  verificarPuedeOperar(cliente);
  const p = PRODUCTOS[tipo];
  if (!p) throw new ErrorDeNegocio('Tipo de crédito no válido');
  if (monto <= 0 || monto > p.montoMax) throw new ErrorDeNegocio(`El monto para ${p.nombre} debe estar entre $1 y $${p.montoMax.toLocaleString('es-CO')}`);
  if (plazoMeses < 6 || plazoMeses > p.plazoMaxMeses) throw new ErrorDeNegocio(`El plazo para ${p.nombre} debe estar entre 6 y ${p.plazoMaxMeses} meses`);
  return {
    id: generarId('CRE'),
    numero: 'CR' + Math.floor(100000 + Math.random() * 899999),
    clienteId: cliente.id,
    tipo,
    monto,
    plazoMeses,
    tasaEA: p.tasaEA,
    cuotaMensual: calcularCuota(monto, p.tasaEA, plazoMeses),
    estado: 'SOLICITADO',
    fechaSolicitud: fecha,
    saldoCapital: monto,
    cuotas: [],
  };
}

export const SCORE_MINIMO = 550;
export const CAPACIDAD_MAXIMA = 0.4; // la deuda total no puede pasar del 40% de los ingresos

export function nivelRiesgoPorScore(score: number): NivelRiesgo {
  if (score >= 750) return 'BAJO';
  if (score >= 650) return 'MEDIO';
  return 'ALTO';
}

/** Evaluación del crédito (score de central de riesgo + capacidad de pago + AML). */
export function evaluarCredito(credito: Credito, cliente: Cliente, score: number, enListaRestrictiva: boolean, cuotasActuales: number): Credito {
  if (credito.estado !== 'SOLICITADO') throw new ErrorDeNegocio('Solo se pueden evaluar créditos en estado SOLICITADO');
  const base = { ...credito, score, nivelRiesgo: nivelRiesgoPorScore(score) };
  if (enListaRestrictiva) return { ...base, estado: 'RECHAZADO', observacion: 'Rechazado por alerta AML / lista restrictiva' };
  if (score < SCORE_MINIMO) return { ...base, estado: 'RECHAZADO', observacion: `Score ${score} menor al mínimo (${SCORE_MINIMO})` };
  const endeudamiento = (cuotasActuales + credito.cuotaMensual) / Math.max(cliente.ingresosMensuales, 1);
  if (endeudamiento > CAPACIDAD_MAXIMA)
    return { ...base, estado: 'RECHAZADO', observacion: `Endeudamiento del ${(endeudamiento * 100).toFixed(0)}% supera el ${CAPACIDAD_MAXIMA * 100}%` };
  return { ...base, estado: 'PREAPROBADO', observacion: `Endeudamiento ${(endeudamiento * 100).toFixed(0)}% - riesgo ${base.nivelRiesgo}` };
}

/** Atribuciones: el analista aprueba hasta $100 millones, montos mayores los aprueba el gerente. */
export const ATRIBUCION_ANALISTA = 100_000_000;

export function aprobarCredito(credito: Credito, rol: string, usuario: string): Credito {
  if (credito.estado !== 'PREAPROBADO') throw new ErrorDeNegocio('Solo se pueden aprobar créditos PREAPROBADOS');
  if (rol === 'ANALISTA_CREDITO' && credito.monto > ATRIBUCION_ANALISTA)
    throw new ErrorDeNegocio('El monto supera la atribución del analista ($100 millones). Debe aprobarlo el gerente');
  return { ...credito, estado: 'APROBADO', aprobadoPor: usuario };
}

export function rechazarCredito(credito: Credito, motivo: string): Credito {
  if (!['SOLICITADO', 'PREAPROBADO'].includes(credito.estado)) throw new ErrorDeNegocio('El crédito ya no se puede rechazar');
  return { ...credito, estado: 'RECHAZADO', observacion: motivo };
}

export function desembolsarCredito(credito: Credito, cuentaId: string, fecha: string): Credito {
  if (credito.estado !== 'APROBADO') throw new ErrorDeNegocio('Solo se pueden desembolsar créditos APROBADOS');
  return {
    ...credito,
    estado: 'DESEMBOLSADO',
    cuentaDesembolsoId: cuentaId,
    fechaDesembolso: fecha,
    cuotas: tablaAmortizacion(credito.monto, credito.tasaEA, credito.plazoMeses, fecha),
  };
}

export function siguienteCuota(credito: Credito): Cuota | undefined {
  return credito.cuotas.find((c) => c.estado === 'PENDIENTE');
}

export function pagarCuota(credito: Credito): { credito: Credito; cuota: Cuota } {
  if (credito.estado !== 'DESEMBOLSADO') throw new ErrorDeNegocio('El crédito no tiene cuotas por pagar');
  const cuota = siguienteCuota(credito)!;
  const cuotas = credito.cuotas.map((c) => (c.numero === cuota.numero ? { ...c, estado: 'PAGADA' as const } : c));
  const pagado = cuotas.every((c) => c.estado === 'PAGADA');
  return {
    credito: { ...credito, cuotas, saldoCapital: cuota.saldo, estado: pagado ? 'PAGADO' : 'DESEMBOLSADO' },
    cuota,
  };
}

/** Cartera y cobranza: cuotas vencidas a la fecha. */
export function cuotasVencidas(credito: Credito, hoy: string): Cuota[] {
  return credito.cuotas.filter((c) => c.estado === 'PENDIENTE' && new Date(c.fecha) < new Date(hoy));
}

export function diasMora(credito: Credito, hoy: string): number {
  const v = cuotasVencidas(credito, hoy);
  if (v.length === 0) return 0;
  return Math.floor((new Date(hoy).getTime() - new Date(v[0].fecha).getTime()) / 86_400_000);
}
