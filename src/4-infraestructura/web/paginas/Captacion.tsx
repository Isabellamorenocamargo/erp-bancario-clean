// Dominio 1 - CAPTACIÓN
import { useState } from 'react';
import { MONTO_MINIMO_CDT, PlazoCDT, TASA_CDT, TASA_CUENTA, TipoCuenta, interesCDT } from '../../../1-dominio/captacion';
import { Campo, EncabezadoDominio, Estado, KPI, Modal, Pestanas, SelectorCliente, SelectorCuenta, Tabla, Tarjeta, fecha, fechaHora, millones, pct, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

export function Captacion() {
  const d = DOMINIOS[0];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Cuentas de ahorro', 'Cuentas corrientes', 'CDT', 'Intereses y saldos']}>
        {(p) => (p === 'Cuentas de ahorro' ? <Cuentas tipo="AHORRO" /> : p === 'Cuentas corrientes' ? <Cuentas tipo="CORRIENTE" /> : p === 'CDT' ? <CDTs /> : <InteresesSaldos />)}
      </Pestanas>
    </div>
  );
}

function Cuentas({ tipo }: { tipo: TipoCuenta }) {
  const { s, avisar } = useSistema();
  const clientes = s.api.clientes.listar();
  const cuentas = s.api.captacion.cuentas().filter((c) => c.tipo === tipo);
  const [cliente, setCliente] = useState('');
  const [monto, setMonto] = useState(tipo === 'CORRIENTE' ? '100000' : '50000');
  const [mov, setMov] = useState<{ id: string; accion: 'dep' | 'ret' | 'ver' } | null>(null);
  const [valor, setValor] = useState('');
  const sel = cuentas.find((c) => c.id === mov?.id);
  return (
    <div className="dos-columnas">
      <Tarjeta titulo={`${tipo === 'AHORRO' ? 'Cuentas de ahorro' : 'Cuentas corrientes'} (${cuentas.length})`}>
        <Tabla
          filas={cuentas}
          columnas={[
            { titulo: 'Número', valor: (c) => <b>{c.numero}</b> },
            { titulo: 'Titular', valor: (c) => clientes.find((x) => x.id === c.clienteId)?.nombre },
            { titulo: 'Saldo', valor: (c) => pesos(c.saldo), derecha: true },
            ...(tipo === 'CORRIENTE' ? [{ titulo: 'Sobregiro', valor: (c: (typeof cuentas)[0]) => pesos(c.cupoSobregiro), derecha: true }] : [{ titulo: 'Tasa EA', valor: (c: (typeof cuentas)[0]) => pct(c.tasaEA * 100), derecha: true }]),
            { titulo: 'Estado', valor: (c) => <Estado v={c.estado} /> },
            {
              titulo: 'Acciones',
              valor: (c) => (
                <div className="acciones">
                  <button className="btn chico" onClick={() => { setMov({ id: c.id, accion: 'dep' }); setValor(''); }}>Depositar</button>
                  <button className="btn chico" onClick={() => { setMov({ id: c.id, accion: 'ret' }); setValor(''); }}>Retirar</button>
                  <button className="btn chico" onClick={() => setMov({ id: c.id, accion: 'ver' })}>Movimientos</button>
                </div>
              ),
            },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo={tipo === 'AHORRO' ? 'UC-002 Abrir cuenta de ahorro' : 'UC-003 Abrir cuenta corriente'}>
        <Campo label="Cliente (KYC aprobado)">
          <SelectorCliente valor={cliente} onChange={setCliente} filtro={(c) => c.estadoKYC === 'APROBADO'} />
        </Campo>
        <Campo label="Depósito inicial">
          <input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} />
        </Campo>
        <p className="ayuda">
          {tipo === 'AHORRO' ? `Tasa: ${TASA_CUENTA.AHORRO * 100}% EA, sin monto mínimo.` : 'Mínimo $100.000. Cupo de sobregiro: $1 M personas / $5 M empresas.'}
        </p>
        <button className="btn primario" onClick={() => avisar(s.api.captacion.abrirCuenta(cliente, tipo, monto, 'OFICINA'))}>Abrir cuenta</button>
      </Tarjeta>
      {mov && sel && mov.accion !== 'ver' && (
        <Modal titulo={`${mov.accion === 'dep' ? 'Depósito' : 'Retiro'} – cuenta ${sel.numero}`} onCerrar={() => setMov(null)}>
          <p>Saldo actual: <b>{pesos(sel.saldo)}</b></p>
          <Campo label="Valor">
            <input type="number" value={valor} onChange={(e) => setValor(e.target.value)} autoFocus />
          </Campo>
          <button className="btn primario" onClick={() => avisar(mov.accion === 'dep' ? s.api.captacion.depositar(sel.id, valor) : s.api.captacion.retirar(sel.id, valor)) && setMov(null)}>Confirmar</button>
        </Modal>
      )}
      {mov && sel && mov.accion === 'ver' && (
        <Modal titulo={`UC-005 Movimientos – ${sel.numero}`} onCerrar={() => setMov(null)}>
          <p>Saldo: <b>{pesos(sel.saldo)}</b> · Disponible: <b>{pesos(sel.saldo + sel.cupoSobregiro)}</b></p>
          <Tabla
            filas={s.api.captacion.movimientos(sel.id)}
            max={30}
            columnas={[
              { titulo: 'Fecha', valor: (t) => fechaHora(t.fecha) },
              { titulo: 'Tipo', valor: (t) => t.tipo.replace(/_/g, ' ') },
              { titulo: 'Detalle', valor: (t) => t.descripcion },
              { titulo: 'Valor', valor: (t) => <span className={t.cuentaDestinoId === sel.id ? 'pos' : 'neg'}>{t.cuentaDestinoId === sel.id ? '+' : '-'}{pesos(t.valor)}</span>, derecha: true },
            ]}
          />
        </Modal>
      )}
    </div>
  );
}

function CDTs() {
  const { s, avisar } = useSistema();
  const clientes = s.api.clientes.listar();
  const cdts = s.api.captacion.cdts();
  const [cliente, setCliente] = useState('');
  const [cuenta, setCuenta] = useState('');
  const [monto, setMonto] = useState('5000000');
  const [plazo, setPlazo] = useState<PlazoCDT>(180);
  const [redimir, setRedimir] = useState<string | null>(null);
  const [destino, setDestino] = useState('');
  const hoy = s.reloj.ahora();
  const sel = cdts.find((c) => c.id === redimir);
  return (
    <div className="dos-columnas">
      <Tarjeta titulo={`CDT (${cdts.length})`}>
        <Tabla
          filas={cdts}
          columnas={[
            { titulo: 'Número', valor: (c) => <b>{c.numero}</b> },
            { titulo: 'Titular', valor: (c) => clientes.find((x) => x.id === c.clienteId)?.nombre },
            { titulo: 'Monto', valor: (c) => pesos(c.monto), derecha: true },
            { titulo: 'Plazo', valor: (c) => `${c.plazoDias} días` },
            { titulo: 'Tasa', valor: (c) => pct(c.tasaEA * 100) },
            { titulo: 'Vence', valor: (c) => fecha(c.fechaVencimiento) },
            { titulo: 'Interés', valor: (c) => pesos(c.estado === 'REDIMIDO' ? c.interesPagado : interesCDT(c.monto, c.tasaEA, c.plazoDias)), derecha: true },
            { titulo: 'Estado', valor: (c) => <Estado v={c.estado === 'VIGENTE' && new Date(hoy) >= new Date(c.fechaVencimiento) ? 'VENCIDO' : c.estado} /> },
            { titulo: '', valor: (c) => c.estado === 'VIGENTE' && <button className="btn chico" onClick={() => { setRedimir(c.id); setDestino(''); }}>Redimir</button> },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="UC-004 Constituir CDT">
        <Campo label="Cliente"><SelectorCliente valor={cliente} onChange={(v) => { setCliente(v); setCuenta(''); }} filtro={(c) => c.estadoKYC === 'APROBADO'} /></Campo>
        <Campo label="Cuenta de origen"><SelectorCuenta clienteId={cliente} valor={cuenta} onChange={setCuenta} /></Campo>
        <div className="fila">
          <Campo label="Monto"><input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
          <Campo label="Plazo">
            <select value={plazo} onChange={(e) => setPlazo(Number(e.target.value) as PlazoCDT)}>
              {Object.entries(TASA_CDT).map(([p, t]) => <option key={p} value={p}>{p} días – {t * 100}% EA</option>)}
            </select>
          </Campo>
        </div>
        <p className="ayuda">Interés al vencimiento: <b>{pesos(interesCDT(Number(monto) || 0, TASA_CDT[plazo], plazo))}</b>. Monto mínimo {pesos(MONTO_MINIMO_CDT)}. No se puede redimir antes del vencimiento.</p>
        <button className="btn primario" disabled={!cuenta} onClick={() => avisar(s.api.captacion.constituirCDT(cliente, monto, plazo, cuenta, 'OFICINA'))}>Constituir CDT</button>
      </Tarjeta>
      {sel && (
        <Modal titulo={`Redimir ${sel.numero}`} onCerrar={() => setRedimir(null)}>
          <p>Capital {pesos(sel.monto)} + interés {pesos(interesCDT(sel.monto, sel.tasaEA, sel.plazoDias))}</p>
          <Campo label="Abonar en la cuenta"><SelectorCuenta clienteId={sel.clienteId} valor={destino} onChange={setDestino} /></Campo>
          <button className="btn primario" disabled={!destino} onClick={() => avisar(s.api.captacion.redimirCDT(sel.id, destino)) && setRedimir(null)}>Redimir</button>
        </Modal>
      )}
    </div>
  );
}

function InteresesSaldos() {
  const { s, avisar } = useSistema();
  const cuentas = s.api.captacion.cuentas();
  const cdts = s.api.captacion.cdts().filter((c) => c.estado === 'VIGENTE');
  const ahorro = cuentas.filter((c) => c.tipo === 'AHORRO');
  const corriente = cuentas.filter((c) => c.tipo === 'CORRIENTE');
  const suma = (l: { saldo: number }[]) => l.reduce((t, c) => t + c.saldo, 0);
  const intereses = cuentas.reduce((t, c) => t + c.interesesPagados, 0);
  return (
    <>
      <div className="kpis">
        <KPI titulo="Saldo en ahorros" valor={millones(suma(ahorro))} nota={`${ahorro.length} cuentas`} />
        <KPI titulo="Saldo en corrientes" valor={millones(suma(corriente))} nota={`${corriente.length} cuentas`} color="morado" />
        <KPI titulo="CDT vigentes" valor={millones(cdts.reduce((t, c) => t + c.monto, 0))} nota={`${cdts.length} títulos`} color="verde" />
        <KPI titulo="Intereses pagados" valor={pesos(intereses)} nota="Cuentas de ahorro" color="amarillo" />
      </div>
      <Tarjeta titulo="Liquidación de intereses" extra={<button className="btn primario" onClick={() => avisar(s.api.captacion.liquidarIntereses())}>Liquidar intereses del mes</button>}>
        <p className="ayuda">Las cuentas de ahorro ganan {TASA_CUENTA.AHORRO * 100}% EA. La tasa se convierte a mensual: (1 + EA)^(1/12) − 1. Cada liquidación genera su asiento contable automáticamente (evento → Contabilidad).</p>
        <Tabla
          filas={ahorro}
          columnas={[
            { titulo: 'Cuenta', valor: (c) => c.numero },
            { titulo: 'Titular', valor: (c) => s.api.clientes.listar().find((x) => x.id === c.clienteId)?.nombre },
            { titulo: 'Saldo', valor: (c) => pesos(c.saldo), derecha: true },
            { titulo: 'Interés estimado del mes', valor: (c) => pesos(c.saldo * (Math.pow(1 + c.tasaEA, 1 / 12) - 1)), derecha: true },
            { titulo: 'Intereses pagados', valor: (c) => pesos(c.interesesPagados), derecha: true },
          ]}
        />
      </Tarjeta>
    </>
  );
}
