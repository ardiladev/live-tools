// =============================================================================
// widgets/duelo/Serie.tsx — El marcador de rondas, en el centro de la pantalla (sobre la línea divisoria)
//
// Arriba, qué ronda se juega; en medio, cuántas ha ganado cada una con una luz por ronda que hay que
// ganar; abajo, si es ronda única, mejor de 3 o mejor de 5. Con la serie ganada, dice quién se la llevó.
// Las cuentas están en serie.ts; el diseño, en serie.css.
// =============================================================================

import type { CSSProperties } from 'react';
import type { EquipoBarraActivacion } from '../barraActivacion/config';
import type { MarcadorSerie } from './serie';
import { mezclar } from './config';
import './serie.css';

export function Serie({ marcador: m, equipos }: { marcador: MarcadorSerie; equipos: readonly EquipoBarraActivacion[] }) {
  const unica = m.mejorDe === 1;
  const ganadora = m.ganador === null ? null : equipos[m.ganador];
  const luces = (lado: 0 | 1) => (
    <span className={lado ? 'luces der' : 'luces'} style={{ '--claro': mezclar(equipos[lado]?.color ?? '', 0.35), '--color': equipos[lado]?.color } as CSSProperties}>
      {Array.from({ length: m.meta }, (_, i) => <i key={i} className={i < m.victorias[lado] ? 'luz ganada' : 'luz'} />)}
    </span>
  );
  const titulo = unica ? 'Ronda única' : m.decisiva ? 'Ronda decisiva' : `Ronda ${m.numero}`;
  return (
    <div className="serie" data-decisiva={m.decisiva || undefined} data-ganada={ganadora && !unica ? '' : undefined} role="status">
      {/* La key repite la entrada con cada ronda nueva. */}
      <div className="serie-placa" key={`${titulo}-${ganadora ? 'fin' : ''}`}>
        <div className="serie-ronda">{ganadora && !unica ? '¡Gana el duelo!' : titulo}</div>
        {unica ? <div className="serie-vs">VS</div> : (
          <div className="serie-marcador" aria-label={`${m.victorias[0]} a ${m.victorias[1]}`}>
            {luces(0)}
            <span className="serie-cifras" key={m.victorias.join()}>{`${m.victorias[0]}–${m.victorias[1]}`}</span>
            {luces(1)}
          </div>
        )}
        {unica ? null : (
          <div className="serie-modo" style={ganadora ? { color: mezclar(ganadora.color, 0.45) } : undefined}>
            {ganadora ? ganadora.nombre : `Mejor de ${m.mejorDe}`}
          </div>
        )}
      </div>
    </div>
  );
}
