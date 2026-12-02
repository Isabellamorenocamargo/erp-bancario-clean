// Dominio 3 - CLIENTES (CRM)
import { useState } from 'react';
import { CIUDADES } from '../../../1-dominio/comun';
import { TipoCliente, TipoDocumento, documentosRequeridos } from '../../../1-dominio/clientes';
import { Campo, EncabezadoDominio, Estado, Pestanas, SelectorCliente, Tabla, Tarjeta, fecha, pesos, useSistema } from '../componentes/ui';
import { DOMINIOS } from '../dominios';

export function Clientes() {
  const d = DOMINIOS[2];
  return (
    <div className="pagina">
      <EncabezadoDominio numero={d.numero} titulo={d.titulo} componentes={[...d.componentes]} casos={d.casos} />
      <Pestanas pestanas={['Personas y empresas', 'KYC / vinculación', 'Expedientes digitales']}>
        {(p) => (p === 'Personas y empresas' ? <Registro /> : p === 'KYC / vinculación' ? <KYC /> : <Expedientes />)}
      </Pestanas>
    </div>
  );
}

function Registro() {
  const { s, avisar } = useSistema();
  const [filtro, setFiltro] = useState<'TODOS' | TipoCliente>('TODOS');
  const [f, setF] = useState({ tipo: 'PERSONA' as TipoCliente, documento: '', nombre: '', ciudad: 'Barranquilla', email: '', ingresosMensuales: '' });
  const clientes = s.api.clientes.listar().filter((c) => filtro === 'TODOS' || c.tipo === filtro);
  const cuentas = s.api.captacion.cuentas();
  const creditos = s.api.colocacion.creditos();
  return (
    <div className="dos-columnas">
      <Tarjeta
        titulo={`Clientes (${clientes.length})`}
        extra={
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as never)}>
            <option value="TODOS">Todos</option>
            <option value="PERSONA">Personas naturales</option>
            <option value="EMPRESA">Empresas</option>
          </select>
        }
      >
        <Tabla
          filas={clientes}
          columnas={[
            { titulo: 'Cliente', valor: (c) => <><b>{c.nombre}</b><br /><small>{c.tipo === 'EMPRESA' ? 'NIT' : 'CC'} {c.documento}</small></> },
            { titulo: 'Tipo', valor: (c) => (c.tipo === 'EMPRESA' ? 'Empresa' : 'Persona') },
            { titulo: 'Ciudad', valor: (c) => c.ciudad },
            { titulo: 'Ingresos/mes', valor: (c) => pesos(c.ingresosMensuales), derecha: true },
            { titulo: 'Productos', valor: (c) => `${cuentas.filter((x) => x.clienteId === c.id).length} ctas · ${creditos.filter((x) => x.clienteId === c.id && x.estado === 'DESEMBOLSADO').length} créd.` },
            { titulo: 'KYC', valor: (c) => <Estado v={c.estadoKYC} /> },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="UC-001 Registrar cliente">
        <Campo label="Tipo">
          <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoCliente })}>
            <option value="PERSONA">Persona natural</option>
            <option value="EMPRESA">Empresa</option>
          </select>
        </Campo>
        <Campo label={f.tipo === 'EMPRESA' ? 'NIT' : 'Cédula'}><input value={f.documento} onChange={(e) => setF({ ...f, documento: e.target.value })} /></Campo>
        <Campo label={f.tipo === 'EMPRESA' ? 'Razón social' : 'Nombre completo'}><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Campo>
        <div className="fila">
          <Campo label="Ciudad">
            <select value={f.ciudad} onChange={(e) => setF({ ...f, ciudad: e.target.value })}>
              {CIUDADES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Campo>
          <Campo label={f.tipo === 'EMPRESA' ? 'Ventas mensuales' : 'Ingresos mensuales'}><input type="number" value={f.ingresosMensuales} onChange={(e) => setF({ ...f, ingresosMensuales: e.target.value })} /></Campo>
        </div>
        <Campo label="Correo"><input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Campo>
        <button className="btn primario" onClick={() => avisar(s.api.clientes.registrar({ ...f, ciudad: f.ciudad as never })) && setF({ ...f, documento: '', nombre: '', email: '', ingresosMensuales: '' })}>Registrar cliente</button>
      </Tarjeta>
    </div>
  );
}

