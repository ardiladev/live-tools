// =============================================================================
// componentes/criatura/Criatura.tsx — El dibujo de una criatura fantástica (o de su huevo)
//
//   <Criatura aspecto={aspecto} etapa={3} animo="normal" />
//
// SVG propio, sin imágenes: por eso acepta cualquier color. `etapa` 0 = huevo (con `progreso` se
// va rajando), 1 a 5 = sus formas. De una forma a otra cambian el tamaño, las proporciones (de
// cabezona a majestuosa) y, sobre todo, lo propio de su especie: ver Atras y Cabeza. Desde la
// forma 3 lleva una gema, desde la 4 un collar de oro y un círculo mágico, y en la 5 un halo.
// Las estrellas de ascensión giran alrededor. Usa solo SVG y CSS que entienden los navegadores
// viejos de OBS (sin color-mix ni :has). Animaciones y ánimos: criatura.css.
// Secciones: 1. Medidas y colores · 2. Magia · 3. Detrás del cuerpo · 4. Cuerpo · 5. Cabeza
//            6. Cara · 7. Accesorios · 8. Huevo · 9. Criatura
// =============================================================================

import { memo, useId, type CSSProperties, type ReactNode } from 'react';
import { mezclar } from '../../nucleo/tema';
import type { Accesorio, Aspecto, Especie, Etapa, Magia, Ojos, Piel } from './especies';
import {
  alaMembrana, aleta, CABEZA, CABEZA_ANCHA, cinta, colaZorro, COPO, CORAZON, cuerpo, ESTRELLA4, ESTRELLA5, HOJA, LLAMA, LUNA,
  PETALO, pluma, puntaZorro, RAYO,
} from './trazos';
import './criatura.css';

export type AnimoCriatura = 'normal' | 'feliz' | 'comiendo' | 'dormida';


// -----------------------------------------------------------------------------
// 1. Medidas y colores
// -----------------------------------------------------------------------------

/** Por forma (1 a 5): centro de la cabeza, su escala, ancho del cuello y de la base, y tamaño total. */
const MEDIDAS = {
  hy: [-84, -100, -118, -134, -148],
  hs: [1.06, 1.03, 0.98, 0.94, 0.92],
  tw: [28, 30, 31, 33, 35],
  bw: [38, 43, 48, 53, 58],
  total: [0.74, 0.84, 0.92, 0.97, 1],
} as const;

interface Pinceles {
  e: number; // índice de la forma: 0 a 4
  etapa: number;
  a: Aspecto;
  /** Rellenos con volumen (degradados) y colores planos. */
  piel: string; detalle: string; magia: string; oro: string;
  borde: string; bordeDetalle: string; clara: string; detalleClaro: string; magiaClara: string;
  hy: number; hs: number; tw: number; bw: number; ny: number;
}

const TINTA = '#241433';

function pinceles(a: Aspecto, etapa: number, id: string): Pinceles {
  const e = Math.min(4, Math.max(0, etapa - 1));
  const hy = MEDIDAS.hy[e]!;
  return {
    e, etapa, a,
    piel: `url(#${id}p)`, detalle: `url(#${id}d)`, magia: `url(#${id}m)`, oro: `url(#${id}o)`,
    borde: mezclar(a.c1, TINTA, 0.5), bordeDetalle: mezclar(a.c2, TINTA, 0.45),
    clara: mezclar(a.c1, '#FFFFFF', 0.62), detalleClaro: mezclar(a.c2, '#FFFFFF', 0.5), magiaClara: mezclar(a.c4, '#FFFFFF', 0.6),
    hy, hs: MEDIDAS.hs[e]!, tw: MEDIDAS.tw[e]!, bw: MEDIDAS.bw[e]!, ny: hy + 34,
  };
}

function Degradados({ a, id }: { a: Aspecto; id: string }) {
  const volumen = (clave: string, c: string) => (
    <radialGradient id={id + clave} cx="36%" cy="20%" r="88%">
      <stop offset="0" stopColor={mezclar(c, '#FFFFFF', 0.5)} />
      <stop offset=".45" stopColor={c} />
      <stop offset="1" stopColor={mezclar(c, '#2B1650', 0.34)} />
    </radialGradient>
  );
  return (
    <defs>
      {volumen('p', a.c1)}
      {volumen('d', a.c2)}
      <radialGradient id={`${id}m`} cx="40%" cy="30%" r="75%">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset=".4" stopColor={mezclar(a.c4, '#FFFFFF', 0.25)} />
        <stop offset="1" stopColor={a.c4} />
      </radialGradient>
      <radialGradient id={`${id}h`}>
        <stop offset="0" stopColor={mezclar(a.c4, '#FFFFFF', 0.35)} stopOpacity=".85" />
        <stop offset=".45" stopColor={a.c4} stopOpacity=".38" />
        <stop offset="1" stopColor={a.c4} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFF6CF" />
        <stop offset=".5" stopColor="#F4C84A" />
        <stop offset="1" stopColor="#B07C17" />
      </linearGradient>
      <linearGradient id={`${id}i`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={mezclar(a.c3, '#120A1E', 0.72)} />
        <stop offset=".55" stopColor={a.c3} />
        <stop offset="1" stopColor={mezclar(a.c3, '#FFFFFF', 0.55)} />
      </linearGradient>
    </defs>
  );
}

/** Lo mismo a los dos lados (la mitad izquierda es el espejo). */
const Par = ({ children }: { children: ReactNode }) => (
  <>
    <g transform="scale(-1 1)">{children}</g>
    <g>{children}</g>
  </>
);


// -----------------------------------------------------------------------------
// 2. Magia: resplandor, círculo, halo y partículas
// -----------------------------------------------------------------------------

function Particula({ tipo, p }: { tipo: Magia; p: Pinceles }) {
  if (tipo === 'hielo') return <path d={COPO} fill="none" stroke={p.magiaClara} strokeWidth="2.2" strokeLinecap="round" />;
  if (tipo === 'burbujas') {
    return (
      <>
        <circle r="8.5" fill={p.a.c4} fillOpacity=".28" stroke={p.magiaClara} strokeWidth="1.8" />
        <path d="M-4.5-2.5A5 5 0 0 1-1-5.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </>
    );
  }
  const d = { fuego: LLAMA, estrellas: ESTRELLA4, flores: PETALO, rayos: RAYO }[tipo];
  return <path d={d} fill={p.magia} />;
}

/** [x, y como fracción de la altura, tamaño]; se usan las primeras según la forma. */
const LUGARES = [
  [-104, 0.42, 1], [108, 0.6, 1.1], [92, 0.14, 0.8], [-122, 0.78, 1.2], [128, 0.94, 0.9], [-84, 1.12, 0.9],
  [150, 0.34, 1], [-154, 0.2, 0.9], [72, 1.24, 1.1], [-160, 1, 1], [166, 0.74, 1.2], [-44, 1.36, 0.8],
] as const;
const CUANTAS = [2, 4, 6, 9, 12] as const;

function Particulas({ p }: { p: Pinceles }) {
  return (
    <g className="cr-particulas">
      {LUGARES.slice(0, CUANTAS[p.e]).map(([x, y, t], i) => (
        <g key={i} transform={`translate(${x} ${Math.round((p.hy - 40) * y)}) scale(${t * 1.15})`}>
          <g className="cr-flota" style={{ '--i': i } as CSSProperties}><Particula tipo={p.a.pw} p={p} /></g>
        </g>
      ))}
    </g>
  );
}

function Resplandor({ p, id, estrellas }: { p: Pinceles; id: string; estrellas: number }) {
  const cy = p.hy * 0.72;
  const radio = [92, 112, 136, 164, 190][p.e]!;
  const vueltas = Math.min(10, estrellas);
  return (
    <g>
      <circle className="cr-resplandor" cx="0" cy={cy} r={radio} fill={`url(#${id}h)`} opacity={0.4 + p.e * 0.12} />
      {p.etapa >= 5 ? (
        <g transform={`translate(0 ${cy})`}>
          <g className="cr-gira lento" opacity=".5">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d={i % 2 ? 'M-5-60L0-172 5-60Z' : 'M-8-60L0-196 8-60Z'} transform={`rotate(${i * 30})`} fill={p.a.c4} fillOpacity=".5" />
            ))}
          </g>
        </g>
      ) : null}
      {p.etapa >= 4 ? (
        <g transform={`translate(0 ${cy})`}>
          <g className="cr-gira" fill="none" stroke={p.magiaClara} opacity=".85">
            <circle r={radio * 0.8} strokeWidth="2.4" />
            <circle r={radio * 0.72} strokeWidth="1.4" strokeDasharray="3 9" strokeLinecap="round" />
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} d={ESTRELLA4} transform={`rotate(${i * 45}) translate(0 ${-radio * 0.8}) scale(${i % 2 ? 0.55 : 0.95})`} fill={p.magiaClara} stroke="none" />
            ))}
          </g>
        </g>
      ) : null}
      {vueltas ? (
        <g transform={`translate(0 ${cy})`}>
          <g className="cr-gira contra">
            {Array.from({ length: vueltas }, (_, i) => (
              <path key={i} d={ESTRELLA5} transform={`rotate(${(i * 360) / vueltas}) translate(0 -182) scale(1.35)`} fill={p.oro} stroke="#8A5E10" strokeWidth=".8" />
            ))}
          </g>
        </g>
      ) : null}
    </g>
  );
}


