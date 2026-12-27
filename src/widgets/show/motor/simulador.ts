// =============================================================================
// widgets/show/motor/simulador.ts — Público de mentira para la vista previa del panel (?prueba=1)
//
// Port simplificado de aurea-tools (packages/core/src/simulador.ts): 60 personas que se unen
// escribiendo el número de una bailarina, pronostican en las pausas, mandan regalos (sueltos o en
// combo, ya contados como los entrega rastreadorRegalos), taps y, a veces, un comodín. Algunas
// bailarinas tienen más fans: así las rondas no salen parejas. Nunca corre en OBS.
// =============================================================================

import type { EventoLive } from '../../../tipos/eventos';
import type { TipoFase } from './tipos';

interface RegaloCatalogo {
  id: string;
  nombre: string;
  monedas: number;
  combo: boolean;
}

const CATALOGO: RegaloCatalogo[] = [
  { id: '5655', nombre: 'Rose', monedas: 1, combo: true },
  { id: '5269', nombre: 'TikTok', monedas: 1, combo: true },
  { id: '5487', nombre: 'Finger Heart', monedas: 5, combo: true },
  { id: '5658', nombre: 'Perfume', monedas: 20, combo: true },
  { id: '5879', nombre: 'Doughnut', monedas: 30, combo: true },
  { id: '5660', nombre: 'Hand Hearts', monedas: 100, combo: false },
  { id: '6267', nombre: 'Corgi', monedas: 299, combo: false },
  { id: '7168', nombre: 'Money Gun', monedas: 500, combo: false },
  { id: '11046', nombre: 'Galaxy', monedas: 1000, combo: false },
];

const NOMBRES = [
  'ana_b', 'luz.m', 'kevin_07', 'sara.v', 'dj_tom', 'j.r', 'nico.rz', 'mafe', 'carla', 'fan_sofi',
  'marce', 'pao', 'toño', 'dani_fan', 'lu', 'santi.g', 'vale_fan', 'cami.r', 'pipe23', 'juli',
  'sebas.m', 'majo', 'andre_x', 'nati', 'feli.p', 'dayis', 'brayan_k', 'yuli', 'cris.t', 'mono',
  'lauris', 'teo.v', 'gaby', 'manu_07', 'pili', 'alejo', 'kata', 'migue', 'sofi.c', 'leo.r',
  'nenu', 'tati', 'johan', 'isa.b', 'wil', 'mari.f', 'rocky', 'luchi', 'dario', 'flor',
  'kike', 'mile', 'oscar.p', 'vane', 'tomi', 'ange', 'rafa_b', 'lina', 'beto', 'xime',
];

/** Generador pseudoaleatorio con semilla (mulberry32). */
function crearAzar(semilla: number) {
  let a = semilla >>> 0;
  const siguiente = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    siguiente,
    entero: (min: number, max: number) => min + Math.floor(siguiente() * (max - min + 1)),
    elegir: <T>(lista: readonly T[]): T => lista[Math.floor(siguiente() * lista.length)]!,
    prob: (p: number) => siguiente() < p,
  };
}

