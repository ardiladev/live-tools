// =============================================================================
// widgets/show/mvp/repertorio.ts — Qué animación del MVP toca en cada ronda
//
// Al azar pero sin repetir: se barajan todas, salen una por ronda y, al acabarse, se barajan de
// nuevo. El azar sale del id del show: OBS y la vista previa muestran la misma, y no cambia si se
// recarga la página a mitad de la animación.
// Para añadir una historia: su nombre y su choque aquí y su escena en historias/.
// =============================================================================

import { hash } from '../motor/formato';

/** Las seis primeras: tienen versión de CSS. Segundos hasta que llega la foto (el choque; --t en mvp.css). */
const CHOQUE_CSS = {
  vuelo: 0.55,
  meteoro: 0.6,
  carta: 1.2,
  ruleta: 1.55,
  focos: 1.2,
  rompecabezas: 1,
} as const;
/** Las historias: solo en 3D (historias/); la medalla llega al final de la escena. */
const CHOQUE_HISTORIA = {
  volcan: 2.3,
  bombardeo: 2.4,
  cofre: 2.2,
  boveda: 2.4,
  dragon: 2.5,
  cohete: 2.6,
  rayo: 2,
  hielo: 2.1,
  forja: 2.5,
  ovni: 2.3,
  templo: 2.3,
  kraken: 2.5,
  agujero: 2.3,
  geoda: 2.3,
  demolicion: 2.1,
} as const;
export const CHOQUE_S = { ...CHOQUE_CSS, ...CHOQUE_HISTORIA };

export type AnimacionCss = keyof typeof CHOQUE_CSS;
export type AnimacionHistoria = keyof typeof CHOQUE_HISTORIA;
export type AnimacionMvp = AnimacionCss | AnimacionHistoria;
export const ANIMACIONES_MVP = Object.keys(CHOQUE_S) as AnimacionMvp[];
const ANIMACIONES_CSS = Object.keys(CHOQUE_CSS) as AnimacionCss[];

export const esHistoria = (a: AnimacionMvp): a is AnimacionHistoria => a in CHOQUE_HISTORIA;
/** La que sale si no hay 3D: ella misma o, para una historia, una de las de CSS. */
export const respaldoCss = (a: AnimacionMvp): AnimacionCss => (esHistoria(a) ? ANIMACIONES_CSS[ANIMACIONES_MVP.indexOf(a) % ANIMACIONES_CSS.length]! : a);

/** Desde cuántos segundos de fase MVP alcanza el tiempo para contar una historia y leer al MVP. */
export const MINIMO_HISTORIA_S = 8;
/** La animación según lo que dura la fase: si es corta, una de las seis cortas. */
export const segunDuracion = (a: AnimacionMvp, s: number): AnimacionMvp => (s < MINIMO_HISTORIA_S ? respaldoCss(a) : a);

function barajar(semilla: string): AnimacionMvp[] {
  return ANIMACIONES_MVP.map((a) => ({ a, orden: hash(`${a}|${semilla}|${a}`) }))
    .sort((x, y) => x.orden - y.orden)
    .map((x) => x.a);
}

/** La animación de la ronda `ronda` (de 1 en adelante) del show `show`. */
export function animacionMvp(show: string, ronda: number): AnimacionMvp {
  const n = ANIMACIONES_MVP.length;
  const i = Math.max(0, ronda - 1);
  const vuelta = Math.floor(i / n);
  const orden = barajar(`${show}-${vuelta}`);
  // Que la primera de una baraja no sea la última de la anterior.
  if (vuelta > 0 && barajar(`${show}-${vuelta - 1}`)[n - 1] === orden[0]) [orden[0], orden[1]] = [orden[1]!, orden[0]!];
  return orden[i % n]!;
}

/** ?mvp=carta en la URL: siempre esa animación (para verla sin esperar a que toque). */
export function animacionFija(busqueda: string): AnimacionMvp | null {
  const pedida = new URLSearchParams(busqueda).get('mvp');
  return ANIMACIONES_MVP.find((a) => a === pedida) ?? null;
}