// -----------------------------------------------------------------------------
// 3. Detrás del cuerpo: alas y colas (lo que más cambia de una forma a otra)
// -----------------------------------------------------------------------------

function AlaPlumas({ l, p, noche = false }: { l: number; p: Pinceles; noche?: boolean }) {
  const n = 5 + p.e;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1);
        return <path key={i} d={pluma(l * (1 - 0.48 * t), l * 0.15)} transform={`rotate(${-68 + 92 * t})`} fill={p.detalle} stroke={p.bordeDetalle} strokeWidth="1.8" />;
      }).reverse()}
      {Array.from({ length: n - 1 }, (_, i) => {
        const t = i / (n - 2);
        return <path key={i} d={pluma(l * 0.58 * (1 - 0.4 * t), l * 0.11)} transform={`rotate(${-62 + 80 * t})`} fill={p.detalleClaro} stroke={p.bordeDetalle} strokeWidth="1.3" />;
      }).reverse()}
      {noche ? [[0.72, -50], [0.56, -22], [0.86, -66], [0.44, 4]].map(([d, g], i) => (
        <path key={i} d={ESTRELLA4} transform={`rotate(${g}) translate(${d! * l} 0) scale(${0.5 + (i % 2) * 0.25})`} fill={p.magiaClara} />
      )) : null}
    </g>
  );
}

function Alas({ p, clase = '', y = 12, children }: { p: Pinceles; clase?: string; y?: number; children: ReactNode }) {
  return (
    <Par>
      <g transform={`translate(${p.tw * 0.6} ${p.ny + y})`}><g className={`cr-ala ${clase}`}>{children}</g></g>
    </Par>
  );
}

function AlasDragon({ p }: { p: Pinceles }) {
  const ala = (l: number) => {
    const { membrana, huesos } = alaMembrana(l);
    return (
      <>
        <path d={membrana} fill={p.detalle} stroke={p.borde} strokeWidth="2.2" strokeLinejoin="round" />
        <path d={huesos} fill="none" stroke={p.a.c1} strokeWidth={2 + l * 0.03} strokeLinecap="round" />
        <path d={`M${l * 0.46} ${-l * 0.78}l${-l * 0.05} ${-l * 0.17} ${l * 0.13} ${l * 0.1}Z`} fill={p.clara} stroke={p.borde} strokeWidth="1.5" />
      </>
    );
  };
  return (
    <>
      {p.etapa >= 5 ? <Alas p={p} clase="segunda" y={34}><g transform="rotate(38)">{ala(112)}</g></Alas> : null}
      <Alas p={p}>{ala([30, 52, 92, 126, 152][p.e]!)}</Alas>
    </>
  );
}

const ColaDragon = ({ p }: { p: Pinceles }) => {
  const l = [34, 46, 62, 76, 88][p.e]!;
  const x = p.bw * 0.5;
  return (
    <g className="cr-cola">
      <path d={cinta([x, -10], [x + l * 0.7, 4], [x + l * 1.25, -10], [x + l, -l * 0.62], 24 + p.e * 2, 7)} fill={p.piel} stroke={p.borde} strokeWidth="2.4" />
      <path d="M0 6L-13-6 0-26 13-6Z" transform={`translate(${x + l} ${-l * 0.62}) rotate(-12) scale(${0.7 + p.e * 0.14})`} fill={p.detalle} stroke={p.borde} strokeWidth="2" strokeLinejoin="round" />
    </g>
  );
};

/** Plumas largas en abanico, con un «ojo» en la punta (la cola del fénix). */
function ColaFenix({ p }: { p: Pinceles }) {
  const n = [3, 3, 5, 7, 9][p.e]!;
  const l = [44, 70, 124, 172, 216][p.e]!;
  return (
    <g transform="translate(0 -16)">
      {Array.from({ length: n }, (_, i) => {
        const g = (i - (n - 1) / 2) * (n > 3 ? 172 / n : 40);
        const largo = l * (1 - Math.abs(g) / 420);
        return (
          <g key={i} transform={`rotate(${g})`}><g className="cr-cola" style={{ '--i': i } as CSSProperties}>
            <path d={pluma(largo, 11 + p.e * 1.6)} transform="rotate(-90)" fill={p.piel} stroke={p.borde} strokeWidth="1.8" />
            <path d={pluma(largo * 0.8, 5 + p.e)} transform="rotate(-90)" fill={p.detalle} />
            {p.etapa >= 3 ? <ellipse cx="0" cy={-largo * 0.84} rx="5.4" ry="8" fill={p.magia} stroke={p.borde} strokeWidth="1.2" /> : null}
          </g></g>
        );
      })}
    </g>
  );
}

