import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './4-infraestructura/web/App';
import { ProveedorSistema } from './4-infraestructura/web/componentes/ui';
import { crearSistema } from './4-infraestructura/contenedor';
import './4-infraestructura/web/estilos.css';

const sistema = crearSistema();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProveedorSistema s={sistema}>
      <App />
    </ProveedorSistema>
  </StrictMode>,
);
