// Dominio 2 - COLOCACIÓN
import { useState } from 'react';
import { ATRIBUCION_ANALISTA, Credito, PRODUCTOS, TipoCredito } from '../../../1-dominio/colocacion';
import { Campo, EncabezadoDominio, Estado, KPI, Modal, Pestanas, SelectorCliente, SelectorCuenta, Tabla, Tarjeta, fecha, millones, pct, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

const TABS: Record<string, TipoCredito> = {
  'Créditos hipotecarios': 'HIPOTECARIO',
  'Créditos vehiculares': 'VEHICULAR',
  'Créditos educativos': 'EDUCATIVO',
  'Libre inversión': 'LIBRE_INVERSION',
};

export function Colocacion() {
  const d = DOMINIOS[1];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Solicitar crédito', ...Object.keys(TABS), 'Cartera y cobranza']}>
        {(p) => (p === 'Solicitar crédito' ? <Solicitud /> : p === 'Cartera y cobranza' ? <Cartera /> : <Producto tipo={TABS[p]} />)}
      </Pestanas>
    </div>
  );
}

export function Simulador({ tipoInicial = 'VEHICULAR' as TipoCredito, conSolicitud = true, canal = 'OFICINA' as const, clienteFijo }: { tipoInicial?: TipoCredito; conSolicitud?: boolean; canal?: 'OFICINA' | 'WEB' | 'APP_MOVIL' | 'PORTAL_EMPRESARIAL'; clienteFijo?: string }) {
  const { s, avisar } = useSistema();
  const [tipo, setTipo] = useState<TipoCredito>(tipoInicial);
  const [monto, setMonto] = useState('20000000');
  const [plazo, setPlazo] = useState('36');
  const [cliente, setCliente] = useState(clienteFijo ?? '');
  const sim = s.api.colocacion.simular(tipo, monto, plazo);
  const p = PRODUCTOS[tipo];
  return (
    <div>
      <div className="fila">
        <Campo label="Tipo de crédito">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoCredito)}>
            {s.api.colocacion.productos().map((x) => <option key={x.tipo} value={x.tipo}>{x.nombre} – {x.tasaEA * 100}% EA</option>)}
          </select>
        </Campo>
        <Campo label="Monto"><input type="number" value={monto} onChange={(e) => setMonto(e.target.value)} /></Campo>
        <Campo label={`Plazo (meses, máx ${p.plazoMaxMeses})`}><input type="number" value={plazo} onChange={(e) => setPlazo(e.target.value)} /></Campo>
      </div>
      <div className="resultado-sim">
        Cuota mensual fija: <b>{sim.ok ? pesos(sim.datos.cuota) : '-'}</b> · Tasa {p.tasaEA * 100}% EA · Monto máximo {millones(p.montoMax)}
      </div>
      {conSolicitud && (
        <>
          {!clienteFijo && <Campo label="Cliente"><SelectorCliente valor={cliente} onChange={setCliente} /></Campo>}
          <button className="btn primario" onClick={() => avisar(s.api.colocacion.solicitar(cliente, tipo, monto, plazo, canal))}>Radicar solicitud (UC-006)</button>
        </>
      )}
    </div>
  );
}

function Solicitud() {
  const { s } = useSistema();
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="UC-006 Solicitar crédito – simulador">
        <Simulador />
      </Tarjeta>
      <Tarjeta titulo="Productos de crédito">
        <Tabla
          filas={s.api.colocacion.productos()}
          columnas={[
            { titulo: 'Producto', valor: (p) => <b>{p.nombre}</b> },
            { titulo: 'Tasa EA', valor: (p) => pct(p.tasaEA * 100) },
            { titulo: 'Plazo máx.', valor: (p) => `${p.plazoMaxMeses} meses` },
            { titulo: 'Monto máx.', valor: (p) => millones(p.montoMax), derecha: true },
          ]}
        />
        <p className="ayuda">Reglas: score mínimo 550 en central de riesgo, endeudamiento máximo 40% de los ingresos, sin reportes en listas restrictivas. El analista aprueba hasta {millones(ATRIBUCION_ANALISTA)}; montos mayores los aprueba el gerente.</p>
      </Tarjeta>
    </div>
  );
}

