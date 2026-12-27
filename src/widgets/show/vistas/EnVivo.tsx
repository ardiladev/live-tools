// =============================================================================
// widgets/show/vistas/EnVivo.tsx — show.html?vista=retorno | serie: miran el show que corre en OBS
//
// No corren el motor ni se conectan al LIVE: escuchan lo que el widget de OBS manda cada segundo
// por Realtime (canal "show-<w>", ver src/nucleo/nube.ts sección 9). Necesitan la misma URL del
// show (con su `w`) y Supabase.
//   retorno  la pantalla de retorno para la TV del estudio (Retorno.tsx)
//   serie    la tabla de la serie de la noche (o el acumulado, en eliminación), 600 × 1000
// (La tabla de la serie es el port de liga.html?serie de aurea-tools.)
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import { PildoraEstado } from '../../../componentes/PildoraEstado';
import { useIntervalo } from '../../../hooks/useIntervalo';
import { useWidget } from '../../../hooks/useWidget';
import { escucharShow, nubeActiva } from '../../../nucleo/nube';
import { Avatar, Corona } from '../piezas/Avatar';
import type { ConfigShow } from '../motor/config';
import type { ShowEnVivo } from '../motor/controlador';
import { fmt } from '../motor/formato';
import type { ShowVista } from '../motor/motor';
import { Retorno } from './Retorno';
import './serie.css';

const ANCHO_SERIE = 600;
const ALTO_SERIE = 1000;
/** Sin noticias de OBS por este tiempo, se avisa. */
const SIN_NOTICIAS_MS = 8000;

const nada = (): void => {};
const MENSAJE = 'Este widget no se conecta al LIVE: muestra el show que corre en OBS.';

/** Lo último que mandó OBS (con el desfase de reloj corregido). */
function useShowDeObs(widget: string): { show: ShowVista | null; desfase: number; recibido: number; mensaje: string } {
  const [datos, setDatos] = useState<{ show: ShowVista | null; desfase: number; recibido: number }>({ show: null, desfase: 0, recibido: 0 });
  const [mensaje, setMensaje] = useState('');
  useEffect(() => {
    if (!widget || !nubeActiva()) {
      setMensaje('Falta la URL del show con cambios en vivo (la que copias en el panel).');
      return undefined;
    }
    let vigente = true;
    let dejar: (() => void) | undefined;
    void escucharShow(widget, (d) => {
      const x = d as Partial<ShowEnVivo> | null;
      if (!vigente || !x || typeof x.ahora !== 'number') return;
      setDatos({ show: x.show && typeof x.show === 'object' ? x.show : null, desfase: x.ahora - Date.now(), recibido: Date.now() });
    }, (_ok, m) => { if (vigente) setMensaje(m); }).then((f) => {
      if (vigente) dejar = f;
      else f();
    });
    return () => {
      vigente = false;
      dejar?.();
    };
  }, [widget]);
  return { ...datos, mensaje };
}

export function EnVivo({ vista }: { vista: 'retorno' | 'serie' }) {
  const [widgetId, setWidgetId] = useState('');
  const alConfig = useRef((cfg: ConfigShow) => setWidgetId(String(cfg.w || ''))).current;
  const widget = useWidget<ConfigShow>({ alConfig, alEvento: nada, conLive: false, mensajeSinLive: MENSAJE });
  const { show, desfase, recibido, mensaje } = useShowDeObs(widgetId);
  const [, repintar] = useState(0);
  useIntervalo(() => repintar((n) => n + 1), 250);
  const t = Date.now() + desfase;
  const sinNoticias = !recibido || Date.now() - recibido > SIN_NOTICIAS_MS;

  return (
    <>
      {vista === 'retorno' ? <Retorno show={show} t={t} /> : <Serie show={show} />}
      {sinNoticias ? <div className="en-vivo-aviso">{mensaje && !/Escuchando/.test(mensaje) ? mensaje : 'Esperando el show de OBS…'}</div> : null}
      <PildoraEstado widget={widget} />
    </>
  );
}

function useEscalaSerie(): number {
  const medir = (): number => Math.min(window.innerWidth / ANCHO_SERIE, window.innerHeight / ALTO_SERIE);
  const [s, setS] = useState(medir);
  useEffect(() => {
    const alCambiar = (): void => setS(medir());
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, []);
  return s;
}

/** La tabla de la serie de la noche (o el acumulado del show, en eliminación). */
export function Serie({ show }: { show: ShowVista | null }) {
  const escala = useEscalaSerie();
  if (!show) {
    return (
      <div className="liga-marco">
        <div className="liga" style={{ transform: `scale(${escala})` }}>
          <h1 className="oro">SERIE DE LA NOCHE</h1>
          <p className="sub">Todavía no hay un show en curso.</p>
        </div>
      </div>
    );
  }
  const elim = show.formato === 'elim';
  const r = show.ultimo;
  const filas = elim
    ? [
        ...show.bailarinas.filter((b) => b.activa).sort((a, b) => b.acumulado - a.acumulado || a.numero - b.numero),
        ...[...show.fuera].reverse().map((id) => show.bailarinas.find((b) => b.id === id)).filter((b) => b !== undefined),
      ]
    : [...show.bailarinas].sort((a, b) => b.serie - a.serie || b.trofeos - a.trofeos || a.numero - b.numero);
  const lider = filas[0]?.id;
  const rondas = show.bloques.filter((x) => x.juego === 'ronda' && r && x.ronda <= r.ronda).length;
  return (
    <div className="liga-marco">
      <div className="liga" style={{ transform: `scale(${escala})` }}>
        <h1 className="oro">{elim ? 'ACUMULADO DEL SHOW' : 'SERIE DE LA NOCHE'}</h1>
        <p className="sub">
          {elim ? 'Eliminación · sale la última del acumulado' : 'Puntos por puesto · la FINAL vale doble'} · tras {rondas}{' '}
          {rondas === 1 ? 'ronda' : 'rondas'}
        </p>
        <div className="encabezado">
          <span>{elim ? '' : 'TROFEOS'}</span>
          <span>{elim ? 'PUNTOS' : 'SERIE'}</span>
        </div>
        <div className="filas">
          {filas.map((b, i) => {
            const delta = elim ? (r && r.juego === 'ronda' ? (r.puntos[b.id] ?? 0) : 0) : (r?.serie[b.id] ?? 0);
            return (
              <div key={b.id} className={`fila-liga ${b.id === lider ? 'primera' : ''} ${b.activa ? '' : 'out'}`}>
                <span className="pos">{b.activa ? i + 1 : ''}</span>
                <div className="foto-liga">
                  <Avatar nombre={b.nombre} fotoId={b.fotoId} color={b.color} tam={58} borde={b.color} grosor={4} />
                  {b.id === lider && <Corona ancho={32} className="corona-liga" />}
                </div>
                <div className="quien">
                  <b>
                    {b.nombre} <small>#{b.numero}</small>
                  </b>
                  <span>{b.activa ? (delta ? `+${fmt(delta)} en la última` : ' ') : 'OUT'}</span>
                </div>
                <div className="chips">{!elim && b.trofeos > 0 && <span className="chip c">🏆 {b.trofeos}</span>}</div>
                <span className="wins">{fmt(elim ? b.acumulado : b.serie)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
