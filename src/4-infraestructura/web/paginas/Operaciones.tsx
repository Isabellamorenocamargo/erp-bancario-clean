// Dominio 6 - OPERACIONES
import { useState } from 'react';
import { Campo, EncabezadoDominio, Estado, Pestanas, SelectorCliente, SelectorCuenta, Tabla, Tarjeta, fechaHora, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

export function Operaciones() {
  const d = DOMINIOS[5];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Transacciones', 'Conciliaciones', 'Pagos y recaudos']}>
        {(p) => (p === 'Transacciones' ? <Transacciones /> : p === 'Conciliaciones' ? <Conciliaciones /> : <Recaudos />)}
      </Pestanas>
    </div>
  );
}

export function FormTransferencia({ clienteFijo, canal }: { clienteFijo?: string; canal: 'OFICINA' | 'APP_MOVIL' | 'WEB' | 'PORTAL_EMPRESARIAL' }) {
  const { s, avisar } = useSistema();
  const [cliente, setCliente] = useState(clienteFijo ?? '');
  const [origen, setOrigen] = useState('');
  const [banco, setBanco] = useState('ESTE BANCO');
  const [destino, setDestino] = useState('');
  const [valor, setValor] = useState('');
  return (
    <>
      {!clienteFijo && <Campo label="Cliente"><SelectorCliente valor={cliente} onChange={(v) => { setCliente(v); setOrigen(''); }} /></Campo>}
      <Campo label="Cuenta de origen"><SelectorCuenta clienteId={cliente} valor={origen} onChange={setOrigen} /></Campo>
      <div className="fila">
        <Campo label="Banco destino">
          <select value={banco} onChange={(e) => setBanco(e.target.value)}>
            <option>ESTE BANCO</option><option>Bancolombia</option><option>Davivienda</option><option>Banco de Bogotá</option>
          </select>
        </Campo>
        <Campo label="Cuenta destino"><input value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="Número de cuenta" /></Campo>
      </div>
      <Campo label="Valor"><input type="number" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
      <button className="btn primario" disabled={!origen} onClick={() => avisar(s.api.operaciones.transferir(origen, banco === 'ESTE BANCO' ? { numero: destino } : { banco, cuentaExterna: destino }, valor, canal))}>Transferir</button>
      {banco !== 'ESTE BANCO' && <p className="ayuda">Transferencia interbancaria por ACH (gateway externo).</p>}
    </>
  );
}

function Transacciones() {
  const { s } = useSistema();
  const [tipo, setTipo] = useState('');
  const trx = s.api.operaciones.transacciones().filter((t) => !tipo || t.tipo === tipo);
  const tipos = [...new Set(s.api.operaciones.transacciones().map((t) => t.tipo))];
  return (
    <div className="dos-columnas">
      <Tarjeta titulo={`Transacciones (${trx.length})`} extra={
        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos los tipos</option>
          {tipos.map((t) => <option key={t}>{t}</option>)}
        </select>
      }>
        <Tabla
          filas={trx}
          max={60}
          columnas={[
            { titulo: 'Fecha', valor: (t) => fechaHora(t.fecha) },
            { titulo: 'Tipo', valor: (t) => <Estado v={t.tipo} /> },
            { titulo: 'Detalle', valor: (t) => t.descripcion },
            { titulo: 'Canal', valor: (t) => t.canal.replace('_', ' ') },
            { titulo: 'Usuario', valor: (t) => <small>{t.usuario}</small> },
            { titulo: 'Valor', valor: (t) => pesos(t.valor), derecha: true },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Nueva transferencia">
        <FormTransferencia canal="OFICINA" />
      </Tarjeta>
    </div>
  );
}

function Conciliaciones() {
  const { s, avisar } = useSistema();
  const lista = s.api.operaciones.conciliaciones();
  const ultima = lista[0];
  return (
    <Tarjeta titulo="Conciliación: operación vs. contabilidad" extra={<button className="btn primario" onClick={() => avisar(s.api.operaciones.conciliar())}>Ejecutar conciliación</button>}>
      {ultima && (
        <>
          <p>Última conciliación: <b>{fechaHora(ultima.fecha)}</b> por {ultima.usuario} → <Estado v={ultima.conciliado ? 'OK' : 'ERROR'} /></p>
          <Tabla
            filas={ultima.partidas}
            columnas={[
              { titulo: 'Concepto', valor: (p) => <b>{p.concepto}</b> },
              { titulo: 'Saldo operativo', valor: (p) => pesos(p.saldoOperativo), derecha: true },
              { titulo: 'Saldo contable', valor: (p) => pesos(p.saldoContable), derecha: true },
              { titulo: 'Diferencia', valor: (p) => <span className={Math.abs(p.diferencia) < 1 ? 'pos' : 'neg'}>{pesos(p.diferencia)}</span>, derecha: true },
            ]}
          />
        </>
      )}
      <h4>Historial</h4>
      <Tabla filas={lista} max={10} columnas={[{ titulo: 'Fecha', valor: (c) => fechaHora(c.fecha) }, { titulo: 'Usuario', valor: (c) => c.usuario }, { titulo: 'Resultado', valor: (c) => <Estado v={c.conciliado ? 'OK' : 'ERROR'} /> }]} />
    </Tarjeta>
  );
}

export function FormRecaudo({ clienteFijo, canal }: { clienteFijo?: string; canal: 'OFICINA' | 'APP_MOVIL' | 'WEB' | 'PORTAL_EMPRESARIAL' }) {
  const { s, avisar } = useSistema();
  const [cliente, setCliente] = useState(clienteFijo ?? '');
  const [cuenta, setCuenta] = useState('');
  const [conv, setConv] = useState('AIRE');
  const [ref, setRef] = useState('');
  const [valor, setValor] = useState('');
  return (
    <>
      {!clienteFijo && <Campo label="Cliente"><SelectorCliente valor={cliente} onChange={(v) => { setCliente(v); setCuenta(''); }} /></Campo>}
      <Campo label="Cuenta a debitar"><SelectorCuenta clienteId={cliente} valor={cuenta} onChange={setCuenta} /></Campo>
      <Campo label="Convenio">
        <select value={conv} onChange={(e) => setConv(e.target.value)}>
          {s.api.operaciones.convenios().map((c) => <option key={c.codigo} value={c.codigo}>{c.nombre}</option>)}
        </select>
      </Campo>
      <div className="fila">
        <Campo label="Referencia"><input value={ref} onChange={(e) => setRef(e.target.value)} /></Campo>
        <Campo label="Valor"><input type="number" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
      </div>
      <button className="btn primario" disabled={!cuenta} onClick={() => avisar(s.api.operaciones.pagarConvenio(cuenta, conv, ref, valor, canal))}>Pagar</button>
    </>
  );
}

function Recaudos() {
  const { s } = useSistema();
  const pagos = s.api.operaciones.transacciones().filter((t) => t.tipo === 'RECAUDO');
  return (
    <div className="dos-columnas">
      <Tarjeta titulo={`UC-010 Pagos y recaudos (${pagos.length})`}>
        <Tabla
          filas={pagos}
          max={40}
          columnas={[
            { titulo: 'Fecha', valor: (t) => fechaHora(t.fecha) },
            { titulo: 'Pago', valor: (t) => t.descripcion },
            { titulo: 'Canal', valor: (t) => t.canal.replace('_', ' ') },
            { titulo: 'Valor', valor: (t) => pesos(t.valor), derecha: true },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Pagar servicio / convenio">
        <FormRecaudo canal="OFICINA" />
      </Tarjeta>
    </div>
  );
}
