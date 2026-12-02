// CAPA 3 - ADAPTADOR DE SALIDA: implementación del puerto Repositorio.
// No sabe si los datos están en localStorage, en PostgreSQL (RDS) o en DynamoDB:
// solo usa la interfaz AlmacenDatos que le entrega la capa 4.
import { Repositorio } from '../../2-casos-de-uso/puertos';

export interface AlmacenDatos {
  leer<T>(coleccion: string): T[];
  escribir<T>(coleccion: string, items: T[]): void;
}

export class RepositorioAlmacen<T extends { id: string }> implements Repositorio<T> {
  constructor(private almacen: AlmacenDatos, private coleccion: string) {}

  listar(): T[] {
    return [...this.almacen.leer<T>(this.coleccion)];
  }

  obtener(id: string): T | undefined {
    return this.almacen.leer<T>(this.coleccion).find((e) => e.id === id);
  }

  guardar(entidad: T): void {
    const items = this.almacen.leer<T>(this.coleccion);
    const i = items.findIndex((e) => e.id === entidad.id);
    const nuevos = i >= 0 ? items.map((e, k) => (k === i ? entidad : e)) : [...items, entidad];
    this.almacen.escribir(this.coleccion, nuevos);
  }
}
