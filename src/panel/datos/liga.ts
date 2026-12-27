// =============================================================================
// panel/datos/liga.ts — La Liga de la semana en el panel (2026-12-14)
//
// La semana vive en los ajustes del widget «liga» (liga.html). Cuando la semana está en marcha y
// la liga ya tiene su id en Supabase, las cinco competencias mandan `lg` (la liga) y `sm` (la
// semana) y, por integrante o equipo, `bi` (los ids de sus bailarinas): así su widget anota cada
// ronda que termina (src/nucleo/liga.ts). La Subasta de canciones no suma a la liga.
// Secciones: 1. Ajustes · 2. Claves para las competencias · 3. Cerrar la semana
// =============================================================================

import { liderDe } from '../../nucleo/liga';
import type { FilaLiga } from '../../nucleo/nube';
import type { EstadoPanel } from '../../tipos/panel';
import { ajustesDe, idNubeDe, tieneIdNube } from '../estado/almacen';


// -----------------------------------------------------------------------------
// 1. Ajustes
// -----------------------------------------------------------------------------

export const ID_LIGA = 'liga';

/** La campeona de una semana (se guarda su nombre por si después se borra del registro). */
export type CampeonaGuardada = {
  id: string;
  nombre: string;
  victorias: number;
  monedas: number;
  semana: number;
};

/** Una semana ya cerrada: su tabla final, para el historial y el Excel. */
export type SemanaCerrada = {
  numero: number;
  desde: number;
  hasta: number;
  /** La tabla final (como la da leer_tabla_liga), con el nombre de cada una en ese momento. */
  tabla: (FilaLiga & { n: string })[];
  campeona: string;
};

export type AjustesLiga = {
  titulo: string;
  /** La semana en curso: la hora en que empezó (ms). 0 = todavía no empieza. */
  semana: number;
  /** Su número (1, 2, 3…). */
  numero: number;
  /** Cuántas bailarinas muestra el widget. */
  maximo: number;
  /** ¿El widget muestra las monedas? */
  monedas: boolean;
  /** Cuántos segundos queda el cartel de la campeona al cerrar la semana. */
  segundosCartel: number;
  campeona: CampeonaGuardada | null;
  /** Hasta qué hora (ms) se ve el cartel de la campeona. */
  cartelHasta: number;
  historial: SemanaCerrada[];
};

export const POR_DEFECTO_LIGA: AjustesLiga = {
  titulo: 'Liga de la semana',
  semana: 0,
  numero: 0,
  maximo: 8,
  monedas: true,
  segundosCartel: 20,
  campeona: null,
  cartelHasta: 0,
  historial: [],
};

/** Semanas que se guardan en el historial (las más viejas se descartan). */
export const MAX_HISTORIAL = 52;

export const segundosCartelDe = (a: Pick<AjustesLiga, 'segundosCartel'>): number =>
  Math.min(120, Math.max(5, Math.round(Number(a.segundosCartel) || 20)));


// -----------------------------------------------------------------------------
// 2. Claves para las competencias
// -----------------------------------------------------------------------------

/** `{ lg, sm }`: la liga y la semana (nada si la liga no tiene id o la semana no empezó). */
export function claveLiga(estado: EstadoPanel): { lg?: string; sm?: number } {
  const a = ajustesDe(estado, ID_LIGA, POR_DEFECTO_LIGA);
  if (!(a.semana > 0) || !tieneIdNube(estado, ID_LIGA)) return {};
  return { lg: idNubeDe(estado, ID_LIGA), sm: a.semana };
}

/** `{ bi }`: los ids de las bailarinas de un integrante o equipo (nada si no tiene). */
export const claveBailarinas = (ids: readonly string[] | undefined): { bi?: string[] } =>
  (ids?.length ? { bi: [...ids] } : {});


// -----------------------------------------------------------------------------
// 3. Cerrar la semana
// -----------------------------------------------------------------------------

/**
 * Lo que queda al cerrar la semana con esta tabla: la entrada del historial y la campeona (null si
 * nadie ganó una ronda o si las dos primeras quedaron empatadas en victorias y monedas).
 */
export function cerrarSemana(
  a: Pick<AjustesLiga, 'semana' | 'numero'>, tabla: readonly FilaLiga[], nombreDe: (id: string) => string, ahora = Date.now(),
): { semana: SemanaCerrada; campeona: CampeonaGuardada | null } {
  const lider = liderDe(tabla);
  const fila = tabla.find((f) => f.b === lider);
  return {
    semana: {
      numero: a.numero,
      desde: a.semana,
      hasta: ahora,
      tabla: tabla.map((f) => ({ ...f, n: nombreDe(f.b) })),
      campeona: lider,
    },
    campeona: fila ? { id: fila.b, nombre: nombreDe(fila.b), victorias: fila.v, monedas: fila.m, semana: a.numero } : null,
  };
}

/**
 * La última semana cerrada que tuvo rondas (null = ninguna). De su tabla sale el número de cada
 * bailarina (panel/datos/numeros.ts). Una semana sin rondas (por ejemplo, «Nueva semana» pulsado dos veces)
 * se salta: no borra los puestos.
 */
export const semanaPasada = (a: Pick<AjustesLiga, 'historial'>): SemanaCerrada | null =>
  a.historial.find((s) => s.tabla.length > 0) ?? null;

/** El puesto de cada fila (empatadas en victorias Y monedas comparten puesto). */
export function puestosDe(tabla: readonly FilaLiga[]): number[] {
  const puestos: number[] = [];
  tabla.forEach((f, i) => {
    const antes = tabla[i - 1];
    puestos.push(antes && antes.v === f.v && antes.m === f.m ? (puestos[i - 1] ?? i + 1) : i + 1);
  });
  return puestos;
}
