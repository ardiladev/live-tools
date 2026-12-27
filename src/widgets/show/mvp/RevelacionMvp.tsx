// =============================================================================
// widgets/show/mvp/RevelacionMvp.tsx — El MVP de la ganadora, en grande (fase MVP del «Show por rondas»)
//
// Un repertorio de animaciones: qué animación toca en cada ronda lo decide repertorio.ts;
// los movimientos están en mvp.css. Con WebGL, el escenario, la medalla y la corona se dibujan en 3D
// (motor3d.ts, se carga aparte); si no está listo o no hay WebGL, queda la versión de CSS.
// =============================================================================

import { type CSSProperties, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Avatar, Corona } from '../piezas/Avatar';
import { aclarar, fmt, hash, iniciales } from '../motor/formato';
import type { BailarinaVista, MvpVista } from '../motor/motor';
import { Confeti } from '../piezas/piezas';
import { type AnimacionMvp, CHOQUE_S, respaldoCss } from './repertorio';
import type { Motor3D } from './tresD/motor3d';
import './mvp.css';

/** De dónde sale volando la foto del MVP: el centro y el diámetro de la foto de su bailarina. */
export interface OrigenMvp {
  x: number;
  y: number;
  d: number;
}

// Centro y tamaño de la foto grande (los mismos de .rev-foto en mvp.css).
const REV = { x: 540, y: 1180, d: 440 };
/** El centro de la pantalla en las coordenadas de .revelacion (el show va 150 px más arriba). */
const CENTRO = { x: 540, y: 1110 };

let motor3d: Motor3D | null = null;
let cargando: Promise<void> | null = null;

/**
 * Deja lista la animación en 3D antes de que toque (al validar la ronda). Si falla o no alcanza,
 * sale la de CSS. Con ?mvp3d=0 en la URL, siempre la de CSS.
 */
export async function prepararMvp(anim: AnimacionMvp): Promise<void> {
  // De a una: si llega otro pedido mientras tanto, espera su turno.
  while (cargando) await cargando;
  if (mvp3dListo(anim) || new URLSearchParams(location.search).get('mvp3d') === '0') return;
  cargando = (async () => {
    if (!motor3d || motor3d.perdido) motor3d = (await import('./tresD/motor3d')).crearMotor3D();
    await motor3d?.preparar(anim);
  })()
    .catch((e: unknown) => console.warn('MVP en 3D no disponible:', e))
    .finally(() => { cargando = null; });
  await cargando;
}

export const mvp3dListo = (anim: AnimacionMvp): boolean => motor3d?.lista === anim;

/** Desde el choque hasta que empiezan a subir los puntos, y cuánto tardan (ms). */
const CUENTA = { tras: 950, dura: 1100 };

const CHISPAS = Array.from({ length: 24 }, (_, i) => ({ a: i * 15 + ((i * 7) % 5), l: 400 + ((i * 97) % 190), dorada: i % 3 !== 0 }));
const DESTELLOS = [
  { x: 262, y: 1010, t: 54, r: 0 },
  { x: 800, y: 960, t: 70, r: 0.5 },
  { x: 838, y: 1290, t: 46, r: 1.1 },
  { x: 226, y: 1330, t: 62, r: 0.8 },
  { x: 700, y: 850, t: 38, r: 1.4 },
  { x: 352, y: 862, t: 42, r: 0.3 },
];

/** Motas de luz del fondo: lugar, tamaño y desfase. */
const MOTAS = Array.from({ length: 14 }, (_, i) => ({ x: (i * 397) % 1000, y: 380 + ((i * 611) % 1300), t: 50 + ((i * 53) % 110), r: (i * 1.7) % 6 }));

/** En qué puesto de la ruleta está el MVP (las fotos que pasan antes de frenar en él). */
const PUESTO_RULETA = 16;

/** Los 16 pedazos del rompecabezas: su lugar en la foto y desde dónde llegan. */
const PEDAZOS = Array.from({ length: 16 }, (_, i) => {
  const x = (i % 4) * 110;
  const y = Math.floor(i / 4) * 110;
  const angulo = (i * 137.5 * Math.PI) / 180;
  return { x, y, dx: Math.round(Math.cos(angulo) * 430 + (165 - x)), dy: Math.round(Math.sin(angulo) * 620 + (165 - y)), giro: (i % 2 ? 1 : -1) * (120 + i * 9) };
});

