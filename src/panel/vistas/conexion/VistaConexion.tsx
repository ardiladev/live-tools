// =============================================================================
// vistas/conexion/VistaConexion.tsx — Ajustes → Cuenta → Conexión con TikTok
//
// El usuario de TikTok y la clave de Euler Stream que usan todos los widgets y el panel.
// Cada campo muestra lo que se escribe; se guarda limpio (el usuario sin @ ni espacios, la clave
// sin espacios), como en el original. Un cambio de usuario llega solo a los widgets con cambios
// en vivo (sincronizar sube `u`) y reconecta la conexión del panel (envivo.ts).
// Fuente de los eventos (2026-12-21): Euler Stream o el puente local (carpeta puente/ del repo),
// para cuando TikTok oculta el LIVE en la región de los servidores de Euler. La fuente también
// viaja a los widgets con cambios en vivo (`pl`), así que no hay que volver a copiar las URLs.
// Dónde se guarda la clave (2026-12-30): en este navegador (y en las URLs) o en Supabase, con permisos
// temporales (ver estado/acceso.ts). Solo se activa si una prueba real sale bien.
// (Port de legado/js/panel/vistas/conexion.js.)
// =============================================================================

import { useEffect, useState } from 'react';
import { Aviso, Campo, Nota, Segmentado, Tarjeta, useAviso } from '../../componentes/ui';
import { usaPermisos } from '../../estado/acceso';
import { useCuenta } from '../../estado/cuenta';
import { asegurarSecreto, cambiarConexion, obtener, usarAlmacen } from '../../estado/almacen';
import { esDireccionPuente, PUENTE_POR_DEFECTO, servidorDe } from '../../../nucleo/euler';
import { accesoInstalado, nubeActiva } from '../../../nucleo/nube';
import { huellaDe, pedirPermiso } from '../../../nucleo/permiso';

const FUENTES = [['euler', 'Euler Stream'], ['local', 'Puente local (este PC)']] as const;
/** Cuánto esperar la respuesta del puente al probarlo. */
const ESPERA_PRUEBA_MS = 4000;

interface RespuestaPuente {
  version?: string;
  sesion?: boolean;
}

