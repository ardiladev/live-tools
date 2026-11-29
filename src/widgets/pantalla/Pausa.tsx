// =============================================================================
// widgets/pantalla/Pausa.tsx — Modo «Pantalla de pausa» de pantalla.html (mo: 'pa', fase 5)
//
// Para los descansos (1080 × 1920 o 1920 × 1080): «Volvemos en» con la cuenta regresiva grande
// dentro de un anillo que se vacía, la próxima dinámica, los mejores apoyos del LIVE (si el
// Registro de bailarinas está puesto) y un mensaje. En 0: «¡Ya volvemos!». Sin pausa empezada,
// «Volvemos pronto». Estilos: pantalla.css (sección 5).
// =============================================================================

import { useState, type CSSProperties } from 'react';
import { useIntervalo } from '../../hooks/useIntervalo';
import type { LiveEnPantalla } from '../../nucleo/nube';
import { formatoReloj } from '../../nucleo/reloj';
import type { AjustesPantallaWidget } from './config';
import { mejoresApoyos } from './motor';

const formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const RADIO = 46;
const VUELTA = 2 * Math.PI * RADIO;

export function Pausa({ cfg, live }: { cfg: AjustesPantallaWidget; live: LiveEnPantalla }) {
  const [ahora, setAhora] = useState(Date.now());
  useIntervalo(() => setAhora(Date.now()), 250);
  const queda = Math.max(0, cfg.hasta - ahora);
  const total = Math.max(1, cfg.hasta - (cfg.inicio || cfg.hasta - queda));
  const empezada = cfg.hasta > 0;
  const lista = queda === 0 && empezada;
  const apoyos = cfg.fans ? mejoresApoyos(live, cfg.fans) : [];

  return (
    <main className="pantalla-pausa" data-estado={!empezada ? 'pronto' : lista ? 'lista' : 'cuenta'}>
      <div className="pausa-titulo">{lista ? '¡Ya volvemos!' : cfg.tituloPausa || 'Volvemos en'}</div>

      <div className="pausa-reloj" role="timer">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="pausa-fondo" cx="50" cy="50" r={RADIO} />
          <circle className="pausa-lleno" cx="50" cy="50" r={RADIO} style={{ strokeDasharray: VUELTA, strokeDashoffset: VUELTA * (1 - (empezada ? queda / total : 1)) } as CSSProperties} />
        </svg>
        <span className="pausa-tiempo">{!empezada ? 'Pronto' : lista ? '00:00' : formatoReloj(queda)}</span>
      </div>

      {cfg.proxima ? (
        <div className="pausa-proxima cristal">
          <span className="etiqueta-proxima">Lo que viene</span>
          <span className="texto-proxima">{cfg.proxima}</span>
        </div>
      ) : null}

      {apoyos.length ? (
        <div className="pausa-apoyos">
          <span className="etiqueta-proxima">Gracias por su apoyo</span>
          <ol className="fans">
            {apoyos.map(([apodo, m], i) => (
              <li key={`${i}-${apodo}`} className={`puesto-${i + 1}`}>
                <span className="puesto">{i + 1}</span>
                <span className="apodo">{apodo}</span>
                {cfg.monedasFans ? <span className="monedas-fan">{formato.format(m)}</span> : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {cfg.mensaje ? <div className="pausa-mensaje">{cfg.mensaje}</div> : null}
    </main>
  );
}