interface Props {
  anim: AnimacionMvp;
  mvp: MvpVista;
  b: BailarinaVista;
  titulo: string;
  origen: OrigenMvp;
  /** Los MVP de todas las bailarinas en la ronda (pasan en la ruleta). */
  candidatos: readonly MvpVista[];
  saliendo: boolean;
}

/** Un número que sube de 0 a `total` (rápido al principio, frena al final). */
function useCuenta(total: number, desde: number, dura: number): number {
  const [parte, setParte] = useState(0);
  useEffect(() => {
    const inicio = performance.now() + desde;
    let id = requestAnimationFrame(function paso(ahora) {
      const p = Math.min(1, Math.max(0, (ahora - inicio) / dura));
      setParte(1 - (1 - p) ** 3);
      if (p < 1) id = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(id);
  }, [desde, dura]);
  return parte >= 1 ? total : Math.floor(total * parte);
}

/** La corona grande: oro con volumen, el interior en sombra y piedras del color de la bailarina. */
function CoronaMvp({ color }: { color: string }) {
  const id = `mvp${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const puntas = [[14, 44], [58, 26], [120, 10], [182, 26], [226, 44]] as const;
  return (
    <svg viewBox="0 0 240 170" width={240} height={170} className="rev-corona" aria-hidden>
      <defs>
        <linearGradient id={`${id}o`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#8a4f10" />
          <stop offset="0.18" stopColor="#f0b440" />
          <stop offset="0.36" stopColor="#fff6cf" />
          <stop offset="0.55" stopColor="#f3bb48" />
          <stop offset="0.8" stopColor="#c47a1e" />
          <stop offset="1" stopColor="#6e3c0c" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0.35" stopColor="#5a2c04" stopOpacity="0" />
          <stop offset="1" stopColor="#5a2c04" stopOpacity="0.7" />
        </linearGradient>
        <radialGradient id={`${id}p`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor={aclarar(color, 0.35)} />
          <stop offset="0.75" stopColor={color} />
          <stop offset="1" stopColor="#1c0620" />
        </radialGradient>
        <radialGradient id={`${id}b`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fffef5" />
          <stop offset="0.5" stopColor="#f7c858" />
          <stop offset="1" stopColor="#8a4f10" />
        </radialGradient>
      </defs>
      {/* La parte de atrás, vista por dentro */}
      <path d="M30 118 L40 62 L78 96 L98 46 L120 92 L142 46 L162 96 L200 62 L210 118 Z" fill="#5f3208" />
      {/* El frente */}
      <path d="M34 146 L14 50 L66 98 L58 32 L104 88 L120 16 L136 88 L182 32 L174 98 L226 50 L206 146 Q120 172 34 146 Z" fill={`url(#${id}o)`} stroke="#6e3c0c" strokeWidth="2" strokeLinejoin="round" />
      <path d="M34 146 L14 50 L66 98 L58 32 L104 88 L120 16 L136 88 L182 32 L174 98 L226 50 L206 146 Q120 172 34 146 Z" fill={`url(#${id}s)`} />
      {/* La banda */}
      <path d="M29 122 Q120 148 211 122 L206 148 Q120 174 34 148 Z" fill={`url(#${id}o)`} stroke="#6e3c0c" strokeWidth="2" />
      <path d="M30 124 Q120 150 210 124" fill="none" stroke="#fffbe0" strokeWidth="2.5" opacity="0.85" />
      {puntas.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="10" fill={`url(#${id}b)`} />
      ))}
      <ellipse cx="120" cy="150" rx="13" ry="9.5" fill={`url(#${id}p)`} stroke="#6e3c0c" strokeWidth="2" />
      <circle cx="74" cy="146" r="7.5" fill={`url(#${id}p)`} stroke="#6e3c0c" strokeWidth="2" />
      <circle cx="166" cy="146" r="7.5" fill={`url(#${id}p)`} stroke="#6e3c0c" strokeWidth="2" />
      <path d="M120 58 L130 80 L120 104 L110 80 Z" fill={`url(#${id}p)`} stroke="#6e3c0c" strokeWidth="2" />
    </svg>
  );
}

