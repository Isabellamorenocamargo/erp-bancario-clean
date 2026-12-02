// Dominio 7 - CANALES DIGITALES: los tres canales usan los MISMOS casos de uso (eso es Clean Architecture:
// cambia el adaptador de entrada / la interfaz, no la lógica de negocio).
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Campo, EncabezadoDominio, Pestanas, Tabla, Tarjeta, fechaHora, millones, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';
import { Simulador } from './Colocacion';
import { FormRecaudo, FormTransferencia } from './Operaciones';

export function Canales() {
  const d = DOMINIOS[6];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Web corporativa', 'App móvil', 'Portal empresarial', 'Administrar canales']}>
        {(p) => (p === 'Web corporativa' ? <Web /> : p === 'App móvil' ? <AppMovil /> : p === 'Portal empresarial' ? <Portal /> : <Admin />)}
      </Pestanas>
    </div>
  );
}

function Web() {
  const { s } = useSistema();
  return (
    <div className="web-corp">
      <div className="hero">
        <h2>Tu banco, en las 5 ciudades y en tu bolsillo</h2>
        <p>Cuentas sin cuota de manejo, CDT hasta 11% EA y créditos con respuesta inmediata.</p>
      </div>
      <div className="grid-productos">
        <div><b>Cuenta de ahorros</b><span>3% EA · apertura sin monto mínimo</span></div>
        <div><b>Cuenta corriente</b><span>Chequera digital y sobregiro</span></div>
        <div><b>CDT</b><span>90, 180 y 360 días · hasta 11% EA</span></div>
        {s.api.colocacion.productos().map((p) => <div key={p.tipo}><b>{p.nombre}</b><span>Desde {p.tasaEA * 100}% EA · hasta {p.plazoMaxMeses} meses</span></div>)}
      </div>
      <Tarjeta titulo="Simulador de crédito (público)">
        <Simulador conSolicitud={false} />
      </Tarjeta>
    </div>
  );
}

function AppMovil() {
  const { s } = useSistema();
  const u = s.api.gobierno.usuarioActual()!;
  const personas = s.api.clientes.listar().filter((c) => c.tipo === 'PERSONA' && c.estadoKYC === 'APROBADO');
  const [clienteId, setClienteId] = useState(u.clienteId ?? personas[0]?.id ?? '');
  const [vista, setVista] = useState<'inicio' | 'transferir' | 'pagar' | 'credito' | 'avisos'>('inicio');
  const cliente = s.api.clientes.listar().find((c) => c.id === clienteId);
  const cuentas = s.api.captacion.cuentas(clienteId);
  const creditos = s.api.colocacion.creditos(clienteId).filter((c) => c.estado === 'DESEMBOLSADO');
  const movs = cuentas.flatMap((c) => s.api.captacion.movimientos(c.id).map((m) => ({ ...m, entra: m.cuentaDestinoId === c.id }))).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);
  return (
    <div className="dos-columnas">
      <div className="telefono">
        <div className="tel-barra">9:41 <span>●●● 5G</span></div>
        <div className="tel-cab">
          <small>Hola,</small>
          <b>{cliente?.nombre.split(' ')[0]}</b>
        </div>
        <nav className="tel-nav">
          {(['inicio', 'transferir', 'pagar', 'credito', 'avisos'] as const).map((v) => (
            <button key={v} className={vista === v ? 'activa' : ''} onClick={() => setVista(v)}>{{ inicio: 'Inicio', transferir: 'Transferir', pagar: 'Pagar', credito: 'Crédito', avisos: 'Avisos' }[v]}</button>
          ))}
        </nav>
        <div className="tel-cuerpo">
          {vista === 'inicio' && (
            <>
              {cuentas.map((c) => (
                <div key={c.id} className="tel-cuenta">
                  <small>{c.tipo === 'AHORRO' ? 'Ahorros' : 'Corriente'} · {c.numero}</small>
                  <b>{pesos(c.saldo)}</b>
                </div>
              ))}
              {creditos.map((c) => (
                <div key={c.id} className="tel-cuenta credito">
                  <small>Crédito {c.numero}</small>
                  <b>{pesos(c.saldoCapital)}</b>
                  <small>Próxima cuota {pesos(c.cuotas.find((q) => q.estado === 'PENDIENTE')?.valor)}</small>
                </div>
              ))}
              <h5>Últimos movimientos</h5>
              {movs.map((m) => (
                <div key={m.id + m.entra} className="tel-mov">
                  <span>{m.descripcion}</span>
                  <b className={m.entra ? 'pos' : 'neg'}>{m.entra ? '+' : '-'}{pesos(m.valor)}</b>
                </div>
              ))}
            </>
          )}
          {vista === 'transferir' && <FormTransferencia key={clienteId} clienteFijo={clienteId} canal="APP_MOVIL" />}
          {vista === 'pagar' && <FormRecaudo key={clienteId} clienteFijo={clienteId} canal="APP_MOVIL" />}
          {vista === 'credito' && <Simulador key={clienteId} clienteFijo={clienteId} canal="APP_MOVIL" tipoInicial="LIBRE_INVERSION" />}
          {vista === 'avisos' && s.api.canales.notificaciones(clienteId).filter((n) => n.canal === 'SMS').slice(0, 10).map((n) => (
            <div key={n.id} className="tel-mov"><span>{n.mensaje}</span><small>{fechaHora(n.fecha)}</small></div>
          ))}
        </div>
      </div>
      <Tarjeta titulo="App móvil – clientes personas">
        {u.rol !== 'CLIENTE' && (
          <Campo label="Ver la app como el cliente">
            <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </Campo>
        )}
        <p className="ayuda">La app usa los mismos casos de uso que la oficina (transferir, pagar, solicitar crédito); las operaciones quedan registradas con canal <b>APP_MOVIL</b>. Si el usuario conectado no tiene permiso para una operación, el caso de uso la rechaza.</p>
      </Tarjeta>
    </div>
  );
}

