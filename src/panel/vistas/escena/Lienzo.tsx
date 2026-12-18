// =============================================================================
// vistas/escena/Lienzo.tsx — El editor de la escena: arrastrar y redimensionar las dinámicas
//
// Detrás, la escena REAL (escena.html en ?prueba=1&fondo=1, con los widgets de verdad en modo
// prueba: nada se guarda); encima, un marco por cada dinámica encendida que se arrastra (mover) o
// se estira por sus 8 asas (redimensionar). Los bordes se pegan a los del lienzo, a su centro y a
// los de las otras dinámicas (con Alt apretado, no). Con el marco elegido, las flechas lo mueven
// (Mayús: de a 5 %).
//
// Mientras se arrastra, la posición vive aquí (no en el almacén) y se le manda a la escena de la
// vista previa por mensaje ({ tipo: 'config' }), sin recargarla; al soltar se guarda (fijarCaja) y
// sincronizar la sube a Supabase: la escena en el LIVE se acomoda sola.
// =============================================================================

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { EstadoPanel } from '../../../tipos/panel';
import { obtener, usarAlmacen } from '../../estado/almacen';
import { configDe } from '../../estado/sincronizar';
import { urlPrevia } from '../../componentes/TarjetaWidget';
import { DINAMICAS } from './catalogo';
import { ajustesEscena, capasEncendidas, configEscena, fijarCaja, ID_ESCENA } from './config';
import {
  ASAS, guiasDe, imantarAlMover, imantarAlRedimensionar, mover, redimensionar,
  type Asa, type Caja, type Guias, type Lienzo as FormaLienzo,
} from './geometria';

/** La configuración de la escena (con su estilo) y, si se está arrastrando, la caja provisional. */
function configPrevia(estado: EstadoPanel, cajas: Record<string, Caja> = {}) {
  return { ...configDe(ID_ESCENA, estado), ...configEscena(estado, cajas) };
}

interface Agarre {
  id: string;
  modo: 'mover' | Asa;
  px: number;
  py: number;
  ancho: number;
  alto: number;
  caja: Caja;
  guias: Guias;
}

