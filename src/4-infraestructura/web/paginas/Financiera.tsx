// Dominio 5 - GESTIÓN FINANCIERA
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Campo, EncabezadoDominio, KPI, Pestanas, Tabla, Tarjeta, fecha, millones, pct, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

export function Financiera() {
  const d = DOMINIOS[4];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Contabilidad', 'Tesorería', 'Presupuesto']}>
        {(p) => (p === 'Contabilidad' ? <Contabilidad /> : p === 'Tesorería' ? <Tesoreria /> : <Presupuesto />)}
      </Pestanas>
    </div>
  );
}

function Contabilidad() {
  const { s } = useSistema();
  const balance = s.api.financiera.balance();
  const asientos = s.api.financiera.asientos();
  const deb = balance.reduce((t, b) => t + b.debitos, 0);
  const cre = balance.reduce((t, b) => t + b.creditos, 0);
  const puc = s.api.financiera.puc();
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="UC-012 Balance de prueba" extra={<span className={Math.abs(deb - cre) < 1 ? 'pos' : 'neg'}>{Math.abs(deb - cre) < 1 ? '✓ Cuadrado (débitos = créditos)' : '✕ Descuadrado'}</span>}>
        <Tabla
          filas={balance}
          columnas={[
            { titulo: 'Cuenta PUC', valor: (b) => <b>{b.cuenta}</b> },
            { titulo: 'Nombre', valor: (b) => b.nombre },
            { titulo: 'Débitos', valor: (b) => pesos(b.debitos), derecha: true },
            { titulo: 'Créditos', valor: (b) => pesos(b.creditos), derecha: true },
            { titulo: 'Saldo', valor: (b) => pesos(b.saldo), derecha: true },
          ]}
        />
        <div className="totales">Totales: débitos {pesos(deb)} · créditos {pesos(cre)}</div>
      </Tarjeta>
      <Tarjeta titulo={`Libro diario (${asientos.length} asientos automáticos)`}>
        <div className="asientos">
          {asientos.slice(0, 25).map((a) => (
            <div key={a.id} className="asiento">
              <div className="asiento-cab"><b>{fecha(a.fecha)}</b> {a.descripcion}</div>
              {a.movimientos.map((m, i) => (
                <div key={i} className="asiento-mov">
                  <span className={m.credito ? 'sangria' : ''}>{m.cuenta} {puc[m.cuenta].nombre}</span>
                  <span>{m.debito ? pesos(m.debito) : ''}</span>
                  <span>{m.credito ? pesos(m.credito) : ''}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Tarjeta>
    </div>
  );
}

function Tesoreria() {
  const { s } = useSistema();
  const t = s.api.financiera.tesoreria();
  const datos = [
    { nombre: 'Activos', 'Caja y bancos': t.caja, Cartera: t.cartera },
    { nombre: 'Obligaciones', 'Depósitos (ahorro + corriente)': t.depositos, CDT: t.cdts },
  ];
  return (
    <>
      <div className="kpis">
        <KPI titulo="Caja y bancos" valor={millones(t.caja)} color="verde" />
        <KPI titulo="Depósitos de clientes" valor={millones(t.depositos)} />
        <KPI titulo="CDT" valor={millones(t.cdts)} color="morado" />
        <KPI titulo="Cartera colocada" valor={millones(t.cartera)} color="amarillo" />
        <KPI titulo="Índice de liquidez" valor={pct(t.indiceLiquidez * 100)} nota="Caja / (depósitos + CDT)" color={t.indiceLiquidez >= 0.2 ? 'verde' : 'rojo'} />
      </div>
      <Tarjeta titulo="Posición de liquidez">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={datos} layout="vertical" margin={{ left: 30 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" tickFormatter={(v) => millones(v)} />
            <YAxis type="category" dataKey="nombre" />
            <Tooltip formatter={(v) => pesos(Number(v))} />
            <Legend />
            <Bar isAnimationActive={false} dataKey="Caja y bancos" stackId="a" fill="#16a34a" />
            <Bar isAnimationActive={false} dataKey="Cartera" stackId="a" fill="#7c3aed" />
            <Bar isAnimationActive={false} dataKey="Depósitos (ahorro + corriente)" stackId="a" fill="#2563eb" />
            <Bar isAnimationActive={false} dataKey="CDT" stackId="a" fill="#0891b2" />
          </BarChart>
        </ResponsiveContainer>
        <p className="ayuda">Flujos acumulados: entradas en efectivo {pesos(t.entradas)} · salidas (retiros y ACH) {pesos(t.salidas)}.</p>
      </Tarjeta>
    </>
  );
}

function Presupuesto() {
  const { s, avisar } = useSistema();
  const rubros = s.api.financiera.presupuesto();
  const puc = s.api.financiera.puc();
  const [f, setF] = useState({ rubro: '', cuenta: '4102', valor: '' });
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="Presupuesto vs. ejecución">
        <Tabla
          filas={rubros}
          columnas={[
            { titulo: 'Rubro', valor: (r) => <b>{r.rubro}</b> },
            { titulo: 'Cuenta', valor: (r) => `${r.cuentaPUC} ${puc[r.cuentaPUC].nombre}` },
            { titulo: 'Presupuesto anual', valor: (r) => pesos(r.valorAnual), derecha: true },
            { titulo: 'Ejecutado', valor: (r) => pesos(r.ejecutado), derecha: true },
            { titulo: 'Avance', valor: (r) => <div className="mini-barra"><div style={{ width: `${Math.min(r.porcentaje, 100)}%` }} /><span>{pct(r.porcentaje)}</span></div> },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Agregar rubro (Director financiero)">
        <Campo label="Rubro"><input value={f.rubro} onChange={(e) => setF({ ...f, rubro: e.target.value })} /></Campo>
        <Campo label="Cuenta PUC">
          <select value={f.cuenta} onChange={(e) => setF({ ...f, cuenta: e.target.value })}>
            {Object.entries(puc).map(([k, v]) => <option key={k} value={k}>{k} {v.nombre}</option>)}
          </select>
        </Campo>
        <Campo label="Valor anual"><input type="number" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Campo>
        <button className="btn primario" onClick={() => avisar(s.api.financiera.crearRubro(f.rubro, f.cuenta, f.valor))}>Agregar</button>
      </Tarjeta>
    </div>
  );
}
