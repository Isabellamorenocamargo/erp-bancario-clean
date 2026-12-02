// CAPA 4 - FRAMEWORKS (React): componentes visuales reutilizables.
import { ReactNode, createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { Sistema } from '../../contenedor';
import type { Resultado } from '../../../3-adaptadores/controladores/resultado';

export const pesos = (n: number | undefined) => (n === undefined ? '-' : '$' + Math.round(n).toLocaleString('es-CO'));
export const millones = (n: number) => '$' + (n / 1_000_000).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M';
export const fecha = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const fechaHora = (iso?: string) => (iso ? new Date(iso).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '-');
export const pct = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 1 }) + '%';

// ---------- Contexto del sistema ----------
interface Ctx {
  s: Sistema;
  avisar: (r: Resultado<unknown>) => boolean;
}
const SistemaCtx = createContext<Ctx>(null as never);
export function ProveedorSistema({ s, children }: { s: Sistema; children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; ok: boolean; texto: string }[]>([]);
  useSyncExternalStore((cb) => { const off = s.almacen.alCambiar(cb); return () => { off(); }; }, () => s.almacen.version);
  const avisar = (r: Resultado<unknown>) => {
    if (r.mensaje) {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, ok: r.ok, texto: r.mensaje }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
    }
    return r.ok;
  };
  return (
    <SistemaCtx.Provider value={{ s, avisar }}>
      {children}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={'toast ' + (t.ok ? 'ok' : 'error')}>{t.ok ? '✓ ' : '✕ '}{t.texto}</div>
        ))}
      </div>
    </SistemaCtx.Provider>
  );
}
export const useSistema = () => useContext(SistemaCtx);

// ---------- Componentes ----------
export function Tarjeta({ titulo, extra, children, className = '' }: { titulo?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={'tarjeta ' + className}>
      {(titulo || extra) && (
        <header>
          <h3>{titulo}</h3>
          <div>{extra}</div>
        </header>
      )}
      {children}
    </section>
  );
}

export function KPI({ titulo, valor, nota, color = 'azul' }: { titulo: string; valor: ReactNode; nota?: string; color?: string }) {
  return (
    <div className={'kpi ' + color}>
      <span>{titulo}</span>
      <strong>{valor}</strong>
      {nota && <small>{nota}</small>}
    </div>
  );
}

export interface Columna<T> {
  titulo: string;
  valor: (fila: T) => ReactNode;
  derecha?: boolean;
}
export function Tabla<T>({ filas, columnas, vacio = 'Sin registros', max }: { filas: T[]; columnas: Columna<T>[]; vacio?: string; max?: number }) {
  const ver = max ? filas.slice(0, max) : filas;
  return (
    <div className="tabla-contenedor">
      <table>
        <thead>
          <tr>{columnas.map((c) => <th key={c.titulo} className={c.derecha ? 'der' : ''}>{c.titulo}</th>)}</tr>
        </thead>
        <tbody>
          {ver.length === 0 && (
            <tr><td colSpan={columnas.length} className="vacio">{vacio}</td></tr>
          )}
          {ver.map((f, i) => (
            <tr key={i}>{columnas.map((c) => <td key={c.titulo} className={c.derecha ? 'der' : ''}>{c.valor(f)}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {max && filas.length > max && <div className="mas">Mostrando {max} de {filas.length}</div>}
    </div>
  );
}

export function Pestanas({ pestanas, children }: { pestanas: string[]; children: (activa: string) => ReactNode }) {
  const [activa, setActiva] = useState(pestanas[0]);
  return (
    <div>
      <nav className="pestanas">
        {pestanas.map((p) => (
          <button key={p} className={p === activa ? 'activa' : ''} onClick={() => setActiva(p)}>{p}</button>
        ))}
      </nav>
      <div className="contenido-pestana">{children(activa)}</div>
    </div>
  );
}

const COLORES: Record<string, string> = {
  APROBADO: 'verde', ACTIVA: 'verde', VIGENTE: 'verde', DESEMBOLSADO: 'azul', PAGADO: 'gris', PAGADA: 'gris', OK: 'verde', CERRADA: 'gris', CERRADO: 'gris',
  PENDIENTE: 'amarillo', SOLICITADO: 'amarillo', PREAPROBADO: 'morado', ABIERTA: 'rojo', ABIERTO: 'rojo', RECHAZADO: 'rojo', DENEGADO: 'rojo', ERROR: 'rojo',
  BLOQUEADA: 'rojo', REDIMIDO: 'gris', BAJO: 'verde', MEDIO: 'amarillo', ALTO: 'rojo', ALTA: 'rojo', MEDIA: 'amarillo', BAJA: 'verde', AML: 'rojo', FRAUDE: 'rojo',
};
export function Estado({ v }: { v?: string }) {
  if (!v) return <>-</>;
  const color = COLORES[v] ?? (v.includes('DÍAS') || v === 'VENCIDA' ? 'rojo' : v === 'AL DÍA' ? 'verde' : v === 'VENCIDO' ? 'amarillo' : 'gris');
  return <span className={'badge ' + color}>{v.replace(/_/g, ' ')}</span>;
}

export function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Modal({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onCerrar]);
  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>{titulo}</h3>
          <button className="btn-icono" onClick={onCerrar}>✕</button>
        </header>
        <div className="modal-cuerpo">{children}</div>
      </div>
    </div>
  );
}

export function EncabezadoDominio({ numero, titulo, componentes, casos }: { numero: number; titulo: string; componentes: string[]; casos: string }) {
  return (
    <div className="encabezado-dominio">
      <div className="num">{numero}</div>
      <div>
        <h2>{titulo}</h2>
        <p>
          {componentes.map((c) => <span key={c} className="chip">{c}</span>)}
          <span className="uc">{casos}</span>
        </p>
      </div>
    </div>
  );
}

/** Selector de cliente reutilizable. */
export function SelectorCliente({ valor, onChange, filtro }: { valor: string; onChange: (v: string) => void; filtro?: (c: { estadoKYC: string; tipo: string }) => boolean }) {
  const { s } = useSistema();
  const clientes = s.api.clientes.listar().filter((c) => (filtro ? filtro(c) : true));
  return (
    <select value={valor} onChange={(e) => onChange(e.target.value)}>
      <option value="">Seleccione un cliente…</option>
      {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.tipo === 'EMPRESA' ? 'NIT' : 'CC'} {c.documento})</option>)}
    </select>
  );
}

export function SelectorCuenta({ clienteId, valor, onChange, tipo }: { clienteId: string; valor: string; onChange: (v: string) => void; tipo?: string }) {
  const { s } = useSistema();
  const cuentas = s.api.captacion.cuentas(clienteId || undefined).filter((c) => (tipo ? c.tipo === tipo : true));
  return (
    <select value={valor} onChange={(e) => onChange(e.target.value)}>
      <option value="">Seleccione una cuenta…</option>
      {cuentas.map((c) => <option key={c.id} value={c.id}>{c.tipo === 'AHORRO' ? 'Ahorros' : 'Corriente'} {c.numero} — {pesos(c.saldo)}</option>)}
    </select>
  );
}