function ColasZorro({ p }: { p: Pinceles }) {
  const n = [1, 3, 5, 7, 9][p.e]!;
  const l = [88, 124, 162, 202, 236][p.e]!;
  const abanico = [0, 128, 168, 188, 200][p.e]!;
  const orden = Array.from({ length: n }, (_, i) => i).sort((x, y) => Math.abs(y - (n - 1) / 2) - Math.abs(x - (n - 1) / 2));
  return (
    <g transform="translate(0 -14)">
      {orden.map((i) => {
        const g = n === 1 ? 58 : -abanico / 2 + (abanico * i) / (n - 1);
        const largo = l * (1 - Math.abs(g) / 520);
        return (
          <g key={i} transform={`rotate(${g})`}><g className="cr-cola" style={{ '--i': i } as CSSProperties}>
            <path d={colaZorro(largo, 27)} fill={p.piel} stroke={p.borde} strokeWidth="2" />
            <path d={puntaZorro(largo, 27)} fill={p.detalle} />
          </g></g>
        );
      })}
    </g>
  );
}

function ColaMechones({ p }: { p: Pinceles }) {
  const l = [30, 44, 66, 84, 100][p.e]!;
  const x = p.bw * 0.55;
  const mechon = (k: number, relleno: string) => (
    <path d={cinta([x, -22], [x + l * (0.6 + k * 0.3), -l * (0.55 + k * 0.5)], [x + l * (1 + k * 0.2), -l * (0.1 + k * 0.2)], [x + l * (0.72 + k * 0.5), 2 - k * l * 0.3], 20 + p.e * 2, 1)} fill={relleno} stroke={p.bordeDetalle} strokeWidth="1.8" />
  );
  return <g className="cr-cola">{mechon(1, p.detalle)}{mechon(0.45, p.detalleClaro)}{mechon(0, p.detalle)}</g>;
}

function ColaGato({ p }: { p: Pinceles }) {
  const l = [48, 60, 74, 88, 100][p.e]!;
  const x = p.bw * 0.55;
  return (
    <g className="cr-cola">
      <path d={cinta([x, -10], [x + l * 0.95, 4], [x + l * 0.2, -l * 0.8], [x + l * 0.72, -l * 1.15], 17, 9)} fill={p.piel} stroke={p.borde} strokeWidth="2.2" />
      <path d={p.etapa >= 3 ? ESTRELLA5 : 'M-7 0A7 7 0 1 0 7 0A7 7 0 1 0-7 0'} transform={`translate(${x + l * 0.74} ${-l * 1.2}) scale(${p.etapa >= 3 ? 1 + p.e * 0.18 : 1})`} fill={p.magia} stroke={p.borde} strokeWidth="1.3" />
    </g>
  );
}

function ColaAjolote({ p }: { p: Pinceles }) {
  const l = [40, 54, 74, 92, 108][p.e]!;
  const x = p.bw * 0.4;
  return (
    <g className="cr-cola">
      <path d={cinta([x, -14], [x + l * 0.8, 4], [x + l * 1.2, -l * 0.2], [x + l * 0.95, -l * 0.86], 44 + p.e * 5, 4)} fill={p.detalle} fillOpacity=".85" stroke={p.bordeDetalle} strokeWidth="1.8" />
      <path d={cinta([x, -12], [x + l * 0.7, 2], [x + l * 1.1, -l * 0.15], [x + l * 0.93, -l * 0.7], 20 + p.e * 2, 3)} fill={p.piel} />
    </g>
  );
}

function Atras({ p }: { p: Pinceles }) {
  const { es } = p.a;
  const l = p.e;
  if (es === 'dragon') return <><AlasDragon p={p} /><ColaDragon p={p} /></>;
  if (es === 'fenix') {
    return (
      <>
        <ColaFenix p={p} />
        {p.etapa >= 5 ? <Alas p={p} clase="segunda" y={36}><g transform="rotate(34)"><AlaPlumas l={112} p={p} /></g></Alas> : null}
        <Alas p={p}><AlaPlumas l={[34, 60, 106, 146, 180][l]!} p={p} /></Alas>
      </>
    );
  }
  if (es === 'unicornio') {
    return (
      <>
        {p.etapa >= 5 ? <Alas p={p} clase="segunda" y={36}><g transform="rotate(34)"><AlaPlumas l={108} p={p} /></g></Alas> : null}
        {p.etapa >= 3 ? <Alas p={p}><AlaPlumas l={[0, 0, 72, 136, 176][l]!} p={p} /></Alas> : null}
        <ColaMechones p={p} />
      </>
    );
  }
  if (es === 'kitsune') return <ColasZorro p={p} />;
  if (es === 'gato') {
    return (
      <>
        {p.etapa >= 3 ? (
          <path className="cr-luna" d={LUNA} transform={`translate(0 ${p.hy * 0.8}) rotate(24) scale(${[0, 0, 9.5, 13, 16][l]})`} fill={p.magia} fillOpacity=".92" />
        ) : null}
        {p.etapa >= 4 ? <Alas p={p}><AlaPlumas l={l === 3 ? 126 : 170} p={p} noche /></Alas> : null}
        <ColaGato p={p} />
      </>
    );
  }
  if (es === 'ajolote') {
    const ala = (t: number) => {
      const { forma, radios } = aleta(t);
      return (
        <>
          <path d={forma} fill={p.detalle} fillOpacity=".88" stroke={p.bordeDetalle} strokeWidth="2" strokeLinejoin="round" />
          <path d={radios} stroke={p.detalleClaro} strokeWidth="2" strokeLinecap="round" />
        </>
      );
    };
    return (
      <>
        {p.etapa >= 5 ? <Alas p={p} clase="segunda" y={44}><g transform="rotate(40)">{ala(100)}</g></Alas> : null}
        {p.etapa >= 3 ? <Alas p={p} y={20}>{ala([0, 0, 62, 104, 138][l]!)}</Alas> : null}
        <ColaAjolote p={p} />
      </>
    );
  }
  // Ciervo: alas de hojas al final y una colita esponjosa.
  return (
    <>
      {p.etapa >= 4 ? (
        <Alas p={p} y={18}>
          {[-58, -32, -6, 20, 44].slice(0, l === 3 ? 4 : 5).map((g, i) => {
            const t = (l === 3 ? 96 : 134) * (1 - i * 0.13);
            return (
              <g key={g} transform={`rotate(${g})`}>
                <path d={pluma(t, 19)} fill={p.detalle} stroke={p.bordeDetalle} strokeWidth="1.8" />
                <path d={`M6 0H${t * 0.86}`} stroke={p.detalleClaro} strokeWidth="1.8" strokeLinecap="round" />
              </g>
            );
          })}
        </Alas>
      ) : null}
      <g className="cr-cola" transform={`translate(${p.bw * 0.9} -30)`}><ellipse cx="8" cy="-4" rx="15" ry="12" transform="rotate(-30)" fill={p.clara} stroke={p.borde} strokeWidth="2" /></g>
    </>
  );
}


