// CAPA 4 - INFRAESTRUCTURA: reloj del sistema, sesión del navegador y respaldo.
import { Usuario } from '../1-dominio/gobierno';
import { Reloj, Respaldo, Sesion } from '../2-casos-de-uso/puertos';
import { AlmacenNavegador, almacenamientoDisponible } from './db/almacenNavegador';

/** Reloj con desfase guardado para poder "simular el paso del tiempo" en la demo. */
export class RelojSistema implements Reloj {
  constructor(private almacen: AlmacenNavegador) {}
  private get desfase(): number {
    return this.almacen.leer<{ id: string; ms: number }>('reloj')[0]?.ms ?? 0;
  }
  ahora() {
    return new Date(Date.now() + this.desfase).toISOString();
  }
  avanzarDias(dias: number) {
    this.almacen.escribir('reloj', [{ id: 'desfase', ms: this.desfase + dias * 86_400_000 }]);
  }
  fijar(fechaISO: string) {
    this.almacen.escribir('reloj', [{ id: 'desfase', ms: new Date(fechaISO).getTime() - Date.now() }]);
  }
}

export class SesionNavegador implements Sesion {
  private usuario: Usuario | null = null;
  private clave = 'erp-bancario-sesion';
  constructor(private persistente = almacenamientoDisponible('sessionStorage')) {
    if (this.persistente) {
      try {
        this.usuario = JSON.parse(sessionStorage.getItem(this.clave) ?? 'null');
      } catch {
        this.usuario = null;
      }
    }
  }
  usuarioActual() {
    return this.usuario;
  }
  establecer(u: Usuario | null) {
    this.usuario = u;
    if (this.persistente) {
      try {
        sessionStorage.setItem(this.clave, JSON.stringify(u));
      } catch {
        /* sin acceso */
      }
    }
  }
}

export class RespaldoNavegador implements Respaldo {
  constructor(private almacen: AlmacenNavegador, private alReiniciar: () => void) {}
  exportar() {
    return this.almacen.exportar();
  }
  importar(contenido: string) {
    this.almacen.importar(contenido);
  }
  reiniciar() {
    this.almacen.borrarTodo();
    this.alReiniciar();
  }
}
