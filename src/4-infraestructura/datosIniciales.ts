// CAPA 4 - Datos de demostración. Se cargan usando los mismos casos de uso del sistema
// (así la contabilidad, las alertas y el Data Lake quedan consistentes).
import { Usuario } from '../1-dominio/gobierno';
import { Resultado } from '../3-adaptadores/controladores/resultado';
import type { Sistema } from './contenedor';

function ok<T>(r: Resultado<T>): T {
  if (!r.ok) throw new Error('Error cargando datos iniciales: ' + r.mensaje);
  return r.datos;
}

export function cargarDatosIniciales(s: Pick<Sistema, 'api' | 'ctx' | 'almacen' | 'reloj'>) {
  const { api, ctx, almacen, reloj } = s;
  almacen.lote(() => {
    const hoy = new Date();
    reloj.fijar(new Date(hoy.getTime() - 200 * 86_400_000).toISOString());

    const usuario = (id: string, nombre: string, rol: Usuario['rol'], ciudad: string, clienteId?: string): Usuario => {
      const u: Usuario = { id, nombre, rol, ciudad, clienteId, activo: true };
      ctx.repos.usuarios.guardar(u);
      return u;
    };
    const gerente = usuario('u-gerente', 'Patricia Molina', 'GERENTE', 'Barranquilla');
    ctx.sesion.establecer(gerente);

    // ---- 3. Clientes (CRM) ----
    const cli = (tipo: 'PERSONA' | 'EMPRESA', documento: string, nombre: string, ciudad: string, ingresos: number, docs: string[], kyc = true) => {
      const c = ok(api.clientes.registrar({ tipo, documento, nombre, ciudad: ciudad as never, email: nombre.split(' ')[0].toLowerCase() + '@correo.com', ingresosMensuales: ingresos }));
      docs.forEach((d) => ok(api.clientes.agregarDocumento(c.id, d as never, `${d.toLowerCase()}_${documento}.pdf`)));
      if (kyc) ok(api.clientes.evaluarKYC(c.id));
      return c;
    };
    const P = ['IDENTIDAD', 'CERTIFICADO_INGRESOS'];
    const E = ['RUT', 'CAMARA_COMERCIO'];
    const laura = cli('PERSONA', '1045123456', 'Laura Gómez Barrios', 'Barranquilla', 6_500_000, P);
    const juan = cli('PERSONA', '1140876543', 'Juan David Pérez', 'Bogotá', 4_200_000, P);
    const carmen = cli('PERSONA', '72345678', 'Carmen Ríos Henao', 'Medellín', 3_100_000, P);
    const andres = cli('PERSONA', '1001234567', 'Andrés Salcedo Mina', 'Cali', 2_400_000, P);
    const sofia = cli('PERSONA', '55123987', 'Sofía Martínez Lora', 'Cartagena', 9_000_000, P);
    cli('PERSONA', '1129998877', 'Ramiro Pérez Gil', 'Barranquilla', 5_000_000, P);
    const distri = cli('EMPRESA', '900456789', 'Distribuciones del Caribe S.A.S.', 'Barranquilla', 180_000_000, E);
    const constructora = cli('EMPRESA', '890123456', 'Constructora Andina S.A.', 'Bogotá', 420_000_000, E);

    // ---- Usuarios (uno por cada actor del caso de uso) ----
    usuario('u-cliente', 'Laura Gómez Barrios', 'CLIENTE', 'Barranquilla', laura.id);
    usuario('u-empresa', 'Distribuciones del Caribe (cliente corporativo)', 'CLIENTE', 'Barranquilla', distri.id);
    usuario('u-asesor', 'Carlos Rojas', 'ASESOR', 'Barranquilla');
    usuario('u-cajero', 'María Fernanda Díaz', 'CAJERO', 'Barranquilla');
    usuario('u-analista', 'Andrés Herrera', 'ANALISTA_CREDITO', 'Bogotá');
    usuario('u-director', 'Jorge Castillo', 'DIRECTOR_FINANCIERO', 'Bogotá');
    usuario('u-riesgos', 'Natalia Ruiz', 'OFICIAL_RIESGOS', 'Bogotá');
    usuario('u-seguridad', 'Sebastián Ortiz', 'OFICIAL_SEGURIDAD', 'Medellín');
    usuario('u-auditor', 'Diana Vargas', 'AUDITOR', 'Cali');
    usuario('u-admin', 'Felipe Mendoza', 'ADMIN_TI', 'Barranquilla');

    // ---- 1. Captación ----
    const cuenta = (c: { id: string }, tipo: 'AHORRO' | 'CORRIENTE', monto: number) => ok(api.captacion.abrirCuenta(c.id, tipo, monto, 'OFICINA'));
    const aLaura = cuenta(laura, 'AHORRO', 12_000_000);
    const aJuan = cuenta(juan, 'AHORRO', 4_000_000);
    const aCarmen = cuenta(carmen, 'AHORRO', 2_500_000);
    const aAndres = cuenta(andres, 'AHORRO', 1_200_000);
    const aSofia = cuenta(sofia, 'AHORRO', 25_000_000);
    cuenta(sofia, 'CORRIENTE', 3_000_000);
    const cDistri = cuenta(distri, 'CORRIENTE', 150_000_000);
    cuenta(distri, 'AHORRO', 40_000_000);
    const cConst = cuenta(constructora, 'CORRIENTE', 320_000_000);
    ok(api.captacion.constituirCDT(sofia.id, 10_000_000, 180, aSofia.id, 'OFICINA'));
    ok(api.captacion.constituirCDT(laura.id, 5_000_000, 360, aLaura.id, 'WEB'));

    // ---- 2. Colocación ----
    const credito = (c: { id: string }, tipo: 'HIPOTECARIO' | 'VEHICULAR' | 'EDUCATIVO' | 'LIBRE_INVERSION', monto: number, plazo: number, cta: { id: string }) => {
      const cr = ok(api.colocacion.solicitar(c.id, tipo, monto, plazo, 'WEB'));
      ok(api.colocacion.evaluar(cr.id));
      ok(api.colocacion.aprobar(cr.id));
      return ok(api.colocacion.desembolsar(cr.id, cta.id));
    };
    const crLaura = credito(laura, 'VEHICULAR', 60_000_000, 60, aLaura);
    const crJuan = credito(juan, 'LIBRE_INVERSION', 15_000_000, 36, aJuan);
    const crCarmen = credito(carmen, 'EDUCATIVO', 20_000_000, 48, aCarmen);
    credito(andres, 'LIBRE_INVERSION', 8_000_000, 24, aAndres); // este cliente quedará en mora
    const crConst = credito(constructora, 'HIPOTECARIO', 300_000_000, 120, cConst);

    // ---- 6 meses de operación ----
    for (let mes = 1; mes <= 6; mes++) {
      reloj.avanzarDias(30);
      ok(api.captacion.depositar(aLaura.id, 1_500_000 + mes * 100_000));
      ok(api.captacion.depositar(aJuan.id, 900_000));
      ok(api.captacion.depositar(aCarmen.id, 700_000));
      ok(api.captacion.depositar(aSofia.id, 2_000_000));
      ok(api.captacion.depositar(cDistri.id, 18_000_000 + mes * 1_000_000));
      ok(api.captacion.depositar(cConst.id, 9_000_000));
      ok(api.colocacion.pagarCuota(crLaura.id, aLaura.id, 'APP_MOVIL'));
      ok(api.colocacion.pagarCuota(crJuan.id, aJuan.id, 'WEB'));
      ok(api.colocacion.pagarCuota(crCarmen.id, aCarmen.id, 'OFICINA'));
      ok(api.colocacion.pagarCuota(crConst.id, cConst.id, 'PORTAL_EMPRESARIAL'));
      ok(api.operaciones.pagarConvenio(aLaura.id, 'AIRE', `REF${mes}771`, 180_000, 'APP_MOVIL'));
      ok(api.operaciones.pagarConvenio(aJuan.id, 'TRIPLEA', `REF${mes}552`, 95_000, 'WEB'));
      ok(api.operaciones.transferir(aSofia.id, { numero: aCarmen.numero }, 300_000, 'APP_MOVIL'));
      ok(api.operaciones.pagarNomina(cDistri.id, [
        { numeroCuenta: aJuan.numero, valor: 2_100_000 },
        { numeroCuenta: aCarmen.numero, valor: 1_800_000 },
      ]));
      if (mes === 3) ok(api.operaciones.transferir(cConst.id, { banco: 'Bancolombia', cuentaExterna: '45678912' }, 12_000_000, 'PORTAL_EMPRESARIAL'));
      if (mes === 5) ok(api.captacion.retirar(aSofia.id, 1_000_000));
      ok(api.captacion.liquidarIntereses());
    }

    // ---- Pendientes para la demostración (fecha actual) ----
    reloj.fijar(hoy.toISOString());
    cli('PERSONA', '1047456789', 'Valentina Torres Mejía', 'Barranquilla', 3_800_000, ['IDENTIDAD'], false); // KYC pendiente
    ok(api.colocacion.solicitar(sofia.id, 'VEHICULAR', 80_000_000, 60, 'APP_MOVIL'));
    const pre = ok(api.colocacion.solicitar(juan.id, 'EDUCATIVO', 30_000_000, 60, 'WEB'));
    ok(api.colocacion.evaluar(pre.id));
    const grande = ok(api.colocacion.solicitar(distri.id, 'VEHICULAR', 140_000_000, 60, 'PORTAL_EMPRESARIAL'));
    ok(api.colocacion.evaluar(grande.id));

    // ---- 4. Riesgos y 5. Gestión financiera ----
    ok(api.riesgos.registrarIncidente('Canal app móvil', 'Caída del servicio de transferencias por 25 minutos', 'MEDIA', 2_500_000));
    ok(api.riesgos.registrarIncidente('Oficina Cali', 'Faltante de caja detectado en arqueo', 'BAJA', 350_000));
    ctx.sesion.establecer(ctx.repos.usuarios.obtener('u-director')!);
    ok(api.financiera.crearRubro('Ingresos por intereses de cartera', '4102', 120_000_000));
    ok(api.financiera.crearRubro('Gastos por intereses a ahorradores', '5102', 25_000_000));
    ok(api.operaciones.conciliar());

    ctx.repos.auditoria.listar().length && almacen.escribir('auditoria', []);
    ctx.sesion.establecer(null);
  });
}
