// Dominio 9 - GOBIERNO, SEGURIDAD, AUDITORÍA E INTEGRACIÓN TRANSVERSAL
import { useRef, useState } from 'react';
import { NOMBRE_ROL, Rol } from '../../../1-dominio/gobierno';
import { CATALOGO_APIS } from '../../../3-adaptadores/controladores/controladores';
import { EncabezadoDominio, Estado, Pestanas, Tabla, Tarjeta, fechaHora, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

export function Gobierno() {
  const d = DOMINIOS[8];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Identidades y accesos', 'Auditoría y trazabilidad', 'Integración (APIs y eventos)', 'Infraestructura y respaldo']}>
        {(p) => (p === 'Identidades y accesos' ? <Accesos /> : p === 'Auditoría y trazabilidad' ? <Auditoria /> : p === 'Integración (APIs y eventos)' ? <Integracion /> : <Infraestructura />)}
      </Pestanas>
    </div>
  );
}

function Accesos() {
  const { s, avisar } = useSistema();
  const usuarios = s.api.gobierno.usuarios();
  const permisos = Object.entries(s.api.gobierno.permisos());
  const roles = Object.keys(NOMBRE_ROL) as Rol[];
  return (
    <>
      <Tarjeta titulo="UC-015 Usuarios y roles">
        <Tabla filas={usuarios} columnas={[
          { titulo: 'Usuario', valor: (u) => <b>{u.nombre}</b> },
          { titulo: 'Rol', valor: (u) => (
            <select value={u.rol} onChange={(e) => avisar(s.api.gobierno.cambiarRol(u.id, e.target.value as Rol))}>
              {roles.map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}
            </select>
          ) },
          { titulo: 'Oficina', valor: (u) => u.ciudad },
          { titulo: 'Estado', valor: (u) => <Estado v={u.activo ? 'ACTIVA' : 'BLOQUEADA'} /> },
          { titulo: '', valor: (u) => <button className="btn chico" onClick={() => avisar(s.api.gobierno.cambiarEstado(u.id))}>{u.activo ? 'Desactivar' : 'Activar'}</button> },
        ]} />
        <p className="ayuda">Autenticación con PIN + segundo factor (MFA). En la nube: Amazon Cognito. Solo el Oficial de seguridad y el Administrador de TI pueden cambiar usuarios.</p>
      </Tarjeta>
      <Tarjeta titulo="Matriz de permisos (control de acceso por rol)">
        <div className="tabla-contenedor">
          <table className="matriz">
            <thead>
              <tr><th>Acción</th>{roles.map((r) => <th key={r} className="vertical"><span>{NOMBRE_ROL[r]}</span></th>)}</tr>
            </thead>
            <tbody>
              {permisos.map(([accion, rs]) => (
                <tr key={accion}><td><code>{accion}</code></td>{roles.map((r) => <td key={r} className="centro">{rs.includes(r) ? '✔' : ''}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
    </>
  );
}

function Auditoria() {
  const { s } = useSistema();
  const [filtro, setFiltro] = useState('');
  const reg = s.api.gobierno.auditoria().filter((a) => !filtro || a.resultado === filtro);
  return (
    <Tarjeta titulo={`UC-019 Bitácora de auditoría (${reg.length})`} extra={
      <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
        <option value="">Todos</option><option>OK</option><option>DENEGADO</option><option>ERROR</option>
      </select>
    }>
      <p className="ayuda">Cada caso de uso deja registro de quién, cuándo, qué hizo y el resultado (incluye intentos denegados).</p>
      <Tabla filas={reg} max={80} vacio="Aún no hay acciones registradas en esta sesión" columnas={[
        { titulo: 'Fecha', valor: (a) => fechaHora(a.fecha) },
        { titulo: 'Usuario', valor: (a) => a.usuario },
        { titulo: 'Rol', valor: (a) => NOMBRE_ROL[a.rol as Rol] ?? a.rol },
        { titulo: 'Acción', valor: (a) => <code>{a.accion}</code> },
        { titulo: 'Detalle', valor: (a) => <small>{a.detalle}</small> },
        { titulo: 'Resultado', valor: (a) => <Estado v={a.resultado} /> },
      ]} />
    </Tarjeta>
  );
}

function Integracion() {
  const { s } = useSistema();
  const eventos = s.api.gobierno.eventos();
  const conteo = Object.entries(eventos.reduce<Record<string, number>>((m, e) => ({ ...m, [e.topico]: (m[e.topico] ?? 0) + 1 }), {}));
  return (
    <div className="dos-columnas">
      <Tarjeta titulo={`Bus de eventos (simula Amazon MSK / Kafka) – ${eventos.length} eventos`}>
        <div className="chips">{conteo.map(([t, n]) => <span key={t} className="chip">{t} · {n}</span>)}</div>
        <Tabla filas={eventos} max={30} columnas={[
          { titulo: 'Fecha', valor: (e) => fechaHora(e.fecha) },
          { titulo: 'Tópico', valor: (e) => <code>{e.topico}</code> },
          { titulo: 'Datos', valor: (e) => <code className="json">{JSON.stringify(e.datos).slice(0, 80)}…</code> },
        ]} />
        <p className="ayuda">Suscriptores: Contabilidad y Riesgos escuchan <code>operaciones.transaccion</code>; BI escucha todos los tópicos (*) para el Data Lake.</p>
      </Tarjeta>
      <Tarjeta titulo="Catálogo de APIs (API Gateway)">
        {CATALOGO_APIS.map((d) => (
          <details key={d.dominio} className="dw-tabla">
            <summary>{d.dominio} ({d.rutas.length})</summary>
            {d.rutas.map((r) => (
              <div key={r.metodo + r.ruta} className="api-ruta"><span className={'metodo ' + r.metodo}>{r.metodo}</span><code>{r.ruta}</code><small>{r.casoDeUso}</small></div>
            ))}
          </details>
        ))}
      </Tarjeta>
    </div>
  );
}

const MAPA_AWS = [
  ['Cloud Network', 'VPC, subredes, VPN, PrivateLink', 'Simulado (navegador)'],
  ['Seguridad perimetral', 'WAF, Network Firewall, Shield', 'Permisos por rol + MFA'],
  ['Balanceo', 'Application Load Balancer, API Gateway', 'Controladores = endpoints'],
  ['Aplicaciones', 'Microservicios en EKS', '9 módulos (uno por dominio)'],
  ['Bases de datos', 'RDS PostgreSQL, DynamoDB, ElastiCache', 'Repositorios + localStorage'],
  ['Integración', 'API Gateway, Amazon MSK (Kafka)', 'Bus de eventos en memoria'],
  ['Data Lake / BI', 'S3 + Lake Formation, Redshift, QuickSight', 'Data Lake, Warehouse y dashboards'],
  ['Observabilidad', 'CloudWatch, X-Ray, Security Hub', 'Auditoría + monitor de eventos'],
  ['Respaldo', 'AWS Backup, réplica en otra región', 'Exportar / restaurar respaldo JSON'],
];

function Infraestructura() {
  const { s, avisar } = useSistema();
  const archivo = useRef<HTMLInputElement>(null);
  const [confirmar, setConfirmar] = useState(false);
  const exportar = () => {
    const r = s.api.gobierno.exportar();
    if (avisar(r) && r.ok) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.datos], { type: 'application/json' }));
      a.download = `respaldo-erp-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    }
  };
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="Componentes de la solución cloud vs. prototipo">
        <Tabla filas={MAPA_AWS} columnas={[
          { titulo: 'Capa', valor: (m) => <b>{m[0]}</b> },
          { titulo: 'En AWS (diseño)', valor: (m) => m[1] },
          { titulo: 'En el prototipo', valor: (m) => m[2] },
        ]} />
      </Tarjeta>
      <Tarjeta titulo="UC-017 Respaldo y recuperación · UC-016 Infraestructura">
        <div className="botonera">
          <button className="btn primario" onClick={exportar}>Descargar respaldo</button>
          <button className="btn" onClick={() => archivo.current?.click()}>Restaurar respaldo</button>
          <input ref={archivo} type="file" accept=".json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) avisar(s.api.gobierno.restaurar(await f.text())); }} />
          <button className="btn" onClick={() => avisar(s.api.gobierno.avanzarTiempo(30))}>Simular +30 días</button>
          {!confirmar ? (
            <button className="btn peligro" onClick={() => setConfirmar(true)}>Reiniciar datos demo</button>
          ) : (
            <button className="btn peligro" onClick={() => { setConfirmar(false); s.api.gobierno.reiniciar(); }}>¿Seguro? Clic para confirmar</button>
          )}
        </div>
        <p className="ayuda">Fecha del sistema: <b>{fechaHora(s.reloj.ahora())}</b>. "Simular +30 días" sirve para ver cuotas vencidas, CDT por vencer e intereses. Estas acciones son del Administrador de TI.</p>
      </Tarjeta>
    </div>
  );
}
