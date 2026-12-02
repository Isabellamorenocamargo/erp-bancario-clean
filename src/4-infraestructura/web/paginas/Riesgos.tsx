// Dominio 4 - RIESGOS
import { useState } from 'react';
import { Severidad, UMBRAL_AML } from '../../../1-dominio/riesgos';
import { Campo, EncabezadoDominio, Estado, KPI, Modal, Pestanas, SelectorCliente, Tabla, Tarjeta, fecha, fechaHora, pct, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

export function Riesgos() {
  const d = DOMINIOS[3];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Riesgo crediticio', 'Riesgo operacional', 'Fraude y AML', 'Informe regulatorio']}>
        {(p) => (p === 'Riesgo crediticio' ? <Crediticio /> : p === 'Riesgo operacional' ? <Operacional /> : p === 'Fraude y AML' ? <AML /> : <Informe />)}
      </Pestanas>
    </div>
  );
}

function Crediticio() {
  const { s } = useSistema();
  const [cliente, setCliente] = useState(s.api.clientes.listar()[0]?.id ?? '');
  const perfil = cliente ? s.api.riesgos.perfil(cliente) : null;
  const creditos = s.api.colocacion.creditos().filter((c) => c.score);
  const niveles = ['BAJO', 'MEDIO', 'ALTO'].map((n) => ({ n, c: creditos.filter((c) => c.nivelRiesgo === n).length }));
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="UC-013 Consulta de perfil crediticio">
        <Campo label="Cliente"><SelectorCliente valor={cliente} onChange={setCliente} /></Campo>
        {perfil?.ok && (
          <div className="kpis">
            <KPI titulo="Score central de riesgo" valor={perfil.datos.score} />
            <KPI titulo="Nivel de riesgo" valor={<Estado v={perfil.datos.nivel} />} color="amarillo" />
            <KPI titulo="Prob. de incumplimiento" valor={pct(perfil.datos.pd * 100)} nota="Modelo logístico" color="rojo" />
            <KPI titulo="Listas restrictivas" valor={perfil.datos.enLista ? 'REPORTADO' : 'Sin reporte'} color={perfil.datos.enLista ? 'rojo' : 'verde'} />
          </div>
        )}
      </Tarjeta>
      <Tarjeta titulo="Créditos evaluados por nivel de riesgo">
        <Tabla filas={creditos} columnas={[
          { titulo: 'Crédito', valor: (c) => c.numero },
          { titulo: 'Cliente', valor: (c) => s.api.clientes.listar().find((x) => x.id === c.clienteId)?.nombre },
          { titulo: 'Score', valor: (c) => c.score, derecha: true },
          { titulo: 'Nivel', valor: (c) => <Estado v={c.nivelRiesgo} /> },
          { titulo: 'Resultado', valor: (c) => <Estado v={c.estado} /> },
        ]} />
        <div className="barras">
          {niveles.map((x) => (
            <div key={x.n}>
              <span><Estado v={x.n} /></span>
              <div className="barra"><div style={{ width: `${creditos.length ? (x.c / creditos.length) * 100 : 0}%` }} className={x.n.toLowerCase()} /></div>
              <b>{x.c}</b>
            </div>
          ))}
        </div>
        <p className="ayuda">Score ≥ 750 riesgo bajo · 650–749 medio · menor a 650 alto · menor a 550 se rechaza.</p>
      </Tarjeta>
    </div>
  );
}

