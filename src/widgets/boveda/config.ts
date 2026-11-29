// =============================================================================
// widgets/boveda/config.ts — Configuración del widget "Bóveda dorada" (boveda.html)
//
// Claves cortas (NO renombrar):
//   ti = título · pi = pista (se ve cerrada) · sec = texto secreto · o = meta en monedas
//   v = monedas de un regalo sin precio · ro = ronda (al cambiar, se cierra y vuelve a 0)
//   ab = 1: abrir ahora · s = sonido (1/0)
// Ojo: `sec` viaja en la configuración (quien tenga la URL podría leerlo); el widget no lo
// escribe en la página hasta que la bóveda se abre.
//   md = 'mapa': MAPA DE AVENTURA (2026-11-24, fase 4; Mapa.tsx): un camino de casillas `cs` =
//        [{ t: texto, k: 'p' premio · 'r' reto · 't' trampa }] (hasta 12). Cada `pc` monedas la
//        ficha del público avanza una casilla; al caer en una se muestra lo que trae (y, con `rc`,
//        los retos y trampas van a la Cola de retos). Después de la última está el tesoro: el
//        texto secreto `sec` (la meta `o` no se usa: es (casillas + 1) × pc).
//   md = 'bingo': BINGO DE REGALOS (2026-11-24, fase 5; Bingo.tsx): un cartón de 3 × 3 con un
//        regalo en cada casilla `bg` = [{ g: id, n: nombre, i: imagen }] (9). Cada regalo marca
//        su casilla (hacen falta `bn` de ese regalo; por defecto 1). Cada línea completa (3 filas,
//        3 columnas y 2 diagonales) muestra `bp`, el premio de la línea (y, con `rc`, va a la Cola
//        de retos); el cartón lleno abre el premio mayor: el texto secreto `sec`.
// =============================================================================

import type { ConfigBase } from '../../tipos/widgets';

export interface ConfigBoveda extends ConfigBase {
  ti?: string;
  pi?: string;
  sec?: string;
  o?: number;
  v?: number;
  ro?: number;
  ab?: number;
  s?: number;
  md?: 'mapa' | 'bingo';
  bg?: { g?: string; n?: string; i?: string }[];
  bn?: number;
  bp?: string;
  cs?: { t?: string; k?: string }[];
  pc?: number;
  rc?: string;
}

export type TipoCasilla = 'p' | 'r' | 't';
export interface Casilla {
  texto: string;
  tipo: TipoCasilla;
}
export const MAX_CASILLAS = 12;

/** Una casilla del bingo ya normalizada (sin regalo = libre: ya viene marcada). */
export interface CasillaBingo {
  giftId: string;
  nombre: string;
  imagen: string;
}

export const normalizarBingo = (bg: unknown): CasillaBingo[] => Array.from({ length: 9 }, (_, i) => {
  const c = (Array.isArray(bg) ? bg[i] : null) as { g?: unknown; n?: unknown; i?: unknown } | null;
  const imagen = String(c?.i ?? '');
  return {
    giftId: String(c?.g ?? '').trim(),
    nombre: String(c?.n ?? '').trim().slice(0, 30),
    imagen: /^https?:\/\//i.test(imagen) ? imagen : '',
  };
});

/** Las 8 líneas del cartón (filas, columnas y diagonales), como índices de casillas. */
export const LINEAS_BINGO: readonly (readonly number[])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6],
];

export const normalizarCasillas = (cs: unknown): Casilla[] => (Array.isArray(cs) ? cs : [])
  .map((c: { t?: unknown; k?: unknown } | null) => ({
    texto: String(c?.t ?? '').trim().slice(0, 60),
    tipo: (['p', 'r', 't'].includes(String(c?.k)) ? c?.k : 'p') as TipoCasilla,
  }))
  .filter((c) => c.texto)
  .slice(0, MAX_CASILLAS);