// -----------------------------------------------------------------------------
// 4. Cuerpo
// -----------------------------------------------------------------------------

/** Manchas, rayas, estrellas o corazones, sobre el cuerpo o la cabeza (recortados a su silueta). */
function DibujoPiel({ mk, p, zona }: { mk: Piel; p: Pinceles; zona: 'cabeza' | 'cuerpo' }) {
  if (mk === 'lisa') return null;
  const oscuro = mezclar(p.a.c1, TINTA, 0.26);
  const cabeza = zona === 'cabeza';
  if (mk === 'rayas') {
    return cabeza
      ? <path d="M0-58V-34M-15-56L-12-38M15-56L12-38M-68 8L-50 12M-66 22L-50 23M68 8L50 12M66 22L50 23" stroke={oscuro} strokeWidth="6" strokeLinecap="round" />
      : <path d={[0.72, 0.5, 0.28].map((k) => `M${-p.bw - 4} ${p.ny * k}q12-5 20 4M${p.bw + 4} ${p.ny * k}q-12-5-20 4`).join('')} fill="none" stroke={oscuro} strokeWidth="6.5" strokeLinecap="round" />;
  }
  const puntos = cabeza
    ? [[-34, -34, 1], [-14, -44, 0.7], [36, -30, 0.8], [18, -42, 0.9], [-54, -12, 0.7], [54, -8, 0.8]]
    : [[-p.bw * 0.76, p.ny * 0.5, 0.9], [p.bw * 0.74, p.ny * 0.56, 0.8], [-p.bw * 0.74, p.ny * 0.24, 0.7], [p.bw * 0.8, p.ny * 0.28, 0.9]];
  const claro = mezclar(p.a.c1, '#FFFFFF', 0.55);
  return (
    <>
      {puntos.map(([x, y, t], i) => (
        mk === 'manchas'
          ? <ellipse key={i} cx={x} cy={y} rx={7.5 * t!} ry={6 * t!} fill={claro} opacity=".85" />
          : <path key={i} d={mk === 'corazones' ? CORAZON : ESTRELLA5} transform={`translate(${x} ${y}) rotate(${i * 19 - 30}) scale(${t! * 0.75})`} fill={mk === 'corazones' ? p.a.c2 : p.magiaClara} opacity=".92" />
      ))}
    </>
  );
}

function Cuerpo({ p, id }: { p: Pinceles; id: string }) {
  const { ny, tw, bw } = p;
  const d = cuerpo(ny, tw, bw);
  const ave = p.a.es === 'fenix';
  const cx = bw * 0.36;
  return (
    <g>
      <clipPath id={`${id}cc`}><path d={d} /></clipPath>
      {ave ? (
        <path d={`M${-cx} 0v6m-9 3l9-5 9 5m-9-5v7M${cx} 0v6m-9 3l9-5 9 5m-9-5v7`} fill="none" stroke="#F0A028" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <Par><ellipse cx={bw * 0.8} cy="-15" rx={bw * 0.36} ry="19" fill={p.piel} stroke={p.borde} strokeWidth="2.4" /></Par>
      )}
      <path d={d} fill={p.piel} stroke={p.borde} strokeWidth="2.4" />
      <g clipPath={`url(#${id}cc)`}>
        {/* Panza: clara y, en el dragón, con escamas */}
        <ellipse cx="0" cy={ny * 0.3} rx={bw * 0.6} ry={-ny * 0.52} fill={p.a.es === 'kitsune' || p.a.es === 'fenix' ? p.detalleClaro : p.clara} opacity=".9" />
        {p.a.es === 'dragon' ? <path d={[0.62, 0.44, 0.26, 0.1].map((k) => `M${-bw * 0.52} ${ny * k}Q0 ${ny * k + 11} ${bw * 0.52} ${ny * k}`).join('')} fill="none" stroke={p.borde} strokeOpacity=".3" strokeWidth="2.4" /> : null}
        <DibujoPiel mk={p.a.mk} p={p} zona="cuerpo" />
        <ellipse cx="0" cy={ny + 6} rx={tw + 12} ry="17" fill={TINTA} opacity=".2" />
      </g>
      {ave ? null : (
        <Par>
          {/* Patas de adelante */}
          <path d={cinta([13, ny * 0.46], [15, ny * 0.3], [17, ny * 0.18], [17, -5], 17, 19)} fill={p.piel} />
          <path d={`M${23} ${ny * 0.4}C27 ${ny * 0.24} 27 ${ny * 0.14} 27 -8`} fill="none" stroke={p.borde} strokeWidth="2" strokeLinecap="round" opacity=".65" />
          <ellipse cx="18" cy="-4" rx="14" ry="9" fill={p.a.es === 'unicornio' || p.a.es === 'ciervo' ? p.bordeDetalle : p.piel} stroke={p.borde} strokeWidth="2.2" />
          <path d="M14-1v3M20-1v3" stroke={p.borde} strokeWidth="1.8" strokeLinecap="round" opacity=".7" />
        </Par>
      )}
      <Pecho p={p} />
    </g>
  );
}

/** Pelusa del pecho, gema (forma 3) y collar de oro (forma 4; en la 5, con hombreras). */
function Pecho({ p }: { p: Pinceles }) {
  const y = p.ny + 18;
  const { es } = p.a;
  const pelusa = es === 'kitsune' || es === 'gato' || es === 'ciervo';
  return (
    <g transform={`translate(0 ${y})`}>
      {pelusa ? <path d="M-31-14C-34 6-24 14-18 12C-16 22-6 24 0 32C6 24 16 22 18 12C24 14 34 6 31-14Z" fill={es === 'gato' ? p.clara : p.detalleClaro} stroke={p.borde} strokeWidth="1.8" strokeLinejoin="round" transform={`scale(${0.8 + p.e * 0.07})`} /> : null}
      {p.etapa >= 5 ? (
        <Par><path d="M22-14C40-20 56-8 60 10C48 4 38 6 30 12C24 4 22-4 22-14Z" fill={p.oro} stroke="#7A5210" strokeWidth="1.8" strokeLinejoin="round" /></Par>
      ) : null}
      {p.etapa >= 4 ? (
        <path d="M-36-12C-26 8-12 14 0 18C12 14 26 8 36-12C32-14 30-15 28-16C20-2 10 3 0 5C-10 3-20-2-28-16C-30-15-32-14-36-12Z" fill={p.oro} stroke="#7A5210" strokeWidth="1.8" strokeLinejoin="round" />
      ) : null}
      {p.etapa >= 3 ? (
        <g className="cr-gema" transform={`translate(0 12) scale(${0.85 + p.e * 0.12})`}>
          <path d="M0-11L9-2 0 13-9-2Z" fill={p.magia} stroke={p.etapa >= 4 ? '#7A5210' : p.borde} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M-9-2H9M0-11L-3-2 0 13 3-2Z" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1" />
        </g>
      ) : null}
    </g>
  );
}


