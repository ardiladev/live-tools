// =============================================================================
// vistas/escena/geometria.ts — Mover, redimensionar e imantar los recuadros de la escena
//
// Todo en % del lienzo (0–100), como lo recibe la escena: así la misma posición sirve en
// cualquier resolución. Funciones puras (sin React ni DOM), con pruebas en geometria.test.ts.
//   1. Tamaño inicial (la primera vez que se enciende una dinámica)
//   2. Mover y redimensionar (siempre dentro del lienzo y con un tamaño mínimo)
//   3. Imanes: los bordes y el centro se pegan a los del lienzo y a los de los otros recuadros
// =============================================================================

import { MINIMO_CAPA } from '../../../nucleo/escena';
import type { FormaVistaPrevia } from '../../../tipos/widgets';

export interface Caja {
  x: number;
  y: number;
  an: number;
  al: number;
}

export type Lienzo = 'vertical' | 'horizontal';

/** Ancho ÷ alto, en píxeles. */
export const PROPORCION_LIENZO: Record<Lienzo, number> = { vertical: 9 / 16, horizontal: 16 / 9 };
export const PROPORCION_FORMA: Record<FormaVistaPrevia, number> = { vertical: 9 / 16, horizontal: 16 / 5, cuadrado: 16 / 9 };

/** Distancia (en % del lienzo) a la que un borde se pega a una guía. */
export const IMAN = 1.5;

const redondear = (n: number): number => Math.round(n * 10) / 10;
const entre = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));


// -----------------------------------------------------------------------------
// 1. Tamaño inicial
// -----------------------------------------------------------------------------

/** Ancho inicial (% del lienzo) según la forma del widget y la del lienzo. */
const ANCHO_INICIAL: Record<Lienzo, Record<FormaVistaPrevia, number>> = {
  vertical: { vertical: 45, horizontal: 92, cuadrado: 92 },
  horizontal: { vertical: 26, horizontal: 60, cuadrado: 50 },
};

/** ¿Se tocan dos cajas? */
export const seTocan = (a: Caja, b: Caja): boolean =>
  a.x < b.x + b.an && b.x < a.x + a.an && a.y < b.y + b.al && b.y < a.y + a.al;

/**
 * La caja con que aparece una dinámica la primera vez: con la proporción de su vista previa, en
 * el primer lugar libre (de arriba hacia abajo; centrada, a la izquierda o a la derecha) que no
 * tape a las `otras` encendidas. Si no hay lugar libre, centrada y corrida un poco según cuántas
 * hay, para que no quede exactamente encima de otra.
 * Las invisibles (el Registro) van chicas, en la esquina de abajo a la derecha.
 */
export function cajaInicial(forma: FormaVistaPrevia, lienzo: Lienzo, otras: readonly Caja[] = [], invisible = false): Caja {
  const r = PROPORCION_LIENZO[lienzo];
  if (invisible) {
    const an = 12;
    const al = redondear(entre(an * r / PROPORCION_FORMA.cuadrado, MINIMO_CAPA, 20));
    return { x: 100 - an - 2, y: redondear(100 - al - 2), an, al };
  }
  let an = ANCHO_INICIAL[lienzo][forma];
  let al = an * r / PROPORCION_FORMA[forma];
  if (al > 90) {
    al = 90;
    an = al * PROPORCION_FORMA[forma] / r;
  }
  an = redondear(an);
  al = redondear(al);
  const columnas = [...new Set([(100 - an) / 2, 2, 98 - an].map((x) => redondear(entre(x, 0, 100 - an))))];
  for (let y = 2; y <= 98 - al; y += 1) {
    for (const x of columnas) {
      const caja = { x, y: redondear(y), an, al };
      if (!otras.some((o) => seTocan(caja, o))) return caja;
    }
  }
  const corrimiento = (otras.length % 6) * 3;
  const x = entre((100 - an) / 2 + corrimiento, 0, 100 - an);
  const y = entre((100 - al) / 2 + corrimiento, 0, 100 - al);
  return { x: redondear(x), y: redondear(y), an: redondear(an), al: redondear(al) };
}


// -----------------------------------------------------------------------------
// 2. Mover y redimensionar
// -----------------------------------------------------------------------------

/** Una caja cualquiera, corregida para que quepa en el lienzo y no sea menor que el mínimo. */
export function acotarCaja(c: Caja): Caja {
  const an = entre(Number(c.an) || MINIMO_CAPA, MINIMO_CAPA, 100);
  const al = entre(Number(c.al) || MINIMO_CAPA, MINIMO_CAPA, 100);
  return {
    x: redondear(entre(Number(c.x) || 0, 0, 100 - an)),
    y: redondear(entre(Number(c.y) || 0, 0, 100 - al)),
    an: redondear(an),
    al: redondear(al),
  };
}

