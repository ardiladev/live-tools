// =============================================================================
// vistas/cuenta/VistaCuenta.tsx — Ajustes → Cuenta → Mi cuenta
//
// Con sesión: qué se guarda, si está al día y salir. Sin sesión: volver a la pantalla de entrada
// (layout/Entrada.tsx). La lógica está en estado/cuenta.ts.
// =============================================================================

import { useState } from 'react';
import { Aviso, Nota, Tarjeta, useAviso } from '../../componentes/ui';
import { usaPermisos } from '../../estado/acceso';
import { usarAlmacen } from '../../estado/almacen';
import { guardarAhora, salir, usarSinCuenta, useCuenta } from '../../estado/cuenta';

const GUARDADO = { ok: '✔ Todo está guardado en tu cuenta.', guardando: 'Guardando en tu cuenta…', error: '' } as const;

export function VistaCuenta() {
  const cuenta = useCuenta();
  const conexion = usarAlmacen((e) => e.conexion);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, avisar] = useAviso(9000);

  if (cuenta.fase === 'fuera') {
    return (
      <Tarjeta titulo="Sin cuenta" ancha>
        <Nota>
          Ahora todo se guarda solo en este navegador. Con una cuenta entras desde cualquier ordenador y encuentras lo
          mismo. Lo que ya tienes aquí pasa a tu cuenta al crearla.
        </Nota>
        <div className="fila-acciones separado-arriba">
          <button className="principal" onClick={() => usarSinCuenta(false)}>Entrar o crear cuenta</button>
        </div>
      </Tarjeta>
    );
  }

  async function pulsarSalir(): Promise<void> {
    setOcupado(true);
    try {
      await salir();
    } catch (error) {
      avisar((error as Error).message, { error: true });
      setOcupado(false);
    }
  }

  const faltaPermiso = cuenta.fase === 'dentro' && !cuenta.autorizada;
  return (
    <Tarjeta titulo="Tu cuenta" ancha>
      <Nota>Entraste como <b>{cuenta.correo}</b>.</Nota>
      <Nota className={cuenta.mensaje ? 'error' : undefined}>{cuenta.mensaje || GUARDADO[cuenta.guardado]}</Nota>
      <Nota>
        Se guardan tu usuario de TikTok, las bailarinas con sus fotos, los ajustes y el estilo de cada widget y el catálogo
        de regalos. Las URLs de OBS son las mismas en todos tus ordenadores.
      </Nota>
      {faltaPermiso ? (
        <Nota>
          Esta cuenta todavía no puede usar la conexión compartida con TikTok. Pídele al dueño de la página que la
          autorice, o escribe tu propia clave de Euler Stream en <a href="#/conexion">Conexión con TikTok</a>.
        </Nota>
      ) : null}
      {conexion.clave ? (
        <Nota>
          Tu clave de Euler Stream no se guarda en la cuenta: al salir se borra de este navegador.
          {usaPermisos(conexion) ? ' Ya no la necesitas para conectarte.' : ' Tendrás que volver a escribirla.'}
        </Nota>
      ) : null}
      <div className="fila-acciones separado-arriba">
        {cuenta.guardado === 'error' ? <button className="principal" onClick={() => { void guardarAhora(); }}>Guardar ahora</button> : null}
        <button onClick={() => { void pulsarSalir(); }} disabled={ocupado}>{ocupado ? 'Saliendo…' : 'Salir de la cuenta'}</button>
        <Aviso aviso={aviso} como="span" />
      </div>
    </Tarjeta>
  );
}