function Portal() {
  const { s, avisar } = useSistema();
  const u = s.api.gobierno.usuarioActual()!;
  const empresas = s.api.clientes.listar().filter((c) => c.tipo === 'EMPRESA' && c.estadoKYC === 'APROBADO');
  const propia = empresas.find((e) => e.id === u.clienteId);
  const [empresaId, setEmpresaId] = useState(propia?.id ?? empresas[0]?.id ?? '');
  const cuentas = s.api.captacion.cuentas(empresaId);
  const [cuenta, setCuenta] = useState('');
  const [filas, setFilas] = useState([{ numeroCuenta: '', valor: '' }]);
  const total = filas.reduce((t, f) => t + (Number(f.valor) || 0), 0);
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="Portal empresarial – cuentas de la empresa" extra={!propia && (
        <select value={empresaId} onChange={(e) => { setEmpresaId(e.target.value); setCuenta(''); }}>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      )}>
        <Tabla filas={cuentas} columnas={[
          { titulo: 'Cuenta', valor: (c) => `${c.tipo === 'AHORRO' ? 'Ahorros' : 'Corriente'} ${c.numero}` },
          { titulo: 'Saldo', valor: (c) => pesos(c.saldo), derecha: true },
          { titulo: 'Disponible', valor: (c) => pesos(c.saldo + c.cupoSobregiro), derecha: true },
        ]} />
        <h4>Créditos empresariales</h4>
        <Tabla filas={s.api.colocacion.creditos(empresaId)} columnas={[
          { titulo: 'Crédito', valor: (c) => c.numero },
          { titulo: 'Tipo', valor: (c) => c.tipo.replace('_', ' ') },
          { titulo: 'Monto', valor: (c) => millones(c.monto), derecha: true },
          { titulo: 'Estado', valor: (c) => c.estado },
        ]} />
      </Tarjeta>
      <Tarjeta titulo="Pago de nómina / proveedores">
        <Campo label="Cuenta a debitar">
          <select value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
            <option value="">Seleccione…</option>
            {cuentas.map((c) => <option key={c.id} value={c.id}>{c.numero} — {pesos(c.saldo)}</option>)}
          </select>
        </Campo>
        {filas.map((f, i) => (
          <div className="fila" key={i}>
            <Campo label={`Cuenta beneficiario ${i + 1}`}>
              <select value={f.numeroCuenta} onChange={(e) => setFilas(filas.map((x, k) => (k === i ? { ...x, numeroCuenta: e.target.value } : x)))}>
                <option value="">Seleccione…</option>
                {s.api.captacion.cuentas().filter((c) => c.clienteId !== empresaId).map((c) => <option key={c.id} value={c.numero}>{c.numero} – {s.api.clientes.listar().find((x) => x.id === c.clienteId)?.nombre}</option>)}
              </select>
            </Campo>
            <Campo label="Valor"><input type="number" value={f.valor} onChange={(e) => setFilas(filas.map((x, k) => (k === i ? { ...x, valor: e.target.value } : x)))} /></Campo>
          </div>
        ))}
        <div className="acciones">
          <button className="btn chico" onClick={() => setFilas([...filas, { numeroCuenta: '', valor: '' }])}>+ Beneficiario</button>
          <span>Total: <b>{pesos(total)}</b></span>
        </div>
        <button className="btn primario" disabled={!cuenta} onClick={() => avisar(s.api.operaciones.pagarNomina(cuenta, filas.filter((f) => f.numeroCuenta)))}>Pagar</button>
      </Tarjeta>
    </div>
  );
}

function Admin() {
  const { s } = useSistema();
  const uso = s.api.canales.uso();
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="UC-020 Uso de los canales">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={uso}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="canal" />
            <YAxis />
            <Tooltip />
            <Bar isAnimationActive={false} dataKey="cantidad" name="Transacciones" fill="#2563eb" />
          </BarChart>
        </ResponsiveContainer>
        <Tabla filas={uso} columnas={[{ titulo: 'Canal', valor: (u) => u.canal }, { titulo: 'Transacciones', valor: (u) => u.cantidad, derecha: true }, { titulo: 'Valor', valor: (u) => pesos(u.valor), derecha: true }]} />
      </Tarjeta>
      <Tarjeta titulo="Canales digitales configurados">
        {s.api.canales.canales().map((c) => (
          <div key={c.canal} className="canal-item">
            <b>{c.nombre}</b> <small>({c.publico})</small>
            <div>{c.funciones.map((f) => <span key={f} className="chip">{f}</span>)}</div>
          </div>
        ))}
        <p className="ayuda">En la nube: Web y Portal se publican con CloudFront; la App consume las APIs por API Gateway.</p>
      </Tarjeta>
    </div>
  );
}