function Operacional() {
  const { s, avisar } = useSistema();
  const [f, setF] = useState({ proceso: '', descripcion: '', severidad: 'MEDIA' as Severidad, perdida: '' });
  const inc = s.api.riesgos.incidentes();
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="Eventos de riesgo operacional">
        <Tabla
          filas={inc}
          columnas={[
            { titulo: 'Fecha', valor: (i) => fecha(i.fecha) },
            { titulo: 'Proceso', valor: (i) => <b>{i.proceso}</b> },
            { titulo: 'Descripción', valor: (i) => i.descripcion },
            { titulo: 'Severidad', valor: (i) => <Estado v={i.severidad} /> },
            { titulo: 'Pérdida', valor: (i) => pesos(i.perdidaEstimada), derecha: true },
            { titulo: 'Estado', valor: (i) => <Estado v={i.estado} /> },
            { titulo: '', valor: (i) => i.estado === 'ABIERTO' && <button className="btn chico" onClick={() => avisar(s.api.riesgos.cerrarIncidente(i.id))}>Cerrar</button> },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Registrar incidente">
        <Campo label="Proceso afectado"><input value={f.proceso} onChange={(e) => setF({ ...f, proceso: e.target.value })} placeholder="Ej. Canal web" /></Campo>
        <Campo label="Descripción"><textarea value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Campo>
        <div className="fila">
          <Campo label="Severidad">
            <select value={f.severidad} onChange={(e) => setF({ ...f, severidad: e.target.value as Severidad })}>
              <option>BAJA</option><option>MEDIA</option><option>ALTA</option>
            </select>
          </Campo>
          <Campo label="Pérdida estimada"><input type="number" value={f.perdida} onChange={(e) => setF({ ...f, perdida: e.target.value })} /></Campo>
        </div>
        <button className="btn primario" onClick={() => avisar(s.api.riesgos.registrarIncidente(f.proceso, f.descripcion, f.severidad, f.perdida))}>Registrar</button>
      </Tarjeta>
    </div>
  );
}

function AML() {
  const { s, avisar } = useSistema();
  const clientes = s.api.clientes.listar();
  const alertas = s.api.riesgos.alertas();
  const [cerrar, setCerrar] = useState<string | null>(null);
  const [gestion, setGestion] = useState('');
  return (
    <div className="dos-columnas">
      <Tarjeta titulo={`Alertas de fraude y AML (${alertas.filter((a) => a.estado === 'ABIERTA').length} abiertas)`}>
        <Tabla
          filas={alertas}
          max={40}
          columnas={[
            { titulo: 'Fecha', valor: (a) => fechaHora(a.fecha) },
            { titulo: 'Tipo', valor: (a) => <Estado v={a.tipo} /> },
            { titulo: 'Cliente', valor: (a) => clientes.find((c) => c.id === a.clienteId)?.nombre ?? '-' },
            { titulo: 'Descripción', valor: (a) => <small>{a.descripcion}</small> },
            { titulo: 'Valor', valor: (a) => pesos(a.valor), derecha: true },
            { titulo: 'Estado', valor: (a) => <span title={a.gestion}><Estado v={a.estado} /></span> },
            { titulo: '', valor: (a) => a.estado === 'ABIERTA' && <button className="btn chico" onClick={() => { setCerrar(a.id); setGestion(''); }}>Gestionar</button> },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Reglas automáticas">
        <ul className="lista">
          <li>AML: toda operación ≥ {pesos(UMBRAL_AML)} genera alerta y reporte a la UIAF.</li>
          <li>Fraude: retiro o transferencia ≥ $5.000.000 que se lleve más del 80% del saldo.</li>
          <li>Las reglas se ejecutan solas: Riesgos está suscrito al evento <code>operaciones.transaccion</code>.</li>
        </ul>
        <h4>Lista restrictiva (gateway externo)</h4>
        <Tabla filas={s.api.riesgos.listaRestrictiva()} columnas={[{ titulo: 'Documento', valor: (l) => l.documento }, { titulo: 'Nombre', valor: (l) => l.nombre }, { titulo: 'Motivo', valor: (l) => l.motivo }]} />
      </Tarjeta>
      {cerrar && (
        <Modal titulo="Gestionar alerta" onCerrar={() => setCerrar(null)}>
          <Campo label="Gestión realizada"><textarea value={gestion} onChange={(e) => setGestion(e.target.value)} placeholder="Ej. Se verificó origen de fondos con soporte" /></Campo>
          <button className="btn primario" onClick={() => avisar(s.api.riesgos.cerrarAlerta(cerrar, gestion)) && setCerrar(null)}>Cerrar alerta</button>
        </Modal>
      )}
    </div>
  );
}

function Informe() {
  const { s } = useSistema();
  const r = s.api.riesgos.informeRegulatorio();
  return (
    <Tarjeta titulo="UC-014 Informe regulatorio (Superfinanciera / UIAF)" extra={<small>Generado {fechaHora(r.generado)}</small>}>
      <div className="kpis">
        <KPI titulo="Operaciones sobre umbral" valor={r.operacionesSobreUmbral} />
        <KPI titulo="Valor reportado" valor={pesos(r.valorReportado)} color="morado" />
        <KPI titulo="Alertas AML" valor={r.alertasAML} color="rojo" />
        <KPI titulo="Alertas de fraude" valor={r.alertasFraude} color="amarillo" />
        <KPI titulo="Incidentes abiertos" valor={r.incidentesAbiertos} color="gris" />
      </div>
      <Tabla
        filas={r.detalle}
        columnas={[
          { titulo: 'Fecha', valor: (t) => fecha(t.fecha) },
          { titulo: 'Tipo', valor: (t) => t.tipo.replace(/_/g, ' ') },
          { titulo: 'Detalle', valor: (t) => t.descripcion },
          { titulo: 'Canal', valor: (t) => t.canal },
          { titulo: 'Valor', valor: (t) => pesos(t.valor), derecha: true },
        ]}
      />
    </Tarjeta>
  );
}