function KYC() {
  const { s, avisar } = useSistema();
  const clientes = s.api.clientes.listar().sort((a, b) => (a.estadoKYC === 'PENDIENTE' ? -1 : 1) - (b.estadoKYC === 'PENDIENTE' ? -1 : 1));
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="Vinculación de clientes (Know Your Customer)">
        <Tabla
          filas={clientes}
          columnas={[
            { titulo: 'Cliente', valor: (c) => <b>{c.nombre}</b> },
            { titulo: 'Documentos', valor: (c) => `${c.expediente.length} cargados` },
            { titulo: 'Faltantes', valor: (c) => s.api.clientes.faltantes(c.id).join(', ') || '—' },
            { titulo: 'Estado', valor: (c) => <Estado v={c.estadoKYC} /> },
            { titulo: 'Resultado', valor: (c) => <small>{c.motivoKYC}</small> },
            { titulo: '', valor: (c) => c.estadoKYC !== 'APROBADO' && <button className="btn chico primario" onClick={() => avisar(s.api.clientes.evaluarKYC(c.id))}>Evaluar KYC</button> },
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Reglas de vinculación">
        <ul className="lista">
          <li>Persona natural: {documentosRequeridos('PERSONA').join(' + ')}</li>
          <li>Empresa: {documentosRequeridos('EMPRESA').join(' + ')}</li>
          <li>Se consulta la lista restrictiva (SARLAFT / OFAC) por medio de un gateway externo.</li>
          <li>Sin KYC aprobado el cliente no puede abrir cuentas, CDT ni pedir créditos.</li>
        </ul>
      </Tarjeta>
    </div>
  );
}

function Expedientes() {
  const { s, avisar } = useSistema();
  const [cliente, setCliente] = useState(s.api.clientes.listar()[0]?.id ?? '');
  const [tipo, setTipo] = useState<TipoDocumento>('IDENTIDAD');
  const [archivo, setArchivo] = useState('');
  const c = s.api.clientes.listar().find((x) => x.id === cliente);
  return (
    <div className="dos-columnas">
      <Tarjeta titulo="Expediente digital del cliente">
        <Campo label="Cliente"><SelectorCliente valor={cliente} onChange={setCliente} /></Campo>
        {c && (
          <>
            <p>Estado KYC: <Estado v={c.estadoKYC} /> · Vinculado el {fecha(c.fechaVinculacion)}</p>
            <Tabla
              filas={c.expediente}
              vacio="El expediente está vacío"
              columnas={[
                { titulo: 'Tipo', valor: (d) => d.tipo.replace(/_/g, ' ') },
                { titulo: 'Archivo', valor: (d) => <span className="archivo">📄 {d.nombreArchivo}</span> },
                { titulo: 'Fecha', valor: (d) => fecha(d.fecha) },
              ]}
            />
          </>
        )}
      </Tarjeta>
      <Tarjeta titulo="Agregar documento">
        <Campo label="Tipo de documento">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)}>
            {['IDENTIDAD', 'CERTIFICADO_INGRESOS', 'RUT', 'CAMARA_COMERCIO', 'OTRO'].map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </select>
        </Campo>
        <Campo label="Archivo">
          <input type="file" onChange={(e) => setArchivo(e.target.files?.[0]?.name ?? '')} />
        </Campo>
        <p className="ayuda">En la nube el archivo se guarda en Amazon S3; en el prototipo se registra el nombre del archivo.</p>
        <button className="btn primario" disabled={!cliente} onClick={() => avisar(s.api.clientes.agregarDocumento(cliente, tipo, archivo))}>Agregar al expediente</button>
      </Tarjeta>
    </div>
  );
}
