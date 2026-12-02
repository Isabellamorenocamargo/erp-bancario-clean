// CAPA 3 - ADAPTADORES DE ENTRADA: los controladores reciben lo que llega de los canales
// (formularios de la web, app móvil, portal empresarial), lo convierten y llaman al caso de uso.
export type Resultado<T> = { ok: true; datos: T; mensaje: string } | { ok: false; mensaje: string };

export function manejar<T>(fn: () => T, mensajeOk: string | ((d: T) => string)): Resultado<T> {
  try {
    const datos = fn();
    return { ok: true, datos, mensaje: typeof mensajeOk === 'function' ? mensajeOk(datos) : mensajeOk };
  } catch (e) {
    return { ok: false, mensaje: e instanceof Error ? e.message : String(e) };
  }
}

export const aNumero = (v: string | number) => {
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** Definición de un endpoint expuesto en el API Gateway (catálogo de APIs). */
export interface Ruta {
  metodo: 'GET' | 'POST' | 'PUT';
  ruta: string;
  casoDeUso: string;
}
