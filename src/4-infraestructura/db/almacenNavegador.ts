// CAPA 4 - INFRAESTRUCTURA / DRIVERS: "base de datos" del prototipo.
// En el prototipo los datos se guardan en el navegador (localStorage); en la solución en la nube
// este archivo se reemplaza por un driver de Amazon RDS (PostgreSQL) y DynamoDB sin tocar las capas 1, 2 y 3.
import { AlmacenDatos } from '../../3-adaptadores/repositorios/repositorioAlmacen';

const CLAVE = 'erp-bancario-clean-v1';

/** Verifica si el navegador permite usar localStorage / sessionStorage (en algunos entornos está bloqueado). */
export function almacenamientoDisponible(tipo: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const st = (globalThis as Record<string, unknown>)[tipo] as Storage | undefined;
    if (!st) return false;
    st.setItem('__prueba__', '1');
    st.removeItem('__prueba__');
    return true;
  } catch {
    return false;
  }
}

export class AlmacenNavegador implements AlmacenDatos {
  private datos: Record<string, unknown[]> = {};
  private oyentes = new Set<() => void>();
  private pausado = false;
  /** Se incrementa con cada cambio (la interfaz lo usa para refrescarse). */
  version = 0;

  constructor(private persistente = almacenamientoDisponible('localStorage')) {
    if (this.persistente) {
      try {
        this.datos = JSON.parse(localStorage.getItem(CLAVE) ?? '{}');
      } catch {
        this.datos = {};
      }
    }
  }

  leer<T>(coleccion: string): T[] {
    return (this.datos[coleccion] ?? []) as T[];
  }

  escribir<T>(coleccion: string, items: T[]): void {
    this.datos[coleccion] = items;
    if (!this.pausado) this.guardar();
  }

  /** Para cargas masivas (datos iniciales): evita escribir en disco en cada operación. */
  lote(fn: () => void) {
    this.pausado = true;
    try {
      fn();
    } finally {
      this.pausado = false;
      this.guardar();
    }
  }

  estaVacio() {
    return Object.keys(this.datos).length === 0;
  }

  exportar(): string {
    return JSON.stringify({ version: 1, fecha: new Date().toISOString(), datos: this.datos }, null, 2);
  }

  importar(contenido: string) {
    const json = JSON.parse(contenido);
    if (!json.datos) throw new Error('Archivo de respaldo inválido');
    this.datos = json.datos;
    this.guardar();
  }

  borrarTodo() {
    this.datos = {};
    if (this.persistente) {
      try {
        localStorage.removeItem(CLAVE);
      } catch {
        /* sin acceso */
      }
    }
    this.avisar();
  }

  alCambiar(fn: () => void) {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  }

  private guardar() {
    if (this.persistente) {
      try {
        localStorage.setItem(CLAVE, JSON.stringify(this.datos));
      } catch {
        /* almacenamiento lleno o no disponible: se sigue trabajando en memoria */
      }
    }
    this.avisar();
  }

  private avisar() {
    this.version++;
    this.oyentes.forEach((f) => f());
  }
}