/** Foto de perfil de ejemplo: cabeza y hombros sobre un degradado (sin rostros reales). */
export function fotoDeEjemplo(h1: number, h2: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="hsl(${h1} 85% 78%)"/><stop offset="1" stop-color="hsl(${h2} 50% 36%)"/></linearGradient></defs>`
    + `<rect width="64" height="64" fill="url(#g)"/>`
    + `<circle cx="32" cy="25" r="12" fill="#F3D5C4"/>`
    + `<ellipse cx="32" cy="66" rx="25" ry="20" fill="rgba(255,255,255,0.88)"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface Espectador {
  uid: string;
  apodo: string;
  foto?: string;
  /** Número de la bailarina a la que apoya (0 = todavía no se une). */
  numero: number;
  /** Qué tan generoso es (0..1). */
  bolsillo: number;
}

/** Lo que el simulador sabe del show para portarse como un público de verdad. */
export interface ContextoSim {
  fase?: TipoFase;
  /** Números de las bailarinas que siguen en juego. */
  activas: number[];
  /** giftId de los comodines configurados. */
  comodines: string[];
  /** Prefijo del pronóstico (si está activo). */
  pf: string | null;
}

/** Nivel 1 a 4: calmado, normal, movido, locura (multiplica cuánto pasa por segundo). */
const RITMO = [0, 0.15, 1, 2.2, 4];

export function crearSimulador(semilla = Date.now() % 100_000) {
  const azar = crearAzar(semilla);
  let totalLikes = 0;
  let ultimo: number | null = null;
  const fuerza = new Map<number, number>();
  const fuerzaDe = (n: number): number => {
    if (!fuerza.has(n)) fuerza.set(n, 0.5 + azar.siguiente());
    return fuerza.get(n)!;
  };

  const publico: Espectador[] = NOMBRES.map((apodo, i) => {
    const e: Espectador = { uid: `sim-${i}`, apodo, numero: 0, bolsillo: azar.siguiente() ** 2.2 };
    if (azar.prob(0.8)) e.foto = fotoDeEjemplo(azar.entero(0, 359), azar.entero(0, 359));
    return e;
  });

  const quien = (e: Espectador) => ({ usuario: e.apodo, uid: e.uid, ...(e.foto ? { foto: e.foto } : {}) });

  function elegirNumero(activas: number[]): number {
    if (!activas.length) return 0;
    const total = activas.reduce((a, n) => a + fuerzaDe(n), 0);
    let x = azar.siguiente() * total;
    for (const n of activas) {
      x -= fuerzaDe(n);
      if (x <= 0) return n;
    }
    return activas[activas.length - 1] ?? 0;
  }

  const chat = (e: Espectador, texto: string): EventoLive => ({ tipo: 'chat', ...quien(e), texto });

  function unir(e: Espectador, numero: number): EventoLive {
    e.numero = numero;
    return chat(e, String(numero));
  }

  function likes(e: Espectador, cantidad: number): EventoLive | null {
    totalLikes += cantidad;
    // Uno de cada siete mensajes de likes no llega, como en TikTok (el total sí sube).
    if (azar.prob(0.15)) return null;
    return { tipo: 'like', ...quien(e), cantidad, total: totalLikes, propios: cantidad };
  }

  function regalo(e: Espectador, r: RegaloCatalogo, cantidad: number): EventoLive {
    return { tipo: 'regalo', ...quien(e), giftId: r.id, nombre: r.nombre, cantidad, diamantes: r.monedas, imagen: '' };
  }

  return {
    /** Reparte otra vez los fans para que la siguiente ronda cambie. */
    barajar(): void {
      fuerza.clear();
    },
    /** Avanza el público hasta `ahora` y devuelve lo que pasó. */
    paso(ahora: number, nivel: number, ctx: ContextoSim): EventoLive[] {
      const dt = ultimo === null ? 100 : Math.min(1000, Math.max(0, ahora - ultimo));
      ultimo = ahora;
      const salida: EventoLive[] = [];
      const k = (dt / 1000) * (RITMO[Math.min(4, Math.max(0, nivel))] ?? 0);
      if (k <= 0 || !ctx.activas.length) return salida;
      const enPausa = ctx.fase === 'pausa' || ctx.fase === 'prep';
      for (const e of publico) {
        const fuera = e.numero > 0 && !ctx.activas.includes(e.numero);
        if (e.numero === 0 || fuera) {
          if (azar.prob((fuera ? 0.03 : 0.06) * k)) salida.push(unir(e, elegirNumero(ctx.activas)));
          if (e.numero === 0) continue;
        }
        if (azar.prob(0.004 * k)) salida.push(unir(e, elegirNumero(ctx.activas)));
        if (enPausa && ctx.pf && azar.prob(0.05 * k)) {
          const n = azar.prob(0.65) && !fuera ? e.numero : elegirNumero(ctx.activas);
          salida.push(chat(e, `${ctx.pf}${n}`));
        }
        if (azar.prob(0.35 * k)) {
          const m = likes(e, azar.entero(1, 15));
          if (m) salida.push(m);
        }
        if (azar.prob(0.03 * k * (0.3 + e.bolsillo))) {
          if (ctx.comodines.length && azar.prob(0.015)) {
            salida.push(regalo(e, { id: azar.elegir(ctx.comodines), nombre: 'Comodín', monedas: 99, combo: false }, 1));
            continue;
          }
          const caros = azar.prob(0.12 * e.bolsillo);
          const opciones = CATALOGO.filter((r) => (caros ? !r.combo && r.monedas <= 1000 : r.combo && r.monedas <= 30));
          const r = azar.elegir(opciones);
          salida.push(regalo(e, r, r.combo ? azar.entero(1, Math.round(4 + 26 * e.bolsillo)) : 1));
        }
      }
      return salida;
    },
  };
}

export type Simulador = ReturnType<typeof crearSimulador>;