/** Pregunta al puente si está abierto (?estado=1: responde quién es y cierra). */
function probarPuente(direccion: string): Promise<RespuestaPuente> {
  return new Promise((resolver, rechazar) => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${direccion}?estado=1`);
    } catch {
      rechazar(new Error('dirección inválida'));
      return;
    }
    const espera = setTimeout(() => { ws.close(); rechazar(new Error('sin respuesta')); }, ESPERA_PRUEBA_MS);
    ws.onmessage = (ev) => {
      clearTimeout(espera);
      try {
        resolver((JSON.parse(String(ev.data)) as { puente?: RespuestaPuente }).puente || {});
      } catch {
        resolver({});
      }
      ws.close();
    };
    ws.onclose = (ev) => {
      clearTimeout(espera);
      rechazar(new Error(ev.reason || 'sin respuesta'));
    };
  });
}

/** Tarjeta «Dónde se guarda la clave»: activar o quitar los permisos temporales. */
function TarjetaClave({ alBorrarClave }: { alBorrarClave: () => void }) {
  const conexion = usarAlmacen((e) => e.conexion);
  const activos = usaPermisos(conexion);
  const { fase, autorizada } = useCuenta();
  const conCuenta = fase === 'dentro' && autorizada;
  const [huella, setHuella] = useState('');
  const [probando, setProbando] = useState(false);
  const [aviso, avisar] = useAviso(12000);

  useEffect(() => {
    void huellaDe(asegurarSecreto()).then(setHuella).catch(() => setHuella('No disponible: abre el panel con https.'));
  }, []);

  async function comprobar(): Promise<void> {
    setProbando(true);
    try {
      if (!(await accesoInstalado())) throw new Error('Falta ejecutar supabase/acceso.sql en Supabase.');
      await pedirPermiso({ panel: asegurarSecreto(), usuario: obtener().conexion.usuario });
      if (activos) avisar('✔ Supabase entrega los permisos bien.');
      else {
        cambiarConexion({ permisos: true });
        avisar('✔ Activado. Copia de nuevo la URL de cada widget y pégala en OBS.');
      }
    } catch (error) {
      avisar(`✖ ${(error as Error).message}`, { error: true });
    } finally {
      setProbando(false);
    }
  }

  return (
    <Tarjeta titulo="Dónde se guarda la clave" ancha>
      {activos ? (
        <Nota>
          <b>En Supabase.</b> Las URLs de los widgets no llevan la clave: cada una tiene su propio código, que puedes
          anular con «Anular URL» en la tarjeta del widget. Las URLs copiadas antes sí la llevan: reemplázalas en OBS y
          después borra esa clave en Euler Stream.
        </Nota>
      ) : (
        <Nota>
          <b>En este navegador y en cada URL.</b>{' '}
          {conCuenta
            ? 'Tu cuenta ya está autorizada para usar la clave guardada en Supabase: pulsa el botón para sacarla de las URLs.'
            : 'Para sacarla de las URLs, entra con tu cuenta en Ajustes → Mi cuenta. Sin cuenta, hay que autorizar esta huella en Supabase (README, sección 8.4).'}
        </Nota>
      )}
      {fase === 'fuera' ? (
        <div className="campos separado-arriba">
          <label>
            Huella de este panel (PANEL_AUTORIZADO):
            <input readOnly value={huella} onFocus={(e) => e.target.select()} />
          </label>
        </div>
      ) : null}
      <div className="fila-acciones separado-arriba">
        <button className="principal" onClick={() => { void comprobar(); }} disabled={probando}>
          {probando ? 'Comprobando…' : activos ? 'Comprobar' : 'Comprobar y activar'}
        </button>
        {activos && conexion.clave ? <button onClick={alBorrarClave}>Borrar la clave de este navegador</button> : null}
        {activos ? <button onClick={() => cambiarConexion({ permisos: false })}>Volver a la clave en las URLs</button> : null}
        <Aviso aviso={aviso} como="span" />
      </div>
    </Tarjeta>
  );
}

export function VistaConexion() {
  // Lo escrito, tal cual (el almacén guarda la versión limpia).
  const [usuario, setUsuario] = useState(() => obtener().conexion.usuario);
  const [clave, setClave] = useState(() => obtener().conexion.clave);
  const permisos = usarAlmacen((e) => usaPermisos(e.conexion));
  const [puente, setPuente] = useState(() => obtener().conexion.puente || '');
  const fuente = usarAlmacen((e) => (e.conexion.fuente === 'local' ? 'local' : 'euler'));
  const [aviso, avisar] = useAviso(9000);
  const [probando, setProbando] = useState(false);

  const puenteValido = !puente.trim() || esDireccionPuente(puente);

  async function probar(): Promise<void> {
    const direccion = servidorDe({ ...obtener().conexion, fuente: 'local' });
    setProbando(true);
    try {
      const r = await probarPuente(direccion);
      avisar(`✔ El puente responde en ${direccion}${r.version ? ` (versión ${r.version}` : ' ('}${r.sesion ? ', con tu sesión de TikTok)' : ', sin sesión de TikTok)'}.`);
    } catch (error) {
      avisar(`✖ No responde el puente en ${direccion} (${(error as Error).message}). Ábrelo con «Iniciar puente.bat» en este PC y vuelve a probar.`, { error: true });
    } finally {
      setProbando(false);
    }
  }

  return (
    <>
      <Tarjeta titulo="Cuenta del LIVE" ancha>
        <div className="campos">
          <Campo
            etiqueta="Usuario de TikTok (sin @):"
            valor={usuario}
            autoComplete="off"
            placeholder="ej. bydahko"
            alCambiar={(v) => { setUsuario(v); cambiarConexion({ usuario: v.replace(/^@/, '').trim() }); }}
          />
          <Campo
            etiqueta="Clave de Euler Stream (API key):"
            tipo="password"
            valor={clave}
            autoComplete="off"
            placeholder="euler_…"
            alCambiar={(v) => { setClave(v); cambiarConexion({ clave: v.trim() }); }}
          />
        </div>
        <Nota>
          Los eventos llegan a través de{' '}
          <a href="https://www.eulerstream.com/dashboard" target="_blank" rel="noopener">Euler Stream</a>
          {permisos
            ? ' (plan gratuito). La clave que se usa es la guardada en Supabase; la de aquí puede quedar vacía.'
            : ' (plan gratuito). La clave se guarda solo en este navegador y viaja dentro de las URLs de los widgets: no las muestres en el LIVE ni las compartas.'}
        </Nota>
        <Nota>
          Para comprobar que funciona, ve a <a href="#/actividad">Actividad → Eventos en vivo</a> y pulsa “Conectar al LIVE”.
        </Nota>
      </Tarjeta>

      {nubeActiva() ? <TarjetaClave alBorrarClave={() => { setClave(''); cambiarConexion({ clave: '' }); }} /> : null}

      <Tarjeta titulo="De dónde salen los eventos" ancha>
        <Segmentado
          etiqueta="Fuente:"
          opciones={FUENTES}
          valor={fuente}
          alCambiar={(v) => cambiarConexion({ fuente: v })}
        />
        {fuente === 'euler' ? (
          <Nota>
            Con Euler Stream, quien se conecta a TikTok son los servidores de Euler (su IP y su región). Si TikTok
            oculta tu LIVE en esa región (bajas de visibilidad), los eventos dejan de llegar: en ese caso usa el
            puente local.
          </Nota>
        ) : (
          <>
            <div className="campos separado-arriba">
              <Campo
                etiqueta="Dirección del puente:"
                valor={puente}
                autoComplete="off"
                placeholder={PUENTE_POR_DEFECTO}
                alCambiar={(v) => { setPuente(v); cambiarConexion({ puente: v.trim() }); }}
              />
            </div>
            {!puenteValido && (
              <Nota className="error">Esa dirección no es válida (debe ser como {PUENTE_POR_DEFECTO}): se usa la de siempre.</Nota>
            )}
            <div className="fila-acciones separado-arriba">
              <button className="principal" onClick={probar} disabled={probando}>{probando ? 'Probando…' : 'Probar puente'}</button>
              <Aviso aviso={aviso} como="span" />
            </div>
            <Nota>
              El puente es un programa que corre en <b>el mismo PC donde transmites</b> (donde están TikTok LIVE Studio
              y este panel) y se conecta a TikTok desde ahí, con tu internet y tu región. Euler solo firma la conexión
              (por eso se sigue usando tu clave).
              {permisos ? <> Con la clave en Supabase, el puente usa la suya: escríbela como <code>clave</code> en <code>puente\ajustes.json</code>.</> : null}
            </Nota>
            <Nota>
              Cómo usarlo: 1) en la carpeta <code>live-tools\puente</code>, doble clic en <b>Iniciar puente.bat</b> (la
              primera vez instala lo necesario; requiere Node.js); 2) deja esa ventana abierta mientras transmites;
              3) pulsa «Probar puente». Los widgets con cambios en vivo se pasan solos al puente en unos segundos (y
              vuelven a Euler si eliges Euler); los que no los tienen necesitan su URL copiada de nuevo.
            </Nota>
          </>
        )}
      </Tarjeta>
    </>
  );
}
