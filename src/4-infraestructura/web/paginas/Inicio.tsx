import { NOMBRE_ROL } from '../../../1-dominio/gobierno';
import { KPI, Tarjeta, millones, pct, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

export function Inicio({ ir }: { ir: (id: string) => void }) {
  const { s } = useSistema();
  const u = s.api.gobierno.usuarioActual()!;
  const k = s.api.analitica.kpis();
  return (
    <div className="pagina">
      <div className="bienvenida">
        <div>
          <h2>Hola, {u.nombre.split(' ')[0]}</h2>
          <p>Rol: <b>{NOMBRE_ROL[u.rol]}</b> · Oficina {u.ciudad}</p>
        </div>
      </div>
      <div className="kpis">
        <KPI titulo="Clientes" valor={k.clientes} nota={`${k.personas} personas · ${k.empresas} empresas`} />
        <KPI titulo="Captaciones" valor={millones(k.captaciones)} nota="Cuentas + CDT" color="verde" />
        <KPI titulo="Cartera" valor={millones(k.cartera)} nota={`Mora ${pct(k.indiceMora)}`} color="morado" />
        <KPI titulo="Créditos por gestionar" valor={k.creditosPendientes} color="amarillo" />
        <KPI titulo="Alertas abiertas" valor={k.alertasAbiertas} nota="Fraude y AML" color="rojo" />
      </div>
      <Tarjeta titulo="Arquitectura funcional del ERP bancario">
        <div className="grid-dominios">
          {DOMINIOS.map((d) => (
            <button key={d.id} className="dominio-card" onClick={() => ir(d.id)}>
              <span className="num">{d.numero}</span>
              <b>{d.titulo}</b>
              <small>{d.componentes.join(' · ')}</small>
            </button>
          ))}
        </div>
      </Tarjeta>
      <Tarjeta titulo="¿Cómo está organizado el prototipo? (Clean Architecture)">
        <div className="capas">
          <div className="capa c4"><b>4. Infraestructura y frameworks</b><span>React, almacenamiento, bus de eventos (simula AWS: RDS, MSK, S3)</span></div>
          <div className="capa c3"><b>3. Adaptadores</b><span>Controladores por dominio, repositorios y gateways externos</span></div>
          <div className="capa c2"><b>2. Casos de uso</b><span>UC-001 a UC-020, permisos y auditoría</span></div>
          <div className="capa c1"><b>1. Entidades</b><span>Cliente, Cuenta, CDT, Crédito, Asiento… y sus reglas de negocio</span></div>
        </div>
      </Tarjeta>
    </div>
  );
}
