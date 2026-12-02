// Casos de uso del dominio 7 - CANALES DIGITALES. UC-020 Administrar canales digitales
import { CANALES_DIGITALES } from '../1-dominio/canales';
import { agruparSuma } from '../1-dominio/analitica';
import { CasoDeUsoBase } from './base';

export class CanalesCasosDeUso extends CasoDeUsoBase {
  canales() {
    return CANALES_DIGITALES;
  }
  /** Uso de cada canal (número y valor de transacciones). */
  usoPorCanal() {
    const trx = this.ctx.repos.transacciones.listar();
    const valor = agruparSuma(trx, (t) => t.canal, (t) => t.valor);
    const cantidad = agruparSuma(trx, (t) => t.canal, () => 1);
    return valor.map((v) => ({ canal: v.nombre, valor: v.total, cantidad: cantidad.find((c) => c.nombre === v.nombre)?.total ?? 0 }));
  }
  notificaciones(clienteId?: string) {
    const n = this.ctx.repos.notificaciones.listar().sort((a, b) => b.fecha.localeCompare(a.fecha));
    return clienteId ? n.filter((x) => x.clienteId === clienteId) : n;
  }
}
