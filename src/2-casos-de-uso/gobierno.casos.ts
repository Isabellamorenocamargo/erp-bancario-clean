// Casos de uso del dominio 9 - GOBIERNO, SEGURIDAD, AUDITORÍA E INTEGRACIÓN. UC-015, UC-016, UC-017, UC-019
import { ErrorDeNegocio } from '../1-dominio/comun';
import { PERMISOS, Rol, Usuario } from '../1-dominio/gobierno';
import { CasoDeUsoBase } from './base';

export const PIN_DEMO = '1234';
export const CODIGO_MFA_DEMO = '000000';

export class GobiernoCasosDeUso extends CasoDeUsoBase {
  usuarios(): Usuario[] {
    return this.ctx.repos.usuarios.listar();
  }
  usuarioActual() {
    return this.ctx.sesion.usuarioActual();
  }
  matrizPermisos() {
    return PERMISOS;
  }

  /** UC-015 Gestionar identidades y accesos: inicio de sesión con PIN + segundo factor (MFA). */
  iniciarSesion(usuarioId: string, pin: string, codigoMFA: string): Usuario {
    const u = this.ctx.repos.usuarios.obtener(usuarioId);
    if (!u || !u.activo || pin !== PIN_DEMO || codigoMFA !== CODIGO_MFA_DEMO) {
      this.ctx.repos.auditoria.guardar({ id: crypto.randomUUID(), fecha: this.ahora(), usuario: u?.nombre ?? usuarioId, rol: u?.rol ?? '-', accion: 'gobierno.login', detalle: 'UC-015 Intento de inicio de sesión fallido', resultado: 'DENEGADO' });
      throw new ErrorDeNegocio('Credenciales o código MFA incorrectos');
    }
    this.ctx.sesion.establecer(u);
    this.ctx.repos.auditoria.guardar({ id: crypto.randomUUID(), fecha: this.ahora(), usuario: u.nombre, rol: u.rol, accion: 'gobierno.login', detalle: 'UC-015 Inicio de sesión con MFA', resultado: 'OK' });
    this.ctx.bus.publicar('gobierno.login', { usuarioId: u.id, rol: u.rol });
    return u;
  }

  cerrarSesion() {
    this.ctx.sesion.establecer(null);
  }

  cambiarEstadoUsuario(usuarioId: string) {
    return this.ejecutar('gobierno.usuarios', 'UC-015 Activar / desactivar usuario', (actual) => {
      const u = this.obtener(this.ctx.repos.usuarios, usuarioId, 'Usuario');
      if (u.id === actual.id) throw new ErrorDeNegocio('No puede desactivar su propio usuario');
      const n = { ...u, activo: !u.activo };
      this.ctx.repos.usuarios.guardar(n);
      return n;
    });
  }

  cambiarRol(usuarioId: string, rol: Rol) {
    return this.ejecutar('gobierno.usuarios', `UC-015 Cambiar rol a ${rol}`, () => {
      const u = this.obtener(this.ctx.repos.usuarios, usuarioId, 'Usuario');
      const n = { ...u, rol };
      this.ctx.repos.usuarios.guardar(n);
      return n;
    });
  }

  /** UC-019 Gestionar auditoría y trazabilidad */
  auditoria() {
    return this.ctx.repos.auditoria.listar().reverse();
  }

  /** Integración transversal: eventos que pasan por el bus (monitor de tópicos). */
  eventos() {
    return this.ctx.repos.eventos.listar().reverse();
  }

  /** UC-017 Gestionar respaldo y recuperación */
  exportarRespaldo(): string {
    return this.ejecutar('gobierno.respaldo', 'UC-017 Generar respaldo (backup)', () => this.ctx.respaldo.exportar());
  }
  restaurarRespaldo(contenido: string) {
    return this.ejecutar('gobierno.respaldo', 'UC-017 Restaurar respaldo', () => this.ctx.respaldo.importar(contenido));
  }
  reiniciarDatos() {
    this.ctx.respaldo.reiniciar();
  }

  /** UC-016 Administrar infraestructura (demo): simular el paso del tiempo para ver vencimientos. */
  avanzarTiempo(dias: number) {
    return this.ejecutar('gobierno.respaldo', `UC-016 Simular avance de ${dias} días`, () => {
      this.ctx.reloj.avanzarDias(dias);
      this.ctx.bus.publicar('gobierno.reloj', { dias });
    });
  }
}