function Producto({ tipo }: { tipo: TipoCredito }) {
  const { s, avisar } = useSistema();
  const clientes = s.api.clientes.listar();
  const creditos = s.api.colocacion.creditos().filter((c) => c.tipo === tipo).sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud));
  const [accion, setAccion] = useState<{ c: Credito; tipo: 'desembolso' | 'pago' | 'tabla' | 'rechazo' } | null>(null);
  const [cuenta, setCuenta] = useState('');
  const [motivo, setMotivo] = useState('');
  const activos = creditos.filter((c) => c.estado === 'DESEMBOLSADO');
  return (
    <>
      <div className="kpis">
        <KPI titulo="Créditos" valor={creditos.length} />
        <KPI titulo="Saldo de cartera" valor={millones(activos.reduce((t, c) => t + c.saldoCapital, 0))} color="morado" />
        <KPI titulo="Tasa" valor={pct(PRODUCTOS[tipo].tasaEA * 100) + ' EA'} color="verde" />
        <KPI titulo="Por gestionar" valor={creditos.filter((c) => ['SOLICITADO', 'PREAPROBADO', 'APROBADO'].includes(c.estado)).length} color="amarillo" />
      </div>
      <Tarjeta titulo={PRODUCTOS[tipo].nombre}>
        <Tabla
          filas={creditos}
          columnas={[
            { titulo: 'Número', valor: (c) => <b>{c.numero}</b> },
            { titulo: 'Cliente', valor: (c) => clientes.find((x) => x.id === c.clienteId)?.nombre },
            { titulo: 'Monto', valor: (c) => pesos(c.monto), derecha: true },
            { titulo: 'Plazo', valor: (c) => `${c.plazoMeses} m` },
            { titulo: 'Cuota', valor: (c) => pesos(c.cuotaMensual), derecha: true },
            { titulo: 'Score', valor: (c) => (c.score ? <>{c.score} <Estado v={c.nivelRiesgo} /></> : '-') },
            { titulo: 'Estado', valor: (c) => <span title={c.observacion}><Estado v={c.estado} /></span> },
            { titulo: 'Saldo', valor: (c) => (c.estado === 'DESEMBOLSADO' ? pesos(c.saldoCapital) : '-'), derecha: true },
            {
              titulo: 'Acciones',
              valor: (c) => (
                <div className="acciones">
                  {c.estado === 'SOLICITADO' && <button className="btn chico primario" onClick={() => avisar(s.api.colocacion.evaluar(c.id))}>Evaluar</button>}
                  {c.estado === 'PREAPROBADO' && <button className="btn chico primario" onClick={() => avisar(s.api.colocacion.aprobar(c.id))}>Aprobar</button>}
                  {['SOLICITADO', 'PREAPROBADO'].includes(c.estado) && <button className="btn chico" onClick={() => { setAccion({ c, tipo: 'rechazo' }); setMotivo(''); }}>Rechazar</button>}
                  {c.estado === 'APROBADO' && <button className="btn chico primario" onClick={() => { setAccion({ c, tipo: 'desembolso' }); setCuenta(''); }}>Desembolsar</button>}
                  {c.estado === 'DESEMBOLSADO' && <button className="btn chico" onClick={() => { setAccion({ c, tipo: 'pago' }); setCuenta(''); }}>Pagar cuota</button>}
                  {c.cuotas.length > 0 && <button className="btn chico" onClick={() => setAccion({ c, tipo: 'tabla' })}>Cuotas</button>}
                </div>
              ),
            },
          ]}
        />
        {creditos.some((c) => c.observacion) && <p className="ayuda">Pase el cursor sobre el estado para ver la observación de la evaluación.</p>}
      </Tarjeta>
      {accion?.tipo === 'rechazo' && (
        <Modal titulo={`Rechazar ${accion.c.numero}`} onCerrar={() => setAccion(null)}>
          <Campo label="Motivo"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
          <button className="btn primario" onClick={() => avisar(s.api.colocacion.rechazar(accion.c.id, motivo)) && setAccion(null)}>Rechazar</button>
        </Modal>
      )}
      {(accion?.tipo === 'desembolso' || accion?.tipo === 'pago') && (
        <Modal titulo={accion.tipo === 'desembolso' ? `UC-008 Desembolsar ${accion.c.numero}` : `UC-009 Pagar cuota de ${accion.c.numero}`} onCerrar={() => setAccion(null)}>
          {accion.tipo === 'pago' && <p>Siguiente cuota: <b>{pesos(accion.c.cuotas.find((q) => q.estado === 'PENDIENTE')?.valor)}</b></p>}
          {accion.tipo === 'desembolso' && <p>Valor a desembolsar: <b>{pesos(accion.c.monto)}</b></p>}
          <Campo label={accion.tipo === 'desembolso' ? 'Cuenta de abono' : 'Cuenta a debitar'}><SelectorCuenta clienteId={accion.c.clienteId} valor={cuenta} onChange={setCuenta} /></Campo>
          <button className="btn primario" disabled={!cuenta} onClick={() => avisar(accion.tipo === 'desembolso' ? s.api.colocacion.desembolsar(accion.c.id, cuenta) : s.api.colocacion.pagarCuota(accion.c.id, cuenta)) && setAccion(null)}>Confirmar</button>
        </Modal>
      )}
      {accion?.tipo === 'tabla' && (
        <Modal titulo={`UC-009 Tabla de amortización – ${accion.c.numero}`} onCerrar={() => setAccion(null)}>
          <Tabla
            filas={accion.c.cuotas}
            max={60}
            columnas={[
              { titulo: '#', valor: (q) => q.numero },
              { titulo: 'Fecha', valor: (q) => fecha(q.fecha) },
              { titulo: 'Cuota', valor: (q) => pesos(q.valor), derecha: true },
              { titulo: 'Capital', valor: (q) => pesos(q.capital), derecha: true },
              { titulo: 'Interés', valor: (q) => pesos(q.interes), derecha: true },
              { titulo: 'Saldo', valor: (q) => pesos(q.saldo), derecha: true },
              { titulo: 'Estado', valor: (q) => <Estado v={q.estado === 'PENDIENTE' && new Date(q.fecha) < new Date(s.reloj.ahora()) ? 'VENCIDA' : q.estado} /> },
            ]}
          />
        </Modal>
      )}
    </>
  );
}

