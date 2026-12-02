import { ErrorDeNegocio, generarId } from '../1-dominio/comun';
import { autorizar, Usuario } from '../1-dominio/gobierno';
import { Transaccion, crearTransaccion } from '../1-dominio/operaciones';
import { Contexto } from './puertos';

/** Clase base de los casos de uso: verifica permisos (seguridad) y deja rastro de auditoría. */
export abstract class CasoDeUsoBase {
  constructor(protected ctx: Contexto) {}

  protected ejecutar<R>(accion: string, detalle: string, fn: (usuario: Usuario) => R, conPermiso = true): R {
    const usuario = this.ctx.sesion.usuarioActual();
    try {
      if (!usuario) throw new ErrorDeNegocio('Debe iniciar sesión');
      if (conPermiso) autorizar(usuario, accion);
      const r = fn(usuario);
      this.auditar(usuario, accion, detalle, 'OK');
      return r;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.auditar(usuario, accion, `${detalle} → ${msg}`, msg.startsWith('Acceso denegado') ? 'DENEGADO' : 'ERROR');
      throw e;
    }
  }

  private auditar(usuario: Usuario | null, accion: string, detalle: string, resultado: 'OK' | 'DENEGADO' | 'ERROR') {
    this.ctx.repos.auditoria.guardar({
      id: generarId('AUD'),
      fecha: this.ctx.reloj.ahora(),
      usuario: usuario?.nombre ?? 'anónimo',
      rol: usuario?.rol ?? '-',
      accion,
      detalle,
      resultado,
    });
  }

  protected ahora() {
    return this.ctx.reloj.ahora();
  }

  protected obtener<T extends { id: string }>(repo: { obtener(id: string): T | undefined }, id: string, nombre: string): T {
    const e = repo.obtener(id);
    if (!e) throw new ErrorDeNegocio(`${nombre} no encontrado(a)`);
    return e;
  }

  /** Registra la transacción (dominio Operaciones) y publica el evento para Contabilidad, Riesgos y BI. */
  protected registrarTransaccion(datos: Omit<Transaccion, 'id' | 'fecha' | 'usuario'>, extra: Record<string, unknown> = {}, saldoAntes = 0): Transaccion {
    const usuario = this.ctx.sesion.usuarioActual();
    const trx = crearTransaccion({ ...datos, fecha: this.ahora(), usuario: usuario?.nombre ?? 'sistema' });
    this.ctx.repos.transacciones.guardar(trx);
    this.ctx.bus.publicar('operaciones.transaccion', { transaccion: trx, saldoAntes, ...extra });
    return trx;
  }
}
