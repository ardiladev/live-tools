// =============================================================================
// widgets/jefe/mascota/Mascota.tsx — Modo «Mascota del LIVE» del Jefe (escena y dibujo)
//
// La criatura fantástica que armó la persona (componentes/criatura/) arriba y, debajo, una placa
// con su nombre, su nivel, la barra hacia el siguiente y lo último que pasó. Con cada nivel pasa a
// la siguiente forma de su especie. Los corazones (likes) y la celebración de un nivel nuevo se
// reinician con useReiniciarAnimacion. Reglas en motorMascota.ts.
// =============================================================================

import { useRef, useState, type CSSProperties } from 'react';
import { Criatura } from '../../../componentes/criatura/Criatura';
import { nombreForma, type Etapa } from '../../../componentes/criatura/especies';
import { useIntervalo } from '../../../hooks/useIntervalo';
import { useReiniciarAnimacion } from '../../../hooks/useReiniciarAnimacion';
import { conAlfa } from '../../../nucleo/tema';
import { animoDe, nivelDe, NIVEL_MAX, type EstadoMascota } from './motorMascota';
import './mascota.css';

const formato = new Intl.NumberFormat('es-CO');

const TEXTOS_ANIMO = {
  normal: '¡Dale regalos para que crezca!',
  feliz: '¡Le encantan tus likes!',
  comiendo: '¡Ñam, ñam!',
  dormida: 'Se quedó dormida… escribe en el chat para despertarla',
} as const;

// Corazones que suben con los likes y estrellas de la celebración: [x, y, retraso en ms].
const CORAZONES = [[44, 70, 0], [150, 62, 120], [128, 30, 240]] as const;
const ESTRELLAS = [[24, 60], [176, 60], [40, 150], [160, 150], [100, 14], [64, 24], [138, 26]] as const;

export function EscenaMascota({ estado }: { estado: EstadoMascota }) {
  const [ahora, setAhora] = useState(Date.now());
  useIntervalo(() => setAhora(Date.now()), 250);
  const raiz = useRef<HTMLElement>(null);
  useReiniciarAnimacion(raiz, 'corazones', estado.corazones);
  useReiniciarAnimacion(raiz, 'sube-nivel', estado.subidas);

  const n = nivelDe(estado.puntos, estado.porNivel);
  const forma = nombreForma(estado.aspecto.es, n.nivel);
  const animo = animoDe(estado, ahora);
  const clases = ['mascota-escena', estado.corazones > 0 && 'corazones', estado.subidas > 0 && 'sube-nivel'].filter(Boolean).join(' ');
  const texto = animo === 'comiendo' && estado.ultimaAccion ? estado.ultimaAccion : TEXTOS_ANIMO[animo];

  return (
    <main className={clases} ref={raiz} data-animo={animo} data-nivel={n.nivel} style={{ '--mascota': estado.aspecto.c1, '--mascota-suave': conAlfa(estado.aspecto.c1, 0.5), '--mascota-brillo': conAlfa(estado.aspecto.c1, 0.6) } as CSSProperties}>
      <div className="mascota-caja">
        <div className="mascota-cuerpo"><Criatura aspecto={estado.aspecto} etapa={n.nivel as Etapa} animo={animo} /></div>
        <Efectos />
        <div className="cartel-nivel" aria-hidden="true">{`¡Nivel ${n.nivel}: ${forma}!`}</div>
      </div>

      <div className="mascota-placa cristal">
        <div className="cabecera">
          <span className="nombre">{estado.nombre}</span>
          <span className="nivel">{`Nivel ${n.nivel} · ${forma}`}</span>
        </div>
        <div className="barra filo-oro">
          <div className={estado.animar ? 'relleno animado' : 'relleno'} style={{ width: `${Math.round(n.progreso * 100)}%` }} />
          <div className="cifra">
            {n.nivel >= NIVEL_MAX ? `¡Nivel máximo! · ${formato.format(Math.round(estado.puntos))} puntos` : `${formato.format(Math.floor(n.lleva))} / ${formato.format(n.necesita)}`}
          </div>
        </div>
        <div className="accion" aria-live="polite">{texto}</div>
      </div>
    </main>
  );
}

/** Corazones (likes), estrellas (nivel nuevo) y zetas (dormida), alrededor de la criatura. */
function Efectos() {
  return (
    <svg className="mascota-efectos" viewBox="0 0 200 200" aria-hidden="true">
      <g className="ma-estrellas">
        {ESTRELLAS.map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} style={{ '--i': i } as CSSProperties} />
        ))}
      </g>
      <g className="ma-corazones">
        {CORAZONES.map(([x, y, d], i) => (
          <path key={i} d={`M${x} ${y + 6}c-9-6-12-10-12-14a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 4-3 8-12 14z`} style={{ animationDelay: `${d}ms` }} />
        ))}
      </g>
      <g className="ma-zetas">
        <text x="146" y="70">z</text>
        <text x="160" y="50">z</text>
        <text x="176" y="28">Z</text>
      </g>
    </svg>
  );
}