// -----------------------------------------------------------------------------
// 5. Cabeza: lo propio de cada especie (coordenadas desde el centro de la cabeza)
// -----------------------------------------------------------------------------

/** Lo que va DETRÁS de la cabeza: orejas, cuernos, branquias, cresta y crin. */
function DetrasCabeza({ p }: { p: Pinceles }) {
  const { es } = p.a;
  const l = p.e;
  if (es === 'dragon') {
    const c = [16, 34, 54, 72, 90][l]!;
    return (
      <Par>
        {p.etapa >= 4 ? <path d={cinta([50, -14], [68, -22], [84, -30], [80 + l * 5, -58 - l * 3], 15, 0)} fill={p.oro} stroke={p.borde} strokeWidth="2" /> : null}
        <path d={cinta([27, -40], [30 + c * 0.16, -48 - c * 0.35], [36 + c * 0.55, -44 - c * 0.6], [30 + c * 0.42, -44 - c], 20 + l, 1)} fill={p.etapa >= 5 ? p.oro : p.clara} stroke={p.borde} strokeWidth="2.2" />
        {/* Aletas de las mejillas */}
        <path d={`M54-6L${78 + l * 6} ${-22 - l * 3} ${72 + l * 4} -2 ${82 + l * 5} 10 ${68 + l * 2} 16 56 24Z`} fill={p.detalle} stroke={p.borde} strokeWidth="2.2" strokeLinejoin="round" />
      </Par>
    );
  }
  if (es === 'fenix') {
    const n = [2, 3, 5, 7, 9][l]!;
    const c = [24, 38, 56, 74, 92][l]!;
    return (
      <g transform="translate(0 -44)">
        {Array.from({ length: n }, (_, i) => {
          const g = (i - (n - 1) / 2) * (110 / n);
          return (
            <g key={i} transform={`rotate(${g})`}><g className="cr-mece" style={{ '--i': i } as CSSProperties}>
              <path d={pluma(c * (1 - Math.abs(g) / 170), 8 + l)} transform="rotate(-90)" fill={i % 2 ? p.detalle : p.piel} stroke={p.borde} strokeWidth="1.8" />
              {p.etapa >= 4 ? <circle cx="0" cy={-c * (1 - Math.abs(g) / 170) * 0.8} r="4.2" fill={p.magia} /> : null}
            </g></g>
          );
        })}
      </g>
    );
  }
  if (es === 'unicornio') {
    const c = [12, 26, 44, 62, 80][l]!;
    return (
      <>
        <Par>
          <path d={cinta([44, -34], [82 + l * 3, -24], [66 + l * 4, 20 + c * 0.4], [84 + l * 5, 36 + c], 30 + l * 2, 1)} fill={p.detalle} stroke={p.bordeDetalle} strokeWidth="2" />
          {p.etapa >= 2 ? <path d={cinta([40, -30], [68, -14], [52 + l * 3, 24 + c * 0.4], [66 + l * 3, 30 + c * 0.8], 18 + l, 1)} fill={p.detalleClaro} stroke={p.bordeDetalle} strokeWidth="1.6" /> : null}
          <Oreja p={p} d="M26-44C24-66 34-80 44-84C54-70 54-50 48-34Z" dentro="M33-47C33-61 38-70 43-74C48-64 48-52 44-42Z" />
        </Par>
      </>
    );
  }
  if (es === 'kitsune' || es === 'gato') {
    const zorro = es === 'kitsune';
    return (
      <Par>
        <Oreja
          p={p}
          d={zorro ? 'M14-46C22-74 38-94 54-100C66-78 68-48 58-20Z' : 'M16-46C26-66 40-80 54-86C64-66 66-44 60-22Z'}
          dentro={zorro ? 'M28-49C32-66 42-80 51-86C58-70 59-50 54-32Z' : 'M28-48C34-60 43-69 51-73C57-60 58-46 54-34Z'}
        />
        {p.etapa >= 4 ? <circle cx="62" cy="-34" r="5.5" fill="none" stroke={p.oro} strokeWidth="3.4" /> : null}
        {zorro ? <path d="M52-2L82 8 68 14 78 26 60 26 62 38 40 38Z" fill={p.detalle} stroke={p.borde} strokeWidth="2" strokeLinejoin="round" /> : null}
      </Par>
    );
  }
  if (es === 'ajolote') {
    const c = [26, 38, 54, 70, 86][l]!;
    return (
      <Par>
        {[-46, -16, 14].map((g, i) => {
          const t = c * [1, 1.12, 0.86][i]!;
          return (
            <g key={g} transform={`translate(62 ${-14 + i * 14}) rotate(${g})`}><g className="cr-mece" style={{ '--i': i } as CSSProperties}>
              {Array.from({ length: 4 + l }, (_, j) => {
                const x = t * (0.3 + (0.66 * j) / (3 + l));
                return <path key={j} d={`M${x} 0l${5 + l} ${-12 - l * 2}M${x} 0l${5 + l} ${12 + l * 2}`} stroke={p.a.c2} strokeWidth={5 - l * 0.2} strokeLinecap="round" />;
              })}
              <path d={cinta([-8, 0], [t * 0.4, -3], [t * 0.7, 3], [t, 0], 14, 5)} fill={p.detalle} stroke={p.bordeDetalle} strokeWidth="1.5" />
              {p.etapa >= 4 ? <circle cx={t + 3} cy="0" r="5" fill={p.magia} /> : null}
            </g></g>
          );
        })}
      </Par>
    );
  }
  return (
    <Par>
      <Cornamenta p={p} />
      <Oreja p={p} d="M48-26C66-44 88-46 104-38C98-18 76-6 54-8Z" dentro="M60-24C72-34 84-37 94-34C88-22 74-15 60-16Z" />
    </Par>
  );
}

const Oreja = ({ p, d, dentro }: { p: Pinceles; d: string; dentro: string }) => (
  <g className="cr-oreja">
    <path d={d} fill={p.piel} stroke={p.borde} strokeWidth="2.4" strokeLinejoin="round" />
    <path d={dentro} fill={p.a.es === 'ciervo' ? '#FFB9A8' : p.a.c2} opacity=".9" />
  </g>
);

