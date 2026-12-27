// =============================================================================
// widgets/ruleta/Ruleta.tsx — Widget "Ruleta de regalos" (ruleta.html, 1080 × 1920)
//
// La estructura es la misma del HTML original: aviso (quién envió; en reposo, con qué regalo
// se gira) → rueda (puntero + canvas) → resultado → cola. React la crea UNA vez y el motor
// (motor.ts, port del original) dibuja, gira y anima sobre esos elementos, como siempre.
// Dos estilos independientes: ruleta.css (la normal, portado tal cual) y ruleta-premium.css (la
// premium, `pm` = 1). Se importan como texto y solo se pone en la página el que toca.
// =============================================================================

import { useLayoutEffect, useRef, useState } from 'react';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useWidget } from '../../hooks/useWidget';
import type { ConfigRuleta } from './config';
import { crearMotorRuleta, type MotorRuleta } from './motor';
import estiloPremium from './ruleta-premium.css?inline';
import estiloNormal from './ruleta.css?inline';

export function Ruleta() {
  const escena = useRef<HTMLElement>(null);
  const aviso = useRef<HTMLDivElement>(null);
  const resultado = useRef<HTMLDivElement>(null);
  const cola = useRef<HTMLDivElement>(null);
  const puntero = useRef<SVGSVGElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const motor = useRef<MotorRuleta | null>(null);
  const [premium, setPremium] = useState(false);

  // El motor se crea antes de que useWidget entregue la primera configuración (los efectos
  // corren en el orden en que se declaran).
  useLayoutEffect(() => {
    if (!escena.current || !aviso.current || !resultado.current || !cola.current || !puntero.current || !lienzo.current) return undefined;
    motor.current = crearMotorRuleta({
      escena: escena.current, aviso: aviso.current, resultado: resultado.current,
      cola: cola.current, puntero: puntero.current, lienzo: lienzo.current,
    });
    return () => {
      motor.current?.detener();
      motor.current = null;
    };
  }, []);

  const widget = useWidget<ConfigRuleta>({
    alConfig: (cfg) => {
      setPremium(cfg.pm === 1);
      motor.current?.aplicarConfig(cfg);
    },
    alEvento: (evento) => motor.current?.alEvento(evento),
  });

  return (
    <>
      <style>{premium ? estiloPremium : estiloNormal}</style>
      <main className="escena" id="escena" ref={escena}>
        {/* Quién envió el regalo */}
        <div className="aviso cristal" id="aviso" aria-live="polite" ref={aviso} />

        {/* La rueda: el canvas la dibuja y el puntero marca el premio */}
        <div className="rueda">
          {/* Puntero: gema facetada de oro bruñido (proporción 1 : φ). Cada faceta tiene su
              degradado para dar volumen; arriba, un destello con desenfoque. */}
          <svg className="puntero" id="puntero" viewBox={premium ? '0 0 80 100' : '0 0 60 97'} aria-hidden="true" ref={puntero}>
            {premium ? <PunteroPremium /> : (
            <>
            <defs>
              <linearGradient id="faceta1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF4C2" /><stop offset="1" stopColor="#E2BE57" /></linearGradient>
              <linearGradient id="faceta2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#EBCF73" /><stop offset="1" stopColor="#C39A2E" /></linearGradient>
              <linearGradient id="faceta3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D4AF37" /><stop offset="1" stopColor="#8C6216" /></linearGradient>
              <linearGradient id="faceta4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#AA771C" /><stop offset="1" stopColor="#5E400C" /></linearGradient>
              <filter id="destello" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="1.4" /></filter>
            </defs>
            {/* Corona (arriba) y pabellón (la punta), dos facetas cada uno */}
            <path d="M14 4 H30 V22 H4 Z" fill="url(#faceta1)" />
            <path d="M30 4 H46 L56 22 H30 Z" fill="url(#faceta2)" />
            <path d="M4 22 H30 L30 93 Z" fill="url(#faceta3)" />
            <path d="M30 22 H56 L30 93 Z" fill="url(#faceta4)" />
            {/* Aristas finas de luz */}
            <path d="M14 4 H46 L56 22 L30 93 L4 22 Z M4 22 H56 M30 4 V93" fill="none" stroke="#FFF1C1" strokeOpacity=".7" strokeWidth=".8" strokeLinejoin="round" />
            {/* Destello */}
            <circle cx="21" cy="11" r="3" fill="#FFFFFF" filter="url(#destello)" />
            <circle cx="21" cy="11" r="1.1" fill="#FFFFFF" />
            </>
            )}
          </svg>
          <canvas id="lienzo" width={1000} height={1000} aria-label="Ruleta de premios" ref={lienzo} />
        </div>

        {/* El premio que salió y los giros que esperan turno */}
        <div className="resultado cristal" id="resultado" aria-live="polite" ref={resultado} />
        <div className="cola cristal" id="cola" ref={cola} />
      </main>
      <PildoraEstado widget={widget} />
    </>
  );
}

/** El puntero de la ruleta premium: una flecha de metal con una amatista (colores en ruleta-premium.css). */
function PunteroPremium() {
  return (
    <>
      <defs>
        <linearGradient id="metalPremium" x1="0" y1="0" x2="1" y2="1"><stop offset="0" /><stop offset=".45" /><stop offset="1" /></linearGradient>
        <radialGradient id="joyaPremium" cx=".38" cy=".3" r=".75"><stop offset="0" stopColor="#E3B5FF" /><stop offset=".4" stopColor="#8E35C4" /><stop offset="1" stopColor="#2A0B45" /></radialGradient>
      </defs>
      <path d="M40 98 L12 46 A33 33 0 1 1 68 46 Z" fill="url(#metalPremium)" />
      <path d="M40 86 L19 44 A25.5 25.5 0 1 1 61 44 Z" fill="#17052A" />
      <circle cx="40" cy="31" r="18" fill="url(#joyaPremium)" stroke="url(#metalPremium)" strokeWidth="3" />
      <ellipse cx="34" cy="23" rx="6" ry="3.6" fill="#FFFFFF" fillOpacity=".7" transform="rotate(-28 34 23)" />
    </>
  );
}
