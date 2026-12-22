// =============================================================================
// widgets/escena/Escena.tsx — La escena única (escena.html, toda la pantalla)
//
// Varias dinámicas a la vez con UNA sola URL en LIVE Studio / OBS. La lista (qué dinámica, en
// qué posición, de qué tamaño, cuál encima de cuál) llega en vivo desde Supabase, como la
// configuración de cualquier widget (clave `c`, ver src/nucleo/escena.ts). Cada dinámica es un
// <iframe> con su página de siempre (batalla.html…) en ?escena=1: así cada una conserva su CSS,
// su estilo y lo que guarda, igual que como fuente suelta.
//
// La conexión con el LIVE es UNA (la de esta página, con useWidget): cada evento se le pasa a
// cada recuadro con { tipo: 'live' }. Un recuadro recién encendido recibe también lo que llegó
// mientras cargaba (buzón), en cuanto avisa que está listo ({ tipo: 'estado' }).
// Un recuadro «oculto» no se ve pero sigue recibiendo el LIVE (sigue contando).
//
// Encender, apagar, ocultar y mostrar se ven con un desvanecido de 0,3 s (pedido del usuario,
// 2026-12-22): el recuadro nuevo aparece cuando su widget ya cargó, y el apagado se quita de la
// página al terminar de desvanecerse.
//
// Los recuadros se pintan siempre en el mismo orden (por id) y la capa se da con z-index:
// mover un <iframe> dentro de la página lo recargaría y perdería su estado.
// =============================================================================

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useWidget } from '../../hooks/useWidget';
import {
  capasDe, crearBuzon, DESVANECIDO_MS, direccionCapa, montarCapas,
  type Buzon, type CapaEscena, type CapaMontada, type ConfigEscena,
} from '../../nucleo/escena';
import type { EventoLive } from '../../tipos/eventos';
import './escena.css';

/** Un recuadro ya montado: su <iframe>, si ya avisó que está listo, y lo que espera entregarle. */
interface Entrada {
  iframe: HTMLIFrameElement;
  lista: boolean;
  buzon: Buzon;
  /** Avisa al recuadro que su widget ya cargó (para que aparezca). */
  alListo: () => void;
}

/** Si un widget no avisa que cargó, su recuadro aparece igual pasado este tiempo. */
const ESPERA_MAXIMA_MS = 3000;
/**
 * Desde que un widget avisa que cargó hasta que aparece: su primer dibujo ocupa al navegador un
 * instante y, sin esta espera, el desvanecido se vería a saltos.
 */
const ESPERA_DIBUJO_MS = 150;

type Mapa = Map<string, Entrada>;

function entregar(entrada: Entrada, evento: EventoLive): void {
  entrada.iframe.contentWindow?.postMessage({ tipo: 'live', evento }, location.origin);
}

export function Escena() {
  const [montadas, setMontadas] = useState<CapaMontada[]>([]);
  const [usuario, setUsuario] = useState('');
  const mapa = useRef<Mapa>(new Map()).current;

  const widget = useWidget<ConfigEscena>({
    alConfig: (config) => {
      setMontadas((antes) => montarCapas(antes, capasDe(config)));
      setUsuario(String(config.u || '').replace(/^@/, '').trim());
    },
    // Cada evento a cada recuadro (también a los ocultos); al que todavía carga, a su buzón.
    alEvento: (evento) => {
      for (const entrada of mapa.values()) {
        if (entrada.lista) entregar(entrada, evento);
        else entrada.buzon.guardar(evento);
      }
    },
  });

  // Un recuadro avisa que está listo (useWidget → avisarPadre): se le entrega lo que esperaba.
  useEffect(() => {
    const alMensaje = (ev: MessageEvent): void => {
      const datos = ev.data as { fuente?: string; tipo?: string } | null;
      if (ev.origin !== location.origin || datos?.fuente !== 'widget' || datos.tipo !== 'estado') return;
      for (const entrada of mapa.values()) {
        if (entrada.iframe.contentWindow !== ev.source || entrada.lista) continue;
        entrada.lista = true;
        entrada.alListo();
        for (const evento of entrada.buzon.vaciar()) entregar(entrada, evento);
      }
    };
    addEventListener('message', alMensaje);
    return () => removeEventListener('message', alMensaje);
  }, [mapa]);

  // Siempre en el mismo orden (por id): la capa la da el z-index, no el orden en la página.
  const enOrden = useMemo(() => [...montadas].sort((a, b) => a.capa.i.localeCompare(b.capa.i)), [montadas]);
  const quitar = useCallback((id: string) => setMontadas((m) => m.filter((x) => !(x.sale && x.capa.i === id))), []);

  return (
    <>
      <main className="escena-unica">
        {enOrden.map(({ capa, sale }) => (
          <Recuadro
            key={capa.i}
            capa={capa}
            src={direccionCapa(capa, { usuario, prueba: widget.prueba })}
            mapa={mapa}
            sale={sale}
            alSalir={quitar}
          />
        ))}
      </main>
      <PildoraEstado widget={widget} />
    </>
  );
}

function Recuadro({ capa, src, mapa, sale, alSalir }: {
  capa: CapaEscena; src: string; mapa: Mapa; sale: boolean; alSalir: (id: string) => void;
}) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setListo(true), ESPERA_MAXIMA_MS);
    return () => clearTimeout(t);
  }, []);

  // Apagada: se quita al terminar el desvanecido (si se vuelve a encender antes, se queda).
  useEffect(() => {
    if (!sale) return undefined;
    const t = setTimeout(() => alSalir(capa.i), DESVANECIDO_MS);
    return () => clearTimeout(t);
  }, [sale, capa.i, alSalir]);

  // Con cada página nueva (otra dinámica, otro usuario), el recuadro vuelve a esperar su aviso.
  useLayoutEffect(() => {
    if (!iframe.current) return undefined;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const entrada: Entrada = { iframe: iframe.current, lista: false, buzon: crearBuzon(), alListo: () => { espera = setTimeout(() => setListo(true), ESPERA_DIBUJO_MS); } };
    mapa.set(capa.i, entrada);
    return () => { clearTimeout(espera); if (mapa.get(capa.i) === entrada) mapa.delete(capa.i); };
  }, [capa.i, src, mapa]);

  const estilo: CSSProperties = {
    left: `${capa.x}%`,
    top: `${capa.y}%`,
    width: `${capa.an}%`,
    height: `${capa.al}%`,
    zIndex: (capa.z || 0) + 1,
    transitionDuration: `${DESVANECIDO_MS}ms`,
  };
  return (
    <iframe
      ref={iframe}
      className={`escena-capa${capa.h || sale ? ' oculta' : listo ? '' : ' cargando'}`}
      title={capa.i}
      src={src}
      style={estilo}
      data-capa={capa.i}
    />
  );
}