/** La cornamenta del ciervo: un brote que se va ramificando y florece. */
function Cornamenta({ p }: { p: Pinceles }) {
  const l = p.e;
  const madera = mezclar(p.a.c1, '#4A2C17', 0.5);
  const ramas: [string, number][] = [
    [['M22-46Q24-54 27-58', 'M22-46Q26-62 38-74', 'M22-46Q26-74 48-92', 'M22-46Q24-84 54-112', 'M22-46Q22-94 60-134'][l]!, 7 + l],
  ];
  if (l >= 1) ramas.push(['M28-64Q24-74 20-80', 5]);
  if (l >= 2) ramas.push(['M34-78Q54-78 64-88', 5.5], ['M30-68Q18-82 18-96', 5]);
  if (l >= 3) ramas.push(['M42-98Q70-98 82-112', 6], ['M36-88Q26-104 30-122', 5.5]);
  if (l >= 4) ramas.push(['M50-120Q80-122 98-138', 6], ['M44-108Q34-130 40-150', 5.5], ['M72-100Q88-94 98-100', 4.5]);
  const hojas: [number, number, number][] = [
    [[28, -64, 0], [16, -60, -50]], [[40, -80, 30], [18, -86, -20]],
    [[50, -98, 30], [66, -92, 60], [17, -102, -10], [44, -76, 100]],
    [[56, -118, 30], [86, -116, 60], [30, -128, 0], [18, -100, -30], [66, -90, 80]],
    [[62, -140, 24], [102, -142, 50], [40, -156, 0], [30, -126, -30], [102, -102, 80], [18, -100, -30]],
  ][l]! as [number, number, number][];
  const flores = [[], [], [[36, -74], [60, -86]], [[44, -98], [78, -110], [30, -114]], [[50, -120], [94, -136], [39, -146], [66, -96], [28, -92]]][l]!;
  return (
    <g>
      {ramas.map(([d, w]) => <path key={`b${d}`} d={d} fill="none" stroke={p.borde} strokeWidth={w + 3.4} strokeLinecap="round" />)}
      {ramas.map(([d, w]) => <path key={d} d={d} fill="none" stroke={l >= 4 ? '#F0C552' : madera} strokeWidth={w} strokeLinecap="round" />)}
      {hojas.map(([x, y, g], i) => <path key={i} d={HOJA} transform={`translate(${x} ${y}) rotate(${g}) scale(${0.8 + l * 0.08})`} fill={p.detalle} stroke={p.bordeDetalle} strokeWidth="1.4" />)}
      {flores.map(([x, y], i) => <Flor key={i} x={x!} y={y!} t={0.62 + (i % 2) * 0.16} color={p.magiaClara} centro={p.a.c4} />)}
    </g>
  );
}

function Flor({ x, y, t, color, centro }: { x: number; y: number; t: number; color: string; centro: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${t})`}>
      {[0, 72, 144, 216, 288].map((g) => <ellipse key={g} cx="0" cy="-9" rx="6.4" ry="8.4" transform={`rotate(${g})`} fill={color} stroke={mezclar(centro, TINTA, 0.4)} strokeWidth="1.2" />)}
      <circle r="5" fill={centro} stroke={mezclar(centro, TINTA, 0.4)} strokeWidth="1" />
    </g>
  );
}

/** Lo que va SOBRE la frente: cuerno, púas, marcas, luna, coral, tiara. */
function Frente({ p }: { p: Pinceles }) {
  const { es } = p.a;
  const l = p.e;
  if (es === 'dragon') {
    return l >= 1 ? (
      <g fill={p.detalle} stroke={p.borde} strokeWidth="2" strokeLinejoin="round">
        {l >= 2 ? <path d={`M-13-48L-10 ${-62 - l * 2} -2-51ZM13-48L10 ${-62 - l * 2} 2-51Z`} /> : null}
        <path d={`M-8-50L0 ${-62 - l * 5} 8-50Z`} />
      </g>
    ) : null;
  }
  if (es === 'unicornio') {
    const h = [20, 36, 52, 70, 90][l]!;
    return (
      <>
        {/* Copete, detrás del cuerno */}
        <path d="M-6-56C-40-54-52-34-50-12C-38-20-30-28-22-30C-24-22-22-18-22-16C-8-22 4-32 10-46Z" fill={p.detalle} stroke={p.bordeDetalle} strokeWidth="2" strokeLinejoin="round" />
        <path d="M-10-52C-30-46-40-34-42-24" fill="none" stroke={p.detalleClaro} strokeWidth="4" strokeLinecap="round" />
        <g transform="translate(4 -42)">
          <path d={`M-9 0Q0 5 9 0L1 ${-h} -1 ${-h}Z`} fill={l >= 3 ? p.oro : p.magia} stroke={l >= 3 ? '#7A5210' : p.borde} strokeWidth="2" strokeLinejoin="round" />
          {[0.18, 0.38, 0.58, 0.76].map((k) => <path key={k} d={`M${-9 * (1 - k)} ${-h * k}Q0 ${-h * k + 4} ${9 * (1 - k)} ${-h * k - 5}`} fill="none" stroke={l >= 3 ? '#9C6D14' : p.borde} strokeWidth="1.8" opacity=".6" />)}
          {l >= 4 ? <path className="cr-gema" d={ESTRELLA4} transform={`translate(0 ${-h}) scale(1.5)`} fill="#fff" /> : null}
        </g>
      </>
    );
  }
  if (es === 'kitsune') {
    return (
      <>
        <path d="M-60 18C-44 6-30 22-16 26C-8 30-4 34 0 40C4 34 8 30 16 26C30 22 44 6 60 18C54 40 30 48 0 48C-30 48-54 40-60 18Z" fill={p.detalleClaro} />
        {l >= 1 ? <path className="cr-gema" d={LLAMA} transform={`translate(0 -30) scale(${0.7 + l * 0.12})`} fill={p.magia} /> : null}
        {l >= 3 ? <path d="M-16-26q-6-8-4-18M16-26q6-8 4-18" fill="none" stroke={p.a.c4} strokeWidth="4" strokeLinecap="round" /> : null}
      </>
    );
  }
  if (es === 'gato') {
    return (
      <>
        {l >= 1 ? <path className="cr-gema" d={LUNA} transform={`translate(0 ${-30}) rotate(24) scale(${0.8 + l * 0.12})`} fill={p.magia} /> : null}
        {l >= 4 ? <Tiara p={p} /> : null}
      </>
    );
  }
  if (es === 'ajolote' && l >= 3) {
    return (
      <g transform="translate(0 -44)">
        {(l === 3 ? [-24, 0, 24] : [-40, -20, 0, 20, 40]).map((g) => (
          <path key={g} d={`M0 4V${-24 - l * 4 + Math.abs(g) * 0.3}M0-12l-8-9M0-16l8-9`} transform={`rotate(${g}) translate(0 -2)`} fill="none" stroke={l >= 4 ? '#F0C552' : p.a.c4} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        <circle className="cr-gema" cx="0" cy="0" r="7.5" fill={p.magia} stroke={p.bordeDetalle} strokeWidth="1.8" />
      </g>
    );
  }
  if (es === 'ciervo' && l >= 2) return <path className="cr-gema" d={HOJA} transform={`translate(0 -28) scale(${0.6 + l * 0.1})`} fill={p.magia} />;
  if (es === 'fenix' && l >= 3) return <path className="cr-gema" d="M0-9L7 0 0 11-7 0Z" transform="translate(0 -26)" fill={p.magia} stroke="#7A5210" strokeWidth="1.6" />;
  return null;
}

const Tiara = ({ p }: { p: Pinceles }) => (
  <path d="M-34-46C-22-52-10-54 0-54C10-54 22-52 34-46L40-66 24-60 14-76 0-90-14-76-24-60-40-66Z" fill={p.oro} stroke="#7A5210" strokeWidth="2" strokeLinejoin="round" />
);


// -----------------------------------------------------------------------------
// 6. Cara: ojos, nariz y boca (el ánimo muestra una u otra con CSS)
// -----------------------------------------------------------------------------

function Ojo({ oj, id, e }: { oj: Ojos; id: string; e: number }) {
  const t = [1.14, 1.08, 1, 0.96, 0.94][e]!;
  return (
    <g transform={`scale(${t})`}>
      <ellipse rx="14" ry="16.5" fill={TINTA} />
      <ellipse cx="0" cy="1.5" rx="11.6" ry="13.4" fill={`url(#${id}i)`} />
      {oj === 'felinos' ? <ellipse cx="0" cy="0" rx="3" ry="11.5" fill={TINTA} /> : <ellipse cx="0" cy="0" rx="6" ry="7.4" fill={TINTA} />}
      {oj === 'brillantes'
        ? <path d={ESTRELLA4} transform="translate(3.5 -5) scale(.78)" fill="#fff" />
        : <ellipse cx="4.4" cy="-6" rx="4.6" ry="5.2" fill="#fff" />}
      <circle cx="-4.6" cy="6.4" r="2.6" fill="#fff" opacity=".9" />
      {/* Párpado: con las formas grandes, una mirada más segura */}
      {e >= 3 ? <path d="M-16-12Q1-25 17-11" fill="none" stroke={TINTA} strokeWidth="4.6" strokeLinecap="round" /> : <path d="M15-10l5-4M13-14l3-5" stroke={TINTA} strokeWidth="2.6" strokeLinecap="round" />}
    </g>
  );
}

