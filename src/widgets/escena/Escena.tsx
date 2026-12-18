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
// Los recuadros se pintan siempre en el mismo orden (por id) y la capa se da con z-index:
// mover un <iframe> dentro de la página lo recargaría y perdería su estado.
// =============================================================================

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useWidget } from '../../hooks/useWidget';
import { capasDe, crearBuzon, direccionCapa, type Buzon, type CapaEscena, type ConfigEscena } from '../../nucleo/escena';
import type { EventoLive } from '../../tipos/eventos';
import './escena.css';

/** Un recuadro ya montado: su <iframe>, si ya avisó que está listo, y lo que espera entregarle. */
interface Entrada {
  iframe: HTMLIFrameElement;
  lista: boolean;
  buzon: Buzon;
}

type Mapa = Map<string, Entrada>;

function entregar(entrada: Entrada, evento: EventoLive): void {
  entrada.iframe.contentWindow?.postMessage({ tipo: 'live', evento }, location.origin);
}

export function Escena() {
  const [capas, setCapas] = useState<CapaEscena[]>([]);
  const [usuario, setUsuario] = useState('');
  const mapa = useRef<Mapa>(new Map()).current;

  const widget = useWidget<ConfigEscena>({
    alConfig: (config) => {
      setCapas(capasDe(config));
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
        for (const evento of entrada.buzon.vaciar()) entregar(entrada, evento);
      }
    };
    addEventListener('message', alMensaje);
    return () => removeEventListener('message', alMensaje);
  }, [mapa]);

  // Siempre en el mismo orden (por id): la capa la da el z-index, no el orden en la página.
  const enOrden = useMemo(() => [...capas].sort((a, b) => a.i.localeCompare(b.i)), [capas]);

  return (
    <>
      <main className="escena-unica">
        {enOrden.map((capa) => (
          <Recuadro
            key={capa.i}
            capa={capa}
            src={direccionCapa(capa, { usuario, prueba: widget.prueba })}
            mapa={mapa}
          />
        ))}
      </main>
      <PildoraEstado widget={widget} />
    </>
  );
}

function Recuadro({ capa, src, mapa }: { capa: CapaEscena; src: string; mapa: Mapa }) {
  const iframe = useRef<HTMLIFrameElement>(null);

  // Con cada página nueva (otra dinámica, otro usuario), el recuadro vuelve a esperar su aviso.
  useLayoutEffect(() => {
    if (!iframe.current) return undefined;
    const entrada: Entrada = { iframe: iframe.current, lista: false, buzon: crearBuzon() };
    mapa.set(capa.i, entrada);
    return () => { if (mapa.get(capa.i) === entrada) mapa.delete(capa.i); };
  }, [capa.i, src, mapa]);

  const estilo: CSSProperties = {
    left: `${capa.x}%`,
    top: `${capa.y}%`,
    width: `${capa.an}%`,
    height: `${capa.al}%`,
    zIndex: (capa.z || 0) + 1,
  };
  return (
    <iframe
      ref={iframe}
      className={capa.h ? 'escena-capa oculta' : 'escena-capa'}
      title={capa.i}
      src={src}
      style={estilo}
      data-capa={capa.i}
    />
  );
}