/** Lo propio de cada animación, detrás de la foto grande (las que no lo necesitan, nada). */
function Entrada({ anim, en3d, mvp, b, candidatos }: { anim: AnimacionMvp; en3d: boolean; mvp: MvpVista; b: BailarinaVista; candidatos: readonly MvpVista[] }) {
  if (en3d && (anim === 'carta' || anim === 'focos')) return null; // van en la escena 3D
  if (anim === 'carta') {
    return (
      <div className="rev-carta">
        <Corona ancho={120} />
        <b>{b.numero}</b>
        <span>{b.nombre}</span>
      </div>
    );
  }
  if (anim === 'focos') {
    return (
      <>
        <div className="rev-foco" />
        <div className="rev-foco derecho" />
      </>
    );
  }
  if (anim === 'ruleta') {
    // Los demás MVP de la ronda, repetidos; si no hay otros, círculos con «?».
    const otros = candidatos.filter((x) => x.persona.uid !== mvp.persona.uid);
    const foto = (i: number) => {
      if (i === PUESTO_RULETA) return <Avatar key={i} nombre={mvp.persona.apodo} foto={mvp.persona.foto} tam={240} borde="#FFD36E" grosor={8} />;
      const x = otros[i % Math.max(1, otros.length)];
      return x ? <Avatar key={i} nombre={x.persona.apodo} foto={x.persona.foto} tam={240} grosor={6} /> : <Avatar key={i} nombre="?" color={b.color} tam={240} grosor={6} />;
    };
    return (
      <div className="rev-ruleta" style={{ '--n': PUESTO_RULETA } as CSSProperties}>
        <div className="rev-puntero" />
        <div className="rev-cinta">{Array.from({ length: PUESTO_RULETA + 3 }, (_, i) => foto(i))}</div>
      </div>
    );
  }
  if (anim === 'rompecabezas') {
    return (
      <>
        {PEDAZOS.map((p, i) => (
          <div
            key={i}
            className="rev-pedazo"
            style={{ left: REV.x - REV.d / 2 + p.x, top: REV.y - REV.d / 2 + p.y, '--px': `${p.dx}px`, '--py': `${p.dy}px`, '--pr': `${p.giro}deg` } as CSSProperties}
          >
            <div style={{ position: 'absolute', left: -p.x, top: -p.y }}>
              <Avatar nombre={mvp.persona.apodo} foto={mvp.persona.foto} tam={REV.d} borde="#FFD36E" grosor={12} />
            </div>
          </div>
        ))}
      </>
    );
  }
  return null;
}

/** El fondo de la versión de CSS. */
function Decorado() {
  return (
    <>
      <div className="rev-decorado" />
      {MOTAS.map((p, i) => (
        <i key={i} className={`rev-mota ${i % 2 ? 'color' : ''}`} style={{ left: p.x, top: p.y, width: p.t, height: p.t, animationDelay: `${-p.r}s` }} />
      ))}
      <div className="rev-vineta" />
    </>
  );
}

/** Las luces y chispas de la versión de CSS. */
function Luces({ semilla, choque }: { semilla: number; choque: number }) {
  return (
    <>
      <div className="rev-aura" />
      <div className="rayos" />
      <div className="rayos contra" />
      <div className="rev-onda" />
      <div className="rev-onda segunda" />
      <div className="rev-chispas">
        {CHISPAS.map((p, i) => (
          <i key={i} className={p.dorada ? '' : 'color'} style={{ '--a': `${p.a}deg`, '--l': `${p.l}px` } as CSSProperties} />
        ))}
      </div>
      <div className="rev-lejos">
        <Confeti semilla={semilla + 104_729} cantidad={45} arriba={420} abajo={1500} desde={choque + 0.1} />
      </div>
    </>
  );
}

/**
 * El MVP de la ganadora, en grande, con una de las animaciones del repertorio: cambia cómo llega la
 * foto; luego todas siguen igual (destello, título, corona y los puntos subiendo desde 0).
 * Con `saliendo` se despide (se encoge y se apaga) antes de que la fase la quite.
 */
