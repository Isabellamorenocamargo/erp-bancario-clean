import { ComponentType, useState } from 'react';
import { NOMBRE_ROL } from '../../1-dominio/gobierno';
import { fechaHora, useSistema } from './componentes/ui';
import { DOMINIOS } from './dominios';
import { Analitica } from './paginas/Analitica';
import { Canales } from './paginas/Canales';
import { Captacion } from './paginas/Captacion';
import { Clientes } from './paginas/Clientes';
import { Colocacion } from './paginas/Colocacion';
import { Financiera } from './paginas/Financiera';
import { Gobierno } from './paginas/Gobierno';
import { Inicio } from './paginas/Inicio';
import { Login } from './paginas/Login';
import { Operaciones } from './paginas/Operaciones';
import { Riesgos } from './paginas/Riesgos';

const PAGINAS: Record<string, ComponentType> = {
  captacion: Captacion, colocacion: Colocacion, clientes: Clientes, riesgos: Riesgos, financiera: Financiera,
  operaciones: Operaciones, canales: Canales, analitica: Analitica, gobierno: Gobierno,
};

export function App() {
  const { s } = useSistema();
  const [pagina, setPagina] = useState('inicio');
  const [, refrescar] = useState(0);
  const usuario = s.api.gobierno.usuarioActual();
  if (!usuario) return <Login />;
  const Pagina = PAGINAS[pagina];
  return (
    <div className="app">
      <aside className="menu">
        <div className="logo" onClick={() => setPagina('inicio')}><span>ERP</span> Bancario Cloud</div>
        <button className={'item' + (pagina === 'inicio' ? ' activo' : '')} onClick={() => setPagina('inicio')}>
          <span className="n">⌂</span> Inicio
        </button>
        <div className="seccion">Arquitectura funcional</div>
        {DOMINIOS.map((d) => (
          <button key={d.id} className={'item' + (pagina === d.id ? ' activo' : '')} onClick={() => setPagina(d.id)}>
            <span className="n">{d.numero}</span> {d.id === 'gobierno' ? 'Gobierno y seguridad' : d.titulo}
          </button>
        ))}
        <div className="pie-menu">Prototipo · Clean Architecture<br />Diseño de Software 2026-30</div>
      </aside>
      <main>
        <header className="barra">
          <div className="fecha">📅 {fechaHora(s.reloj.ahora())}</div>
          <div className="usuario">
            <div>
              <b>{usuario.nombre}</b>
              <small>{NOMBRE_ROL[usuario.rol]} · {usuario.ciudad}</small>
            </div>
            <button className="btn chico" onClick={() => { s.api.gobierno.cerrarSesion(); setPagina('inicio'); refrescar((n) => n + 1); }}>Salir</button>
          </div>
        </header>
        {pagina === 'inicio' || !Pagina ? <Inicio ir={setPagina} /> : <Pagina />}
      </main>
    </div>
  );
}
