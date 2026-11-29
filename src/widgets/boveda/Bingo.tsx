// =============================================================================
// widgets/boveda/Bingo.tsx — Modo «Bingo de regalos» de la Bóveda (boveda.html con md: 'bingo')
//
// Un cartón de 3 × 3 con un regalo en cada casilla (su imagen del Buscador y su nombre). Cada
// regalo que llega sella su casilla con un círculo de oro; las casillas de una línea completa
// brillan y aparece «¡Línea!» con su premio. Con el cartón lleno: «¡BINGO!» y el premio mayor
// (el texto secreto). A la derecha, el título, cuántas líneas van y cuántas casillas faltan.
// Reglas en motor.ts; estilos en bingo.css.
// =============================================================================

import { LINEAS_BINGO } from './config';
import { lineasCompletas, marcada, type EstadoBoveda } from './motor';
import './bingo.css';

const formato = new Intl.NumberFormat('es-CO');

export function Bingo({ estado, alQuitarLinea }: { estado: EstadoBoveda; alQuitarLinea: (clave: number) => void }) {
  const lineas = lineasCompletas(estado);
  const enLinea = new Set(lineas.flatMap((l) => [...(LINEAS_BINGO[l] ?? [])]));
  const faltan = estado.bingo.filter((_, i) => !marcada(estado, i)).length;

  return (
    <main className="bingo-escena" data-estado={estado.abierta ? 'lleno' : 'jugando'}>
      <div className="carton cristal">
        {estado.bingo.map((c, i) => {
          const sello = marcada(estado, i);
          const clases = ['casilla-bingo', sello && 'sellada', enLinea.has(i) && 'en-linea', !c.giftId && 'libre'].filter(Boolean).join(' ');
          return (
            <div key={i} className={clases}>
              {c.imagen ? <img src={c.imagen} alt="" /> : <span className="inicial-bingo">{!c.giftId ? '★' : c.nombre ? c.nombre.charAt(0).toUpperCase() : '🎁'}</span>}
              <span className="nombre-bingo">{c.giftId ? c.nombre || `Regalo ${c.giftId}` : 'Libre'}</span>
              {c.giftId && estado.porCasillaBingo > 1 && !sello ? (
                <span className="cuenta-bingo">{`${formato.format(estado.marcas[i] ?? 0)}/${formato.format(estado.porCasillaBingo)}`}</span>
              ) : null}
              <span className="sello" aria-hidden="true" />
            </div>
          );
        })}
      </div>

      <aside className="bingo-lado">
        <div className="bingo-titulo">{estado.titulo}</div>
        {estado.abierta ? (
          <div className="bingo-premio cristal" role="status" aria-live="polite">
            <span className="etiqueta-bingo">¡BINGO!</span>
            <span className="texto-bingo">{estado.secreto || '¡Cartón lleno!'}</span>
          </div>
        ) : (
          <>
            <div className="bingo-cifras">
              <span><b>{formato.format(lineas.length)}</b>{lineas.length === 1 ? ' línea' : ' líneas'}</span>
              <span><b>{formato.format(faltan)}</b>{faltan === 1 ? ' casilla falta' : ' casillas faltan'}</span>
            </div>
            {estado.linea ? (
              <div key={estado.linea.clave} className="bingo-linea cristal" role="status" aria-live="polite" onAnimationEnd={(ev) => { if (ev.animationName === 'linea-bingo') alQuitarLinea(estado.linea?.clave ?? 0); }}>
                <span className="etiqueta-bingo">¡Línea!</span>
                {estado.premioLinea ? <span className="texto-bingo">{estado.premioLinea}</span> : null}
              </div>
            ) : (
              <div className="bingo-pista">{estado.pista}</div>
            )}
          </>
        )}
      </aside>
    </main>
  );
}
