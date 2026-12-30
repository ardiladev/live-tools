// =============================================================================
// panel/layout/Entrada.tsx — Pantalla de entrada: entrar, crear cuenta y recuperar la contraseña
//
// También pregunta con qué datos quedarse cuando este navegador y la cuenta tienen datos distintos.
// La lógica está en estado/cuenta.ts; los estilos, en entrada.css.
// =============================================================================

import { useState, type FormEvent } from 'react';
import type { EstadoPanel } from '../../tipos/panel';
import { Campo, Nota } from '../componentes/ui';
import { todasLasBailarinas } from '../datos/bailarinas';
import { obtener } from '../estado/almacen';
import { cambiarContrasena, crear, elegir, entrar, recuperar, salir, usarSinCuenta, useCuenta } from '../estado/cuenta';
import './entrada.css';

type Modo = 'entrar' | 'crear' | 'olvide';

const TITULOS: Record<Modo, string> = { entrar: 'Entrar', crear: 'Crear cuenta', olvide: 'Recuperar contraseña' };
const BOTONES: Record<Modo, string> = { entrar: 'Entrar', crear: 'Crear mi cuenta', olvide: 'Enviarme el enlace' };

/** Ejecuta una acción con su «ocupado» y su error. */
function useAccion(): { ocupado: boolean; error: string; hacer: (accion: () => Promise<void>) => void; limpiar: () => void } {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  return {
    ocupado,
    error,
    limpiar: () => setError(''),
    hacer: (accion) => {
      setOcupado(true);
      setError('');
      accion().catch((e: unknown) => setError((e as Error).message)).finally(() => setOcupado(false));
    },
  };
}

function Formulario() {
  const { mensaje } = useCuenta();
  const [modo, setModo] = useState<Modo>('entrar');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [aviso, setAviso] = useState('');
  const { ocupado, error, hacer, limpiar } = useAccion();

  function cambiarModo(nuevo: Modo): void {
    setModo(nuevo);
    setAviso('');
    limpiar();
  }

  function enviar(e: FormEvent): void {
    e.preventDefault();
    setAviso('');
    hacer(async () => {
      if (modo === 'entrar') await entrar(correo, contrasena);
      else if (modo === 'olvide') {
        await recuperar(correo);
        setAviso('Si hay una cuenta con ese correo, te llegará un enlace para poner una contraseña nueva.');
      } else if (!(await crear(correo, contrasena))) {
        setModo('entrar');
        setAviso('Te enviamos un correo: abre su enlace para confirmar la cuenta y después entra aquí.');
      }
    });
  }

  return (
    <form onSubmit={enviar}>
      <h1>{TITULOS[modo]}</h1>
      <p className="entrada-intro">
        {modo === 'crear'
          ? 'Tu usuario de TikTok, tus bailarinas y tus widgets quedarán guardados en tu cuenta.'
          : modo === 'olvide' ? 'Escribe el correo de tu cuenta.' : 'Tu panel, igual en cualquier ordenador.'}
      </p>
      <Campo etiqueta="Correo" tipo="email" valor={correo} alCambiar={setCorreo} required autoComplete="username" autoFocus />
      {modo !== 'olvide' ? (
        <Campo
          etiqueta={modo === 'crear' ? 'Contraseña (mínimo 8 caracteres)' : 'Contraseña'}
          tipo="password" valor={contrasena} alCambiar={setContrasena} required minLength={modo === 'crear' ? 8 : undefined}
          autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
        />
      ) : null}
      <div role="alert" className="entrada-error">{error || (aviso ? '' : mensaje)}</div>
      <div role="status" className="entrada-aviso">{aviso}</div>
      <button type="submit" className="principal" disabled={ocupado}>{ocupado ? 'Un momento…' : BOTONES[modo]}</button>
      <div className="entrada-enlaces">
        {modo === 'entrar' ? (
          <>
            <button type="button" onClick={() => cambiarModo('crear')}>Crear una cuenta</button>
            <button type="button" onClick={() => cambiarModo('olvide')}>Olvidé mi contraseña</button>
          </>
        ) : <button type="button" onClick={() => cambiarModo('entrar')}>Ya tengo cuenta</button>}
        <button type="button" onClick={() => usarSinCuenta(true)}>Seguir sin cuenta</button>
      </div>
    </form>
  );
}

function ContrasenaNueva() {
  const [contrasena, setContrasena] = useState('');
  const { ocupado, error, hacer } = useAccion();
  return (
    <form onSubmit={(e) => { e.preventDefault(); hacer(() => cambiarContrasena(contrasena)); }}>
      <h1>Contraseña nueva</h1>
      <Campo etiqueta="Contraseña nueva (mínimo 8 caracteres)" tipo="password" valor={contrasena} alCambiar={setContrasena} required minLength={8} autoComplete="new-password" autoFocus />
      <div role="alert" className="entrada-error">{error}</div>
      <button type="submit" className="principal" disabled={ocupado}>{ocupado ? 'Un momento…' : 'Guardar y entrar'}</button>
    </form>
  );
}

function resumen(p: EstadoPanel): string {
  const n = todasLasBailarinas(p).length;
  return [
    p.conexion.usuario ? `@${p.conexion.usuario}` : 'sin usuario de TikTok',
    `${n} ${n === 1 ? 'bailarina' : 'bailarinas'}`,
    `${Object.keys(p.nube.ids).length} ${Object.keys(p.nube.ids).length === 1 ? 'widget' : 'widgets'}`,
  ].join(' · ');
}

function Elegir({ deLaCuenta }: { deLaCuenta: EstadoPanel }) {
  const { ocupado, error, hacer } = useAccion();
  return (
    <div>
      <h1>¿Qué datos usamos?</h1>
      <p className="entrada-intro">Este navegador y tu cuenta tienen datos distintos. Elige con cuáles te quedas.</p>
      <button className="entrada-opcion" disabled={ocupado} onClick={() => hacer(() => elegir('navegador'))}>
        <b>Los de este navegador</b>
        <span>{resumen(obtener())}</span>
        <small>Elígelo si aquí configuraste los widgets que ya tienes en OBS.</small>
      </button>
      <button className="entrada-opcion" disabled={ocupado} onClick={() => hacer(() => elegir('cuenta'))}>
        <b>Los de mi cuenta</b>
        <span>{resumen(deLaCuenta)}</span>
      </button>
      <Nota>Los otros quedan apartados en este navegador: puedes recuperarlos en Ajustes → Copia de seguridad.</Nota>
      <div role="alert" className="entrada-error">{error}</div>
      <div className="entrada-enlaces"><button type="button" onClick={() => hacer(salir)}>Salir sin cambiar nada</button></div>
    </div>
  );
}

export function Entrada() {
  const { fase, recuperando, deLaCuenta } = useCuenta();
  return (
    <main className="entrada">
      <div className="entrada-marca">
        <div className="monograma" aria-hidden="true">L</div>
        <span className="marca-texto">Live <b>Tools</b></span>
      </div>
      <section className="tarjeta">
        {recuperando ? <ContrasenaNueva />
          : fase === 'elegir' && deLaCuenta ? <Elegir deLaCuenta={deLaCuenta} />
            : fase === 'abriendo' ? <p className="entrada-intro" role="status">Abriendo tu cuenta…</p>
              : <Formulario />}
      </section>
    </main>
  );
}
