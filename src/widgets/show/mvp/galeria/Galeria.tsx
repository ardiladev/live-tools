// =============================================================================
// widgets/show/mvp/galeria/Galeria.tsx — show.html?vista=galeria: todas las animaciones del MVP, sin jugar rondas
//
// Un botón por animación (con datos de ejemplo) y «Reproducir todas», que las pasa seguidas. Usa la
// misma RevelacionMvp del show y los tiempos de una fase MVP de 10 s. No se conecta a nada.
// =============================================================================

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { BailarinaVista, MvpVista } from '../../motor/motor';
import { mvp3dListo, prepararMvp, RevelacionMvp } from '../RevelacionMvp';
import { ANCHO } from '../../piezas/piezas';
import { type AnimacionMvp, ANIMACIONES_MVP, esHistoria } from '../repertorio';
import { fotoDeEjemplo } from '../../motor/simulador';
import './galeria.css';

const ALTO = 1920;
/** Lo que dura la animación en una fase de 10 s, y su despedida (ms). */
const DURA = 6500;
const SALE = 500;

const NOMBRES: Record<AnimacionMvp, string> = {
  volcan: 'Volcán', bombardeo: 'Bombardeo', cofre: 'Cofre del tesoro', boveda: 'Bóveda', dragon: 'Dragón',
  cohete: 'Cohete', rayo: 'Rayo', hielo: 'Hielo', forja: 'Forja', ovni: 'Ovni', templo: 'Templo perdido',
  kraken: 'Kraken', agujero: 'Agujero negro', geoda: 'Geoda', demolicion: 'Demolición',
  vuelo: 'Vuelo', meteoro: 'Meteoro', carta: 'Carta', ruleta: 'Ruleta', focos: 'Focos', rompecabezas: 'Rompecabezas',
};
const GRUPOS = [
  { titulo: 'Historias', lista: ANIMACIONES_MVP.filter(esHistoria) },
  { titulo: 'Cortas', lista: ANIMACIONES_MVP.filter((a) => !esHistoria(a)) },
];
const ORDEN = GRUPOS.flatMap((g) => g.lista);

const CANDIDATOS: MvpVista[] = [['Mariana', 330, 280, 1510], ['Leo', 200, 240, 760], ['Cami', 20, 350, 505]].map(([apodo, h1, h2, reg], i) => ({
  persona: { uid: `galeria-${i}`, apodo: String(apodo), foto: fotoDeEjemplo(Number(h1), Number(h2)) },
  puntos: Number(reg) + 12, reg: Number(reg), tap: 12, taps: 120,
}));

interface Escena {
  anim: AnimacionMvp;
  fase: 'prepara' | 'corre' | 'sale' | 'fin';
  /** Cambia en cada pedido: descarta los que quedaron atrás y vuelve a montar la animación. */
  turno: number;
  seguidas: boolean;
}

export function Galeria() {
  const [color, setColor] = useState('#e0357a');
  const [escena, setEscena] = useState<Escena | null>(null);
  const turno = useRef(0);
  const pedir = (anim: AnimacionMvp, seguidas = false) => setEscena({ anim, fase: 'prepara', turno: ++turno.current, seguidas });

  useEffect(() => {
    if (!escena || escena.fase === 'fin') return;
    let vigente = true;
    const pasar = (fase: Escena['fase']) => {
      if (vigente) setEscena({ ...escena, fase });
    };
    if (escena.fase === 'prepara') {
      void prepararMvp(escena.anim).then(() => pasar('corre'));
      return () => { vigente = false; };
    }
    const id = setTimeout(() => {
      if (escena.fase === 'corre') return pasar('sale');
      const sigue = escena.seguidas ? ORDEN[ORDEN.indexOf(escena.anim) + 1] : undefined;
      if (sigue) pedir(sigue, true);
      else pasar('fin');
    }, escena.fase === 'corre' ? DURA : SALE);
    return () => { vigente = false; clearTimeout(id); };
  }, [escena]);

  const visor = useRef<HTMLDivElement>(null);
  const [e, setE] = useState({ s: 0, x: 0, y: 0 });
  useEffect(() => {
    const el = visor.current!;
    const ob = new ResizeObserver(() => {
      const s = Math.min(el.clientWidth / ANCHO, el.clientHeight / ALTO);
      setE({ s, x: (el.clientWidth - ANCHO * s) / 2, y: (el.clientHeight - ALTO * s) / 2 });
    });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);

  const b: BailarinaVista = { id: 'galeria', nombre: 'Valentina', color, numero: 7, activa: true } as BailarinaVista;
  const corriendo = escena && (escena.fase === 'corre' || escena.fase === 'sale');
  return (
    <div className="galeria" style={{ '--gc': color } as CSSProperties}>
      <aside className="gal-menu">
        <h1>Animaciones del MVP</h1>
        {escena?.seguidas && escena.fase !== 'fin' ? (
          <button type="button" className="gal-todas" onClick={() => setEscena(null)}>Detener</button>
        ) : (
          <button type="button" className="gal-todas" onClick={() => pedir(ORDEN[0]!, true)}>Reproducir todas</button>
        )}
        <label className="gal-color">
          Color de la bailarina
          <input type="color" value={color} onChange={(x) => setColor(x.target.value)} />
        </label>
        {GRUPOS.map((g) => (
          <section key={g.titulo}>
            <h2>{g.titulo}</h2>
            <div className="gal-lista">
              {g.lista.map((a) => (
                <button key={a} type="button" aria-pressed={escena?.anim === a} onClick={() => pedir(a)}>{NOMBRES[a]}</button>
              ))}
            </div>
          </section>
        ))}
      </aside>
      <div className="gal-visor" ref={visor}>
        <div className="marco gal-lienzo" style={{ width: ANCHO, height: ALTO, transform: `translate(${e.x}px, ${e.y}px) scale(${e.s})` }}>
          <div className="batalla">
            {corriendo && (
              <RevelacionMvp
                key={escena.turno}
                anim={escena.anim}
                mvp={CANDIDATOS[0]!}
                b={b}
                titulo="MVP DE LA RONDA 1"
                origen={{ x: 540, y: 500, d: 150 }}
                candidatos={CANDIDATOS}
                saliendo={escena.fase === 'sale'}
              />
            )}
          </div>
        </div>
        <p className="gal-estado" role="status">
          {!escena && 'Elige una animación'}
          {escena?.fase === 'prepara' && `Preparando ${NOMBRES[escena.anim]}…`}
          {corriendo && !mvp3dListo(escena.anim) && 'Sin 3D en este navegador: sale una versión sencilla'}
          {escena?.fase === 'fin' && <button type="button" onClick={() => pedir(escena.anim)}>Repetir {NOMBRES[escena.anim]}</button>}
        </p>
      </div>
    </div>
  );
}