export function Lienzo({ forma, seleccion, alElegir, previa }: {
  forma: FormaLienzo;
  seleccion: string;
  alElegir: (id: string) => void;
  /** El <iframe> de la escena (la consola de pruebas le manda eventos). */
  previa: RefObject<HTMLIFrameElement | null>;
}) {
  const estado = usarAlmacen((e) => e);
  const capas = capasEncendidas(ajustesEscena(estado));
  const [src] = useState(() => urlPrevia('escena.html', configPrevia(obtener())));
  const [arrastre, setArrastre] = useState<{ id: string; caja: Caja; lineas: Guias } | null>(null);
  const agarre = useRef<Agarre | null>(null);
  const lienzo = useRef<HTMLDivElement>(null);
  const cuadro = useRef(0);

  // La escena de la vista previa: cada cambio guardado le llega por mensaje (sin recargar).
  const enviar = (cajas?: Record<string, Caja>): void => {
    previa.current?.contentWindow?.postMessage({ tipo: 'config', config: configPrevia(obtener(), cajas) }, location.origin);
  };
  useEffect(() => { enviar(); }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cuando la escena termina de cargar (avisa su estado), se le manda lo último (por si cambió antes).
  useEffect(() => {
    const alMensaje = (ev: MessageEvent): void => {
      const datos = ev.data as { tipo?: string } | null;
      if (ev.origin === location.origin && ev.source === previa.current?.contentWindow && datos?.tipo === 'estado') enviar();
    };
    addEventListener('message', alMensaje);
    return () => {
      removeEventListener('message', alMensaje);
      cancelAnimationFrame(cuadro.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Arrastrar ----------
  function agarrar(ev: PointerEvent<HTMLElement>, id: string, modo: Agarre['modo'], caja: Caja): void {
    if (ev.button !== 0 || !lienzo.current) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const rect = lienzo.current.getBoundingClientRect();
    const otras = capas.filter(([x]) => x !== id).map(([, c]) => c);
    agarre.current = { id, modo, px: ev.clientX, py: ev.clientY, ancho: rect.width, alto: rect.height, caja, guias: guiasDe(otras) };
    alElegir(id);
  }

  function arrastrar(ev: PointerEvent<HTMLElement>): void {
    const a = agarre.current;
    if (!a) return;
    const dx = ((ev.clientX - a.px) / a.ancho) * 100;
    const dy = ((ev.clientY - a.py) / a.alto) * 100;
    const libre = a.modo === 'mover' ? mover(a.caja, dx, dy) : redimensionar(a.caja, a.modo, dx, dy);
    const sinIman = ev.altKey;
    const { caja, lineas } = sinIman ? { caja: libre, lineas: { x: [], y: [] } }
      : a.modo === 'mover' ? imantarAlMover(libre, a.guias) : imantarAlRedimensionar(libre, a.modo, a.guias);
    setArrastre({ id: a.id, caja, lineas });
    cancelAnimationFrame(cuadro.current);
    cuadro.current = requestAnimationFrame(() => enviar({ [a.id]: caja }));
  }

  function soltar(): void {
    const a = agarre.current;
    agarre.current = null;
    if (a && arrastre && arrastre.id === a.id) {
      const c = arrastre.caja;
      if (c.x !== a.caja.x || c.y !== a.caja.y || c.an !== a.caja.an || c.al !== a.caja.al) fijarCaja(a.id, c, { ya: true });
    }
    setArrastre(null);
  }

  // ---------- Teclado: flechas ----------
  function teclear(ev: KeyboardEvent<HTMLElement>, id: string, caja: Caja): void {
    const paso = ev.shiftKey ? 5 : 0.5;
    const flechas: Record<string, readonly [number, number]> = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] };
    const d = flechas[ev.key];
    if (!d) return;
    ev.preventDefault();
    fijarCaja(id, mover(caja, d[0], d[1]));
  }

  return (
    <div ref={lienzo} className={`lienzo-escena ${forma}`}>
      <iframe ref={previa} className="lienzo-previa" title="Vista previa de la escena" src={src} tabIndex={-1} />
      <div
        className="lienzo-marcos"
        onPointerMove={arrastrar}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onPointerDown={(ev) => { if (ev.target === ev.currentTarget) alElegir(''); }}
      >
        {capas.map(([id, guardada]) => {
          const caja = arrastre?.id === id ? arrastre.caja : guardada;
          const elegida = id === seleccion;
          const titulo = DINAMICAS.get(id)?.titulo || id;
          return (
            <div
              key={id}
              role="button"
              tabIndex={0}
              aria-label={`${titulo}: arrastra para moverla`}
              aria-pressed={elegida}
              className={`marco-capa${elegida ? ' elegida' : ''}${guardada.oculta ? ' oculta' : ''}`}
              style={{ left: `${caja.x}%`, top: `${caja.y}%`, width: `${caja.an}%`, height: `${caja.al}%`, zIndex: guardada.z + 1 }}
              onPointerDown={(ev) => agarrar(ev, id, 'mover', guardada)}
              onKeyDown={(ev) => teclear(ev, id, guardada)}
              onFocus={() => alElegir(id)}
            >
              <span className="marco-nombre">{guardada.oculta ? `${titulo} (oculta)` : titulo}</span>
              {elegida ? ASAS.map((asa) => (
                <span key={asa} className={`asa asa-${asa}`} aria-hidden="true" onPointerDown={(ev) => agarrar(ev, id, asa, guardada)} />
              )) : null}
            </div>
          );
        })}
        {arrastre?.lineas.x.map((x) => <span key={`x${x}`} className="guia-escena vertical" style={{ left: `${x}%` }} />)}
        {arrastre?.lineas.y.map((y) => <span key={`y${y}`} className="guia-escena horizontal" style={{ top: `${y}%` }} />)}
      </div>
    </div>
  );
}