function Cartera() {
  const { s, avisar } = useSistema();
  const clientes = s.api.clientes.listar();
  const cartera = s.api.colocacion.cartera();
  const total = cartera.reduce((t, c) => t + c.credito.saldoCapital, 0);
  const vencida = cartera.filter((c) => c.diasMora > 30).reduce((t, c) => t + c.credito.saldoCapital, 0);
  return (
    <>
      <div className="kpis">
        <KPI titulo="Cartera total" valor={millones(total)} color="morado" />
        <KPI titulo="Cartera vencida (+30 días)" valor={millones(vencida)} color="rojo" />
        <KPI titulo="Índice de mora" valor={pct(total ? (vencida / total) * 100 : 0)} color="amarillo" />
        <KPI titulo="Créditos activos" valor={cartera.length} />
      </div>
      <Tarjeta titulo="UC-011 Gestionar cartera y cobranza">
        <Tabla
          filas={cartera.sort((a, b) => b.diasMora - a.diasMora)}
          columnas={[
            { titulo: 'Crédito', valor: (c) => <b>{c.credito.numero}</b> },
            { titulo: 'Cliente', valor: (c) => clientes.find((x) => x.id === c.credito.clienteId)?.nombre },
            { titulo: 'Producto', valor: (c) => PRODUCTOS[c.credito.tipo].nombre },
            { titulo: 'Saldo capital', valor: (c) => pesos(c.credito.saldoCapital), derecha: true },
            { titulo: 'Cuotas vencidas', valor: (c) => c.cuotasVencidas, derecha: true },
            { titulo: 'Días de mora', valor: (c) => <Estado v={c.diasMora === 0 ? 'AL DÍA' : `${c.diasMora} DÍAS`} /> },
            { titulo: '', valor: (c) => c.cuotasVencidas > 0 && <button className="btn chico" onClick={() => avisar(s.api.colocacion.cobrar(c.credito.id))}>Enviar cobranza</button> },
          ]}
        />
      </Tarjeta>
    </>
  );
}