/** La caja corrida dx, dy (en %), sin salirse del lienzo. */
export function mover(c: Caja, dx: number, dy: number): Caja {
  return acotarCaja({ ...c, x: c.x + dx, y: c.y + dy });
}

/** Por dónde se agarra para redimensionar: una esquina o un lado ('n' arriba, 's' abajo, 'e' derecha, 'o' izquierda). */
export type Asa = 'n' | 's' | 'e' | 'o' | 'ne' | 'no' | 'se' | 'so';
export const ASAS: readonly Asa[] = ['no', 'n', 'ne', 'e', 'se', 's', 'so', 'o'];

/** La caja con el lado o la esquina `asa` corrida dx, dy (en %). El lado opuesto no se mueve. */
export function redimensionar(c: Caja, asa: Asa, dx: number, dy: number): Caja {
  let { x, y, an, al } = c;
  const derecha = x + an;
  const abajo = y + al;
  if (asa.includes('e')) an = entre(an + dx, MINIMO_CAPA, 100 - x);
  if (asa.includes('o')) {
    x = entre(x + dx, 0, derecha - MINIMO_CAPA);
    an = derecha - x;
  }
  if (asa.includes('s')) al = entre(al + dy, MINIMO_CAPA, 100 - y);
  if (asa.includes('n')) {
    y = entre(y + dy, 0, abajo - MINIMO_CAPA);
    al = abajo - y;
  }
  return { x: redondear(x), y: redondear(y), an: redondear(an), al: redondear(al) };
}


// -----------------------------------------------------------------------------
// 3. Imanes
// -----------------------------------------------------------------------------

export interface Guias {
  /** Líneas verticales (posiciones x) y horizontales (posiciones y) a las que se pegan los bordes. */
  x: number[];
  y: number[];
}

/** Las guías del lienzo (bordes y centro) y las de los otros recuadros (bordes y centro). */
export function guiasDe(otras: readonly Caja[]): Guias {
  const g: Guias = { x: [0, 50, 100], y: [0, 50, 100] };
  for (const c of otras) {
    g.x.push(c.x, c.x + c.an / 2, c.x + c.an);
    g.y.push(c.y, c.y + c.al / 2, c.y + c.al);
  }
  return g;
}

/** La guía más cercana a alguno de los `puntos`, si está a menos de `iman`: [corrimiento, guía] o null. */
function masCercana(puntos: readonly number[], guias: readonly number[], iman: number): [number, number] | null {
  let mejor: [number, number] | null = null;
  for (const p of puntos) {
    for (const g of guias) {
      const d = g - p;
      if (Math.abs(d) <= iman && (!mejor || Math.abs(d) < Math.abs(mejor[0]))) mejor = [d, g];
    }
  }
  return mejor;
}

export interface Imantada {
  caja: Caja;
  /** Las guías que se usaron (para dibujarlas mientras se arrastra). */
  lineas: Guias;
}

/** Al mover: el borde izquierdo, el centro o el derecho (y lo mismo en vertical) se pegan a la guía más cercana. */
export function imantarAlMover(c: Caja, guias: Guias, iman = IMAN): Imantada {
  const lineas: Guias = { x: [], y: [] };
  let { x, y } = c;
  const enX = masCercana([c.x, c.x + c.an / 2, c.x + c.an], guias.x, iman);
  if (enX) { x += enX[0]; lineas.x.push(enX[1]); }
  const enY = masCercana([c.y, c.y + c.al / 2, c.y + c.al], guias.y, iman);
  if (enY) { y += enY[0]; lineas.y.push(enY[1]); }
  return { caja: acotarCaja({ ...c, x, y }), lineas };
}

/** Al redimensionar: solo se pegan los lados que se están moviendo. */
export function imantarAlRedimensionar(c: Caja, asa: Asa, guias: Guias, iman = IMAN): Imantada {
  const lineas: Guias = { x: [], y: [] };
  let { x, y, an, al } = c;
  if (asa.includes('e')) {
    const g = masCercana([x + an], guias.x, iman);
    if (g && an + g[0] >= MINIMO_CAPA) { an += g[0]; lineas.x.push(g[1]); }
  }
  if (asa.includes('o')) {
    const g = masCercana([x], guias.x, iman);
    if (g && an - g[0] >= MINIMO_CAPA) { x += g[0]; an -= g[0]; lineas.x.push(g[1]); }
  }
  if (asa.includes('s')) {
    const g = masCercana([y + al], guias.y, iman);
    if (g && al + g[0] >= MINIMO_CAPA) { al += g[0]; lineas.y.push(g[1]); }
  }
  if (asa.includes('n')) {
    const g = masCercana([y], guias.y, iman);
    if (g && al - g[0] >= MINIMO_CAPA) { y += g[0]; al -= g[0]; lineas.y.push(g[1]); }
  }
  return { caja: acotarCaja({ x, y, an, al }), lineas };
}
