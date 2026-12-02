// CAPA 4 - INFRAESTRUCTURA: bus de eventos en memoria.
// Simula Amazon MSK (Kafka): los módulos publican eventos en tópicos y otros módulos se suscriben.
import { generarId } from '../../1-dominio/comun';
import { EventoIntegracion } from '../../1-dominio/gobierno';
import { BusEventos, Reloj, Repositorio } from '../../2-casos-de-uso/puertos';

export class BusEventosMemoria implements BusEventos {
  private suscriptores = new Map<string, ((e: EventoIntegracion) => void)[]>();

  constructor(private registro: Repositorio<EventoIntegracion>, private reloj: Reloj) {}

  publicar(topico: string, datos: Record<string, unknown>): void {
    const evento: EventoIntegracion = { id: generarId('EVT'), topico, fecha: this.reloj.ahora(), datos };
    this.registro.guardar(evento);
    const manejadores = [...(this.suscriptores.get(topico) ?? []), ...(this.suscriptores.get('*') ?? [])];
    manejadores.forEach((m) => m(evento));
  }

  suscribir(topico: string, manejador: (e: EventoIntegracion) => void): void {
    this.suscriptores.set(topico, [...(this.suscriptores.get(topico) ?? []), manejador]);
  }

  topicos() {
    return [...this.suscriptores.keys()];
  }
}
