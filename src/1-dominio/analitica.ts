// DOMINIO 8 - BI Y ANALÍTICA: Data Lake / Warehouse, Dashboards, Modelos predictivos

/** Registro crudo que llega al Data Lake (todo evento del sistema se guarda tal cual). */
export interface RegistroDataLake {
  id: string;
  topico: string;
  fecha: string;
  datos: unknown;
}

/** Regresión lineal simple (mínimos cuadrados) para pronósticos. */
export function regresionLineal(puntos: { x: number; y: number }[]) {
  const n = puntos.length;
  if (n < 2) return { pendiente: 0, intercepto: puntos[0]?.y ?? 0, predecir: (_: number) => puntos[0]?.y ?? 0 };
  const sx = puntos.reduce((s, p) => s + p.x, 0);
  const sy = puntos.reduce((s, p) => s + p.y, 0);
  const sxy = puntos.reduce((s, p) => s + p.x * p.y, 0);
  const sxx = puntos.reduce((s, p) => s + p.x * p.x, 0);
  const pendiente = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  const intercepto = (sy - pendiente * sx) / n;
  return { pendiente, intercepto, predecir: (x: number) => intercepto + pendiente * x };
}

export function agruparSuma<T>(items: T[], clave: (t: T) => string, valor: (t: T) => number) {
  const m = new Map<string, number>();
  items.forEach((i) => m.set(clave(i), (m.get(clave(i)) ?? 0) + valor(i)));
  return [...m.entries()].map(([nombre, total]) => ({ nombre, total }));
}