function Cara({ p, id }: { p: Pinceles; id: string }) {
  const { es, oj } = p.a;
  const x = es === 'ajolote' ? 36 : 29;
  const trazo = { fill: 'none', stroke: TINTA, strokeWidth: 4.4, strokeLinecap: 'round' } as const;
  const pico = es === 'fenix';
  const hocico = es === 'dragon' || es === 'unicornio' || es === 'ciervo';
  const boca = hocico ? 34 : 28;
  return (
    <g>
      {hocico ? <ellipse cx="0" cy="28" rx="26" ry="17" fill={es === 'unicornio' ? mezclar(p.a.c2, '#FFFFFF', 0.72) : p.clara} opacity=".95" /> : null}
      <Par><ellipse className="cr-mejilla" cx={x + 17} cy="23" rx="10" ry="6" fill="#FF6F94" /></Par>
      <g className="cr-cara normal">
        <Par><g transform={`translate(${x} 3)`}><g className="cr-parpadea"><Ojo oj={oj} id={id} e={p.e} /></g></g></Par>
      </g>
      <g className="cr-cara feliz"><Par><path d={`M${x - 13} 8Q${x}-12 ${x + 13} 8`} {...trazo} /></Par></g>
      <g className="cr-cara dormida"><Par><path d={`M${x - 13} 3Q${x} 15 ${x + 13} 3`} {...trazo} /></Par></g>

      {pico ? (
        <g>
          <path className="cr-boca abierta" d="M-10 24Q0 46 10 24Z" fill="#8A2A1E" />
          <path d="M-14 21Q0 9 14 21Q6 36 0 37Q-6 36-14 21Z" fill={p.oro} stroke="#8A5410" strokeWidth="2" strokeLinejoin="round" />
        </g>
      ) : (
        <g>
          {es === 'dragon' ? <path d="M-9 22v2M9 22v2" stroke={p.borde} strokeWidth="4" strokeLinecap="round" />
            : es === 'unicornio' ? <path d="M-9 25v1M9 25v1" stroke={p.bordeDetalle} strokeWidth="3.6" strokeLinecap="round" />
              : es === 'ajolote' ? null
                : <path d="M-6 18Q0 14 6 18Q4 25 0 26Q-4 25-6 18Z" fill={es === 'gato' ? '#FF8FAB' : TINTA} />}
          <path
            className="cr-boca cerrada"
            d={es === 'ajolote' ? 'M-17 22Q0 38 17 22' : `M-9 ${boca}Q-4.5 ${boca + 6} 0 ${boca}Q4.5 ${boca + 6} 9 ${boca}`}
            {...trazo}
            strokeWidth="3"
          />
          <g className="cr-boca abierta">
            <path d={`M-11 ${boca - 1}Q0 ${boca - 4} 11 ${boca - 1}Q9 ${boca + 13} 0 ${boca + 13}Q-9 ${boca + 13}-11 ${boca - 1}Z`} fill="#6E1F33" stroke={TINTA} strokeWidth="2.2" strokeLinejoin="round" />
            <path d={`M-6 ${boca + 9}Q0 ${boca + 3} 6 ${boca + 9}Q3 ${boca + 13} 0 ${boca + 13}Q-3 ${boca + 13}-6 ${boca + 9}Z`} fill="#FF8296" />
          </g>
          {es === 'gato' ? <Par><path d="M52 20L82 14M53 28L82 30" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" /></Par> : null}
          {es === 'dragon' ? <path d={`M-12 ${boca - 1}l3 7 4-5ZM12 ${boca - 1}l-3 7-4-5Z`} fill="#fff" stroke={TINTA} strokeWidth="1" strokeLinejoin="round" /> : null}
        </g>
      )}
    </g>
  );
}


// -----------------------------------------------------------------------------
// 7. Accesorios
// -----------------------------------------------------------------------------

function AccesorioCabeza({ ac, p }: { ac: Accesorio; p: Pinceles }) {
  const b = p.bordeDetalle;
  if (ac === 'mono') {
    return (
      <g transform="translate(42 -40) rotate(24)" fill="#FF5C93" stroke="#8E1F4B" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M0 0C-10-16-28-16-28-4C-30 10-14 14 0 0ZM0 0C10-16 28-16 28-4C30 10 14 14 0 0Z" />
        <circle r="6.4" />
      </g>
    );
  }
  if (ac === 'flor') return <Flor x={42} y={-38} t={1.35} color="#FFFFFF" centro="#FFC93D" />;
  if (ac === 'gafas') {
    return (
      <g transform="translate(0 4)">
        <path d="M-10-2Q0-8 10-2" fill="none" stroke="#1B1226" strokeWidth="4.5" />
        <Par><path d={ESTRELLA5} transform={`translate(${p.a.es === 'ajolote' ? 34 : 29} 0) scale(2.35)`} fill="#FF3D8B" stroke="#1B1226" strokeWidth="1.5" strokeLinejoin="round" fillOpacity=".88" /></Par>
      </g>
    );
  }
  if (ac === 'audifonos') {
    return (
      <g>
        <path d="M-66-2C-68-76 68-76 66-2" fill="none" stroke="#2A2140" strokeWidth="9" strokeLinecap="round" />
        <Par><rect x="56" y="-18" width="20" height="36" rx="10" fill={p.magia} stroke={b} strokeWidth="2.4" /></Par>
      </g>
    );
  }
  return null;
}

const Bufanda = ({ p }: { p: Pinceles }) => (
  <g transform={`translate(0 ${p.ny + 12})`} fill="#E8405E" stroke="#7E1830" strokeWidth="2.2" strokeLinejoin="round">
    <path d="M14 4L32 6 38 44 22 48Z" />
    <path d={`M${-p.tw - 8}-12C${-p.tw - 14} 6 -20 16 0 16C20 16 ${p.tw + 14} 6 ${p.tw + 8}-12C20 0-20 0 ${-p.tw - 8}-12Z`} />
  </g>
);


// -----------------------------------------------------------------------------
// 8. Huevo (todavía sin desbloquear): de sus colores, con el emblema de su especie
// -----------------------------------------------------------------------------

const EMBLEMA: Record<Especie, string> = {
  dragon: 'M0 12L-12-2 -9-12 -4-5 0-13 4-5 9-12 12-2Z', fenix: LLAMA, unicornio: ESTRELLA5, kitsune: LLAMA, gato: LUNA,
  ajolote: 'M0-12C7-3 9 1 9 5A9 9 0 0 1-9 5C-9 1-7-3 0-12Z', ciervo: HOJA,
};
const CASCARA = 'M0-168C46-168 76-98 76-58C76-20 44 0 0 0C-44 0-76-20-76-58C-76-98-46-168 0-168Z';

function Huevo({ p, id, progreso }: { p: Pinceles; id: string; progreso: number }) {
  return (
    <g>
      <ellipse className="cr-resplandor" cx="0" cy="-80" rx="122" ry="126" fill={`url(#${id}h)`} opacity={0.25 + progreso * 0.75} />
      <ellipse cx="0" cy="2" rx="70" ry="9" fill="#000" opacity=".32" />
      <g className="cr-huevo" style={{ '--ritmo': `${(4.6 - progreso * 3.4).toFixed(1)}s` } as CSSProperties}>
        <clipPath id={`${id}ch`}><path d={CASCARA} /></clipPath>
        <path d={CASCARA} fill={p.piel} stroke={p.borde} strokeWidth="3" />
        <g clipPath={`url(#${id}ch)`}>
          <path d="M-80-34Q-60-50-40-34T0-34T40-34T80-34V10H-80Z" fill={p.detalle} />
          <path d="M-80-126Q-60-112-40-126T0-126T40-126T80-126V-180H-80Z" fill={p.detalle} />
          {[[-52, -92, 7], [50, -100, 8], [56, -62, 5], [-58, -62, 5]].map(([x, y, t]) => <circle key={x} cx={x} cy={y} r={t} fill={p.clara} opacity=".8" />)}
          <ellipse cx="-30" cy="-120" rx="10" ry="24" transform="rotate(24 -30 -120)" fill="#fff" opacity=".38" />
        </g>
        <path className="cr-gema" d={EMBLEMA[p.a.es]} transform="translate(0 -80) scale(2.1)" fill={p.magia} stroke={p.borde} strokeWidth="1" strokeLinejoin="round" />
        {/* Grietas: una más por cada tercio del camino, con luz adentro */}
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          {['M-34-150L-24-134-36-122-22-108', 'M60-108L42-104 48-88 32-80 38-66', 'M-70-46L-52-54-44-40-28-50-20-34-8-42'].slice(0, Math.floor(progreso * 3 + 0.34)).map((d) => (
            <g key={d}><path d={d} stroke={p.borde} strokeWidth="6" /><path className="cr-gema" d={d} stroke={p.magiaClara} strokeWidth="2.6" /></g>
          ))}
        </g>
      </g>
    </g>
  );
}


// -----------------------------------------------------------------------------
// 9. La criatura completa
// -----------------------------------------------------------------------------

export interface PropsCriatura {
  aspecto: Aspecto;
  etapa: Etapa;
  animo?: AnimoCriatura;
  /** Estrellas de ascensión (después de la forma final). */
  estrellas?: number;
  /** Solo el huevo: de 0 a 1, cuánto le falta para nacer. */
  progreso?: number;
  /** Sin animaciones (las miniaturas del panel). */
  quieta?: boolean;
}

export const Criatura = memo(function Criatura({ aspecto, etapa, animo = 'normal', estrellas = 0, progreso = 0, quieta = false }: PropsCriatura) {
  const id = `cr${useId().replace(/[^\w-]/g, '')}`;
  const p = pinceles(aspecto, etapa, id);
  const forma = aspecto.es === 'ajolote' ? CABEZA_ANCHA : CABEZA;
  return (
    <svg className={quieta ? 'criatura quieta' : 'criatura'} data-animo={animo} data-etapa={etapa} data-especie={aspecto.es} viewBox="-215 -365 430 385" aria-hidden="true">
      <Degradados a={aspecto} id={id} />
      {etapa === 0 ? <Huevo p={p} id={id} progreso={progreso} /> : (
        <g transform={`scale(${MEDIDAS.total[p.e]})`}>
          <Resplandor p={p} id={id} estrellas={estrellas} />
          <ellipse cx="0" cy="4" rx={p.bw * 1.5} ry="10" fill="#000" opacity=".3" />
          <g className="cr-respira">
            <Atras p={p} />
            <Cuerpo p={p} id={id} />
            {aspecto.ac === 'bufanda' ? <Bufanda p={p} /> : null}
            <g transform={`translate(0 ${p.hy}) scale(${p.hs})`}><g className="cr-cabeza">
              <DetrasCabeza p={p} />
              <clipPath id={`${id}ca`}><path d={forma} /></clipPath>
              <path d={forma} fill={p.piel} stroke={p.borde} strokeWidth="2.6" />
              <g clipPath={`url(#${id}ca)`}>
                <DibujoPiel mk={aspecto.mk} p={p} zona="cabeza" />
                <ellipse cx="-22" cy="-36" rx="24" ry="9" transform="rotate(-20 -22 -36)" fill="#fff" opacity=".28" />
              </g>
              <Frente p={p} />
              <Cara p={p} id={id} />
              <AccesorioCabeza ac={aspecto.ac} p={p} />
            </g></g>
          </g>
          <Particulas p={p} />
        </g>
      )}
    </svg>
  );
});