export function RevelacionMvp({ anim: pedida, mvp, b, titulo, origen, candidatos, saliendo }: Props) {
  // En 3D solo si ya está listo al empezar (no se cambia a mitad de camino).
  const [en3d] = useState(() => motor3d?.lista === pedida);
  const anim = en3d ? pedida : respaldoCss(pedida);
  const choque = CHOQUE_S[anim];
  const puntos = useCuenta(mvp.puntos, choque * 1000 + CUENTA.tras, CUENTA.dura);
  const semilla = hash(mvp.persona.uid) + b.numero;
  // Los apodos largos se achican para caber en una línea.
  const letra = Math.max(50, Math.min(108, Math.floor(1600 / Math.max(1, [...mvp.persona.apodo].length))));
  const sitio = useRef<HTMLDivElement>(null);
  const foto = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!en3d || motor3d?.lista !== anim) return;
    return motor3d.empezar(sitio.current!, foto.current!, {
      color: b.color,
      numero: b.numero,
      nombre: b.nombre,
      iniciales: iniciales(mvp.persona.apodo),
      ...(mvp.persona.foto ? { foto: mvp.persona.foto } : {}),
      origen: { x: origen.x - CENTRO.x, y: CENTRO.y - origen.y, e: origen.d / REV.d },
    });
    // Los datos son los del momento en que empieza: la ronda ya cerró.
  }, []);
  useEffect(() => {
    if (en3d && saliendo) motor3d?.salir();
  }, [en3d, saliendo]);
  const estilo = {
    '--t': `${choque}s`,
    '--c': b.color,
    '--c2': aclarar(b.color),
    '--ox': `${origen.x - REV.x}px`,
    '--oy': `${origen.y - REV.y}px`,
    '--oe': origen.d / REV.d,
  } as CSSProperties;
  return (
    <div className={`revelacion anim-${anim} ${en3d ? 'con-3d' : ''} ${saliendo ? 'sale' : ''}`} style={estilo}>
      <div className="velo" />
      <div className="rev-fondo" ref={sitio}>
        {!en3d && <Decorado />}
      </div>
      <div className="rev-escena">
        {!en3d && <Luces semilla={semilla} choque={choque} />}
        <div className="rev-titulo">
          <span>{titulo}</span>
        </div>
        <Entrada anim={anim} en3d={en3d} mvp={mvp} b={b} candidatos={candidatos} />
        <div className="rev-espacio">
          <div className="rev-foto" ref={foto}>
            {!en3d && (
              <>
                {anim === 'meteoro' && <div className="rev-cola" />}
                <div className="rev-pared" />
                <div className="rev-aro" />
                <div className="rev-bisel" />
              </>
            )}
            <Avatar nombre={mvp.persona.apodo} foto={mvp.persona.foto} tam={REV.d} borde="#FFD36E" grosor={en3d ? 0 : 12} />
            <div className="rev-vidrio" />
            {anim === 'focos' && <div className="rev-sombra">?</div>}
            {!en3d && <CoronaMvp color={b.color} />}
          </div>
        </div>
        {DESTELLOS.map((d, i) => (
          <i key={i} className="rev-destello" style={{ left: d.x, top: d.y, width: d.t, height: d.t, animationDelay: `${choque + 0.75 + d.r}s` }} />
        ))}
        <Confeti semilla={semilla} cantidad={en3d ? 22 : 70} arriba={420} abajo={1500} desde={choque} />
        <Confeti semilla={semilla + 7919} cantidad={en3d ? 16 : 50} arriba={300} abajo={1300} desde={choque + (CUENTA.tras + CUENTA.dura) / 1000 - 0.3} />
        <div className="rev-texto">
          <div className="rev-apodo" style={{ fontSize: letra }}>
            {mvp.persona.apodo}
          </div>
          <div className="rev-apoyo">
            apoyó a{' '}
            <b>
              #{b.numero} {b.nombre}
            </b>{' '}
            con
          </div>
          <div className="rev-puntos">
            <span className="oro">{fmt(puntos)} PUNTOS</span>
          </div>
          <div className="rev-detalle">
            {fmt(mvp.reg)} de regalos · {fmt(mvp.taps)} taps
          </div>
        </div>
      </div>
      <div className="rev-flash" />
    </div>
  );
}
