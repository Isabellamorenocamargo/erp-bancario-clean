import { describe, expect, it } from 'vitest';
import { calcularCuota } from '../src/1-dominio/colocacion';
import { crearAsiento, d, c } from '../src/1-dominio/financiera';
import { crearSistema } from '../src/4-infraestructura/contenedor';
import { CODIGO_MFA_DEMO, PIN_DEMO } from '../src/2-casos-de-uso/gobierno.casos';

const nuevo = () => crearSistema({ persistente: false });
const entrar = (s: ReturnType<typeof nuevo>, id: string) => s.api.gobierno.iniciarSesion(id, PIN_DEMO, CODIGO_MFA_DEMO);

describe('Capa 1 - Entidades (reglas de negocio)', () => {
  it('calcula la cuota fija de un crédito (sistema francés)', () => {
    expect(calcularCuota(12_000_000, 0.12, 12)).toBeGreaterThan(1_060_000);
    expect(calcularCuota(12_000_000, 0.12, 12)).toBeLessThan(1_070_000);
  });
  it('no permite asientos descuadrados (partida doble)', () => {
    expect(() => crearAsiento('x', 'y', [d('1105', 100), c('2105', 90)], new Date().toISOString())).toThrow(/descuadrado/);
  });
});

describe('Sistema completo (9 dominios)', () => {
  const s = nuevo();

  it('carga datos iniciales de los 9 dominios', () => {
    const k = s.api.analitica.kpis();
    expect(k.clientes).toBeGreaterThanOrEqual(9);
    expect(k.cartera).toBeGreaterThan(0);
    expect(s.api.financiera.asientos().length).toBeGreaterThan(50);
    expect(s.api.analitica.dataLake().length).toBeGreaterThan(50);
    expect(s.api.riesgos.alertas().some((a) => a.tipo === 'AML')).toBe(true);
  });

  it('la contabilidad cuadra con la operación (conciliación)', () => {
    entrar(s, 'u-director');
    const r = s.api.operaciones.conciliar();
    expect(r.ok && r.datos.conciliado).toBe(true);
  });

  it('seguridad: un cajero no puede aprobar créditos', () => {
    entrar(s, 'u-cajero');
    const pre = s.api.colocacion.creditos().find((c) => c.estado === 'PREAPROBADO')!;
    const r = s.api.colocacion.aprobar(pre.id);
    expect(r.ok).toBe(false);
    expect(r.mensaje).toMatch(/Acceso denegado/);
    expect(s.api.gobierno.auditoria()[0].resultado).toBe('DENEGADO');
  });

  it('atribuciones: el analista no aprueba más de $100 millones', () => {
    entrar(s, 'u-analista');
    const grande = s.api.colocacion.creditos().find((c) => c.estado === 'PREAPROBADO' && c.monto > 100_000_000)!;
    const r = s.api.colocacion.aprobar(grande.id);
    expect(r.ok).toBe(false);
    expect(r.mensaje).toMatch(/atribución/);
  });

  it('flujo completo de crédito: evaluar, aprobar, desembolsar y pagar', () => {
    entrar(s, 'u-analista');
    const sol = s.api.colocacion.creditos().find((c) => c.estado === 'SOLICITADO')!;
    expect(s.api.colocacion.evaluar(sol.id).ok).toBe(true);
    const ev = s.api.colocacion.creditos().find((c) => c.id === sol.id)!;
    if (ev.estado === 'PREAPROBADO') {
      expect(s.api.colocacion.aprobar(sol.id).ok).toBe(true);
      entrar(s, 'u-cajero');
      const cta = s.api.captacion.cuentas(sol.clienteId)[0];
      expect(s.api.colocacion.desembolsar(sol.id, cta.id).ok).toBe(true);
      expect(s.api.colocacion.pagarCuota(sol.id, cta.id).ok).toBe(true);
    }
    entrar(s, 'u-director');
    const r = s.api.operaciones.conciliar();
    expect(r.ok && r.datos.conciliado).toBe(true);
  });

  it('no se puede redimir un CDT antes del vencimiento', () => {
    entrar(s, 'u-asesor');
    const vigente = s.api.captacion.cdts().find((c) => c.plazoDias === 360)!;
    const cta = s.api.captacion.cuentas(vigente.clienteId)[0];
    const r = s.api.captacion.redimirCDT(vigente.id, cta.id);
    expect(r.ok).toBe(false);
  });

  it('KYC: cliente en lista restrictiva queda rechazado', () => {
    const ramiro = s.api.clientes.listar().find((c) => c.documento === '1129998877')!;
    expect(ramiro.estadoKYC).toBe('RECHAZADO');
  });

  it('BI: genera pronóstico de captaciones', () => {
    const p = s.api.analitica.pronostico(3);
    expect(p.serie.length).toBeGreaterThan(3);
  });
});
