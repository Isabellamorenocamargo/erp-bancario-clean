import { useState } from 'react';
import { NOMBRE_ROL } from '../../../1-dominio/gobierno';
import { CODIGO_MFA_DEMO, PIN_DEMO } from '../../../2-casos-de-uso/gobierno.casos';
import { useSistema } from '../componentes/ui';

export function Login() {
  const { s, avisar } = useSistema();
  const usuarios = s.api.gobierno.usuarios();
  const [id, setId] = useState('u-gerente');
  const [pin, setPin] = useState('');
  const [mfa, setMfa] = useState('');
  const [paso, setPaso] = useState<1 | 2>(1);

  return (
    <div className="login">
      <div className="login-caja">
        <div className="logo grande">
          <span>ERP</span> Bancario Integral Cloud
        </div>
        <p className="sub">Prototipo – Arquitectura Clean · 9 dominios funcionales</p>
        {paso === 1 ? (
          <form onSubmit={(e) => { e.preventDefault(); if (pin === PIN_DEMO) setPaso(2); else avisar({ ok: false, mensaje: 'PIN incorrecto' }); }}>
            <label className="campo">
              <span>Usuario (actor)</span>
              <select value={id} onChange={(e) => setId(e.target.value)}>
                {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre} — {NOMBRE_ROL[u.rol]}{u.activo ? '' : ' (inactivo)'}</option>)}
              </select>
            </label>
            <label className="campo">
              <span>PIN</span>
              <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="••••" autoFocus />
            </label>
            <button className="btn primario ancho">Continuar</button>
          </form>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); avisar(s.api.gobierno.iniciarSesion(id, pin, mfa)); }}>
            <p className="info">Segundo factor (MFA): ingrese el código enviado a su celular.</p>
            <label className="campo">
              <span>Código MFA</span>
              <input value={mfa} onChange={(e) => setMfa(e.target.value)} placeholder="000000" autoFocus />
            </label>
            <button className="btn primario ancho">Ingresar</button>
            <button type="button" className="btn ancho" onClick={() => setPaso(1)}>Volver</button>
          </form>
        )}
        <div className="demo">Demo: PIN <b>{PIN_DEMO}</b> · Código MFA <b>{CODIGO_MFA_DEMO}</b></div>
      </div>
    </div>
  );
}
