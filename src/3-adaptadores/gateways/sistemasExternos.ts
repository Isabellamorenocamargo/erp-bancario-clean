// CAPA 3 - ADAPTADORES DE SALIDA hacia sistemas externos.
// En el prototipo son simulados; en producción llamarían las APIs reales
// (Datacrédito/TransUnion, listas SARLAFT/UIAF, ACH Colombia, proveedor de SMS/correo).
import { generarId } from '../../1-dominio/comun';
import { ACHGateway, CentralRiesgoGateway, ListaRestrictivaGateway, Notificador, Reloj, Repositorio, Notificacion } from '../../2-casos-de-uso/puertos';

/** Central de riesgo (Datacrédito / TransUnion) simulada: score determinístico según el documento. */
export class CentralRiesgoSimulada implements CentralRiesgoGateway {
  private conocidos: Record<string, number> = {
    '1045123456': 812, '1140876543': 734, '72345678': 668, '1001234567': 590, '55123987': 701,
    '1129998877': 520, '1047456789': 760, '900456789': 790, '890123456': 705,
  };
  consultarScore(documento: string): number {
    if (this.conocidos[documento]) return this.conocidos[documento];
    const h = [...documento].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 100000, 7);
    return 500 + (h % 350);
  }
}

/** Listas restrictivas (SARLAFT / OFAC / UIAF) simuladas. */
export class ListaRestrictivaSimulada implements ListaRestrictivaGateway {
  private lista = [
    { documento: '1129998877', nombre: 'Ramiro Pérez Gil', motivo: 'Lista OFAC' },
    { documento: '900999888', nombre: 'Inversiones Fantasma S.A.S.', motivo: 'Reporte UIAF' },
  ];
  estaReportado(documento: string) {
    return this.lista.some((l) => l.documento === documento);
  }
  listar() {
    return this.lista;
  }
}

/** Red ACH (transferencias interbancarias) simulada. */
export class ACHSimulado implements ACHGateway {
  enviarTransferencia(banco: string, cuenta: string, valor: number) {
    return { aprobada: valor > 0 && cuenta.length >= 6, referencia: 'ACH' + Math.floor(Math.random() * 1e8) };
  }
}

/** Proveedor de SMS y correo simulado: guarda las notificaciones enviadas. */
export class NotificadorSimulado implements Notificador {
  constructor(private repo: Repositorio<Notificacion>, private reloj: Reloj) {}
  enviar(clienteId: string, mensaje: string) {
    const fecha = this.reloj.ahora();
    this.repo.guardar({ id: generarId('SMS'), clienteId, canal: 'SMS', mensaje, fecha });
    this.repo.guardar({ id: generarId('MAIL'), clienteId, canal: 'CORREO', mensaje, fecha });
  }
}
