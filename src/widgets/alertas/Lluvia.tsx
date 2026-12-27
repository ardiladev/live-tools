// =============================================================================
// widgets/alertas/Lluvia.tsx — «Lluvia de regalos» de las Alertas (a pantalla completa)
//
// Confeti (del color de la bailarina, oro y blanco) y monedas de oro que caen girando, y en el
// centro «¡Lluvia de regalos!» con quién la envió y para qué bailarina. Dura `duracionMs` y
// después avisa (alTerminar). Las piezas salen de piezasLluvia (reglasLluvia.ts); estilos en lluvia.css.
// Los colores llegan ya calculados (sin color-mix() con variables: OBS viejo lo pinta negro).
// =============================================================================

import { useEffect, type CSSProperties } from 'react';
import { conAlfa } from '../../nucleo/tema';
import { COLOR_LLUVIA, piezasLluvia, type Lluvia as DatosLluvia } from './reglasLluvia';
import './lluvia.css';

const formato = new Intl.NumberFormat('es-CO');
const TONOS = (color: string): string[] => [color, COLOR_LLUVIA, '#FFFFFF'];

export function Lluvia({ lluvia, duracionMs, alTerminar }: { lluvia: DatosLluvia; duracionMs: number; alTerminar: () => void }) {
  useEffect(() => {
    const t = setTimeout(alTerminar, duracionMs);
    return () => clearTimeout(t);
  }, [lluvia.clave]); // eslint-disable-line react-hooks/exhaustive-deps

  const tonos = TONOS(lluvia.color);
  const estilo = {
    '--color': lluvia.color,
    '--color-brillo': conAlfa(lluvia.color, 0.6),
    '--duracion-lluvia': `${duracionMs}ms`,
  } as CSSProperties;

  return (
    <div className="lluvia" style={estilo} aria-live="polite">
      {piezasLluvia(lluvia.clave).map((p, i) => (
        <span
          key={i}
          className={p.tipo === 'moneda' ? 'pieza moneda-lluvia' : 'pieza confeti'}
          style={{
            left: `${p.x}%`,
            width: `${p.tamano}vmin`,
            height: p.tipo === 'moneda' ? `${p.tamano}vmin` : `${p.tamano * 0.45}vmin`,
            background: p.tipo === 'moneda' ? undefined : tonos[p.tono],
            animationDelay: `${p.retraso}s`,
            animationDuration: `${p.duracion}s`,
            '--giro': `${p.giro}deg`,
            '--vaiven': `${p.vaiven}vw`,
          } as CSSProperties}
        />
      ))}
      <div className="cartel-lluvia">
        <span className="titulo-lluvia">¡Lluvia de regalos!</span>
        <span className="quien-lluvia">{lluvia.usuario}</span>
        <span className="detalle-lluvia">
          {lluvia.monedas ? `${formato.format(lluvia.monedas)} monedas` : ''}
          {lluvia.bailarina ? <>{lluvia.monedas ? ' para ' : 'Para '}<b>{lluvia.bailarina}</b></> : null}
        </span>
      </div>
    </div>
  );
}
