// =============================================================================
// widgets/duelo/Hilera.tsx — Quienes apoyan a una bailarina, como burbujas en fila
//
// Cada persona es una burbuja con su foto de TikTok (o su inicial, si TikTok no la mandó o ya no
// carga). Si caben, se quedan quietas; si no, la fila se repite dos veces y se desliza sin fin de
// derecha a izquierda. Quien se une entra al final de la fila sin que el barrido salte.
// =============================================================================

import { useLayoutEffect, useRef, useState } from 'react';
import type { Apoyo } from '../barraActivacion/motor';

/** Velocidad del barrido, en burbujas por segundo (igual en cualquier tamaño de pantalla). */
const BURBUJAS_POR_S = 0.8;

export function Hilera({ apoyos }: { apoyos: readonly Apoyo[] }) {
  const marco = useRef<HTMLDivElement>(null);
  const cinta = useRef<HTMLDivElement>(null);
  const tanda = useRef<HTMLUListElement>(null);
  /** Lo que mide la fila si no cabe (0 = cabe y se queda quieta). */
  const [largo, setLargo] = useState(0);
  const recorrido = useRef(0); // píxeles ya recorridos: el barrido sigue desde ahí
  const cantidad = apoyos.length;

  useLayoutEffect(() => {
    const [m, t] = [marco.current, tanda.current];
    if (!m || !t) return undefined;
    const medir = (): void => {
      const separacion = parseFloat(getComputedStyle(t).paddingRight) || 0;
      setLargo(t.offsetWidth - separacion > m.clientWidth + 1 ? t.offsetWidth : 0);
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(m);
    observador.observe(t);
    return () => observador.disconnect();
  }, []);

  useLayoutEffect(() => {
    const c = cinta.current;
    if (!c || !largo || !cantidad || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      recorrido.current = 0;
      return undefined;
    }
    const pxPorMs = ((largo / cantidad) * BURBUJAS_POR_S) / 1000;
    const animacion = c.animate(
      [{ transform: 'translateX(0)' }, { transform: `translateX(${-largo}px)` }],
      { duration: largo / pxPorMs, iterations: Infinity },
    );
    animacion.currentTime = (recorrido.current % largo) / pxPorMs;
    return () => {
      recorrido.current = (Number(animacion.currentTime) * pxPorMs) % largo;
      animacion.cancel();
    };
  }, [largo, cantidad]);

  const burbujas = apoyos.map((a) => <Persona key={a.clave} apoyo={a} />);
  return (
    <div className={largo ? 'hilera barrido' : 'hilera'} ref={marco}>
      <div className="cinta" ref={cinta}>
        <ul className="tanda" ref={tanda}>{burbujas}</ul>
        {largo ? <ul className="tanda" aria-hidden="true">{burbujas}</ul> : null}
      </div>
    </div>
  );
}

function Persona({ apoyo: { nombre, foto } }: { apoyo: Apoyo }) {
  const [fallo, setFallo] = useState('');
  return (
    <li className="persona" title={nombre}>
      {foto && foto !== fallo
        ? <img src={foto} alt={nombre} referrerPolicy="no-referrer" onError={() => setFallo(foto)} />
        : <span>{(Array.from(nombre.trim())[0] ?? '?').toUpperCase()}</span>}
    </li>
  );
}
