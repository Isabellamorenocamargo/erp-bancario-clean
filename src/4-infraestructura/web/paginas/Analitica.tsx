// Dominio 8 - BI Y ANALÍTICA
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EncabezadoDominio, KPI, Pestanas, Tabla, Tarjeta, fechaHora, millones, pct, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

const COL = ['#2563eb', '#7c3aed', '#16a34a', '#f59e0b', '#dc2626', '#0891b2', '#db2777'];

export function Analitica() {
  const d = DOMINIOS[7];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Dashboards', 'Data Lake / Warehouse', 'Modelos predictivos']}>
        {(p) => (p === 'Dashboards' ? <Dashboards /> : p === 'Data Lake / Warehouse' ? <Datos /> : <Modelos />)}
      </Pestanas>
    </div>
  );
}

function Dashboards() {
  const { s } = useSistema();
  const k = s.api.analitica.kpis();
  const dw = s.api.analitica.dataWarehouse();
  return (
    <>
      <div className="kpis">
        <KPI titulo="Clientes" valor={k.clientes} nota={`${k.personas} personas · ${k.empresas} empresas`} />
        <KPI titulo="Captaciones" valor={millones(k.captaciones)} color="verde" />
        <KPI titulo="Cartera" valor={millones(k.cartera)} color="morado" />
        <KPI titulo="Índice de mora" valor={pct(k.indiceMora)} color="rojo" />
        <KPI titulo="Transacciones" valor={k.transacciones} color="amarillo" />
      </div>
      <div className="dos-iguales">
        <Tarjeta titulo="Captaciones por producto">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie isAnimationActive={false} data={dw.captacionesPorTipo} dataKey="total" nameKey="nombre" outerRadius={90} label={(e) => String((e as { nombre?: string }).nombre ?? "")}>
                {dw.captacionesPorTipo.map((_, i) => <Cell key={i} fill={COL[i]} />)}
              </Pie>
              <Tooltip formatter={(v) => pesos(Number(v))} />
            </PieChart>
          </ResponsiveContainer>
        </Tarjeta>
        <Tarjeta titulo="Cartera por tipo de crédito">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={dw.carteraPorTipo}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="nombre" fontSize={11} />
              <YAxis tickFormatter={(v) => millones(v)} fontSize={11} width={70} />
              <Tooltip formatter={(v) => pesos(Number(v))} />
              <Bar isAnimationActive={false} dataKey="total" name="Saldo" fill="#7c3aed" />
            </BarChart>
          </ResponsiveContainer>
        </Tarjeta>
        <Tarjeta titulo="Captaciones por ciudad">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={dw.captacionesPorCiudad}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="nombre" fontSize={11} />
              <YAxis tickFormatter={(v) => millones(v)} fontSize={11} width={70} />
              <Tooltip formatter={(v) => pesos(Number(v))} />
              <Bar isAnimationActive={false} dataKey="total" name="Saldo" fill="#16a34a" />
            </BarChart>
          </ResponsiveContainer>
        </Tarjeta>
        <Tarjeta titulo="Valor transado por canal">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie isAnimationActive={false} data={dw.transaccionesPorCanal} dataKey="total" nameKey="nombre" innerRadius={50} outerRadius={90} label={(e) => String((e as { nombre?: string }).nombre ?? "")}>
                {dw.transaccionesPorCanal.map((_, i) => <Cell key={i} fill={COL[i % COL.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => pesos(Number(v))} />
            </PieChart>
          </ResponsiveContainer>
        </Tarjeta>
      </div>
    </>
  );
}

function descargar(nombre: string, contenido: string, tipo: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
}

function Datos() {
  const { s } = useSistema();
  const lake = s.api.analitica.dataLake();
  const dw = s.api.analitica.dataWarehouse();
  const [topico, setTopico] = useState('');
  const topicos = [...new Set(lake.map((l) => l.topico))];
  const filtrado = lake.filter((l) => !topico || l.topico === topico);
  const tablas = Object.entries(dw) as [string, { nombre: string; total: number }[]][];
  return (
    <div className="dos-columnas">
      <Tarjeta titulo={`Data Lake – datos crudos (${lake.length} registros)`} extra={
        <div className="acciones">
          <select value={topico} onChange={(e) => setTopico(e.target.value)}>
            <option value="">Todos los tópicos</option>
            {topicos.map((t) => <option key={t}>{t}</option>)}
          </select>
          <button className="btn chico" onClick={() => descargar('data-lake.json', JSON.stringify(filtrado, null, 2), 'application/json')}>Exportar JSON</button>
        </div>
      }>
        <p className="ayuda">Todos los eventos del bus se guardan sin transformar (en la nube: Amazon S3 + Lake Formation).</p>
        <Tabla filas={filtrado} max={25} columnas={[
          { titulo: 'Fecha', valor: (l) => fechaHora(l.fecha) },
          { titulo: 'Tópico', valor: (l) => <code>{l.topico}</code> },
          { titulo: 'Datos', valor: (l) => <code className="json">{JSON.stringify(l.datos).slice(0, 90)}…</code> },
        ]} />
      </Tarjeta>
      <Tarjeta titulo="Data Warehouse – tablas agregadas">
        <p className="ayuda">Datos limpios y resumidos para reportes (en la nube: Amazon Redshift).</p>
        {tablas.map(([nombre, filas]) => (
          <details key={nombre} className="dw-tabla">
            <summary>{nombre.replace(/([A-Z])/g, ' $1').toLowerCase()} ({filas.length})</summary>
            <Tabla filas={filas} columnas={[{ titulo: 'Dimensión', valor: (f) => f.nombre }, { titulo: 'Valor', valor: (f) => (f.total > 1000 ? pesos(f.total) : f.total), derecha: true }]} />
            <button className="btn chico" onClick={() => descargar(`${nombre}.csv`, 'dimension,valor\n' + filas.map((f) => `"${f.nombre}",${f.total}`).join('\n'), 'text/csv')}>Descargar CSV</button>
          </details>
        ))}
      </Tarjeta>
    </div>
  );
}

function Modelos() {
  const { s } = useSistema();
  const p = s.api.analitica.pronostico(3);
  const riesgo = s.api.analitica.riesgoCartera().sort((a, b) => b.pd - a.pd);
  return (
    <div className="dos-iguales">
      <Tarjeta titulo="Pronóstico de captaciones (regresión lineal)">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={p.serie}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="mes" fontSize={11} />
            <YAxis tickFormatter={(v) => millones(v)} fontSize={11} width={75} />
            <Tooltip formatter={(v) => pesos(Number(v))} />
            <Legend />
            <Line isAnimationActive={false} dataKey="valor" name="Real" stroke="#2563eb" strokeWidth={2} />
            <Line isAnimationActive={false} dataKey="pronostico" name="Pronóstico" stroke="#f59e0b" strokeDasharray="6 4" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
        <p className="ayuda">Tendencia: las captaciones crecen en promedio <b>{pesos(p.pendiente)}</b> por mes.</p>
      </Tarjeta>
      <Tarjeta titulo="Probabilidad de incumplimiento por crédito">
        <Tabla filas={riesgo} columnas={[
          { titulo: 'Crédito', valor: (r) => r.numero },
          { titulo: 'Cliente', valor: (r) => r.cliente },
          { titulo: 'Score', valor: (r) => r.score, derecha: true },
          { titulo: 'PD', valor: (r) => pct(r.pd * 100), derecha: true },
          { titulo: 'Pérdida esperada', valor: (r) => pesos(r.perdidaEsperada), derecha: true },
        ]} />
        <p className="ayuda">PD = 1 / (1 + e^((score − 600)/50)). Pérdida esperada = PD × saldo × 45% (pérdida dado incumplimiento).</p>
      </Tarjeta>
    </div>
  );
}
