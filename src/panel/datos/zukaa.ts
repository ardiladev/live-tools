// =============================================================================
// panel/datos/zukaa.ts — La rotación en solitario de Zukaa, para el resto del panel
//
// La batalla PK de Zukaa es una competencia con números como las demás (su reloj es `reloj`). La
// rotación va aparte: no hay que unirse, todo lo que llega es para quien está al frente. Aquí se lee
// de lo guardado, sin importar la vista, para que la usen numeros.ts (los números no cambian a
// mitad de una rotación) y el Registro de bailarinas (a quién se le anota cada regalo).
// =============================================================================

import { CAMBIO_S, leerTurno, rotacionEnCurso, TURNO_S, type RotacionConfig } from '../../nucleo/turnos';
import type { EstadoPanel } from '../../tipos/panel';
import type { RelojRonda } from '../../tipos/reloj';

export const ID_ZUKAA = 'zukaa' as const;

/** Lo que guarda la rotación en los ajustes de Zukaa. */
export type AjustesRotacion = {
  /** El orden de esta rotación (fijo desde que empieza). */
  orden: string[];
  turno: number;
  relojSolo: RelojRonda;
  /** Segundos de cada turno y del cambio. */
  duracionTurno: number;
  cambio: number;
  auto: boolean;
};

const acotar = (v: unknown, min: number, max: number, porDefecto: number): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && v !== '' && v !== null && v !== undefined ? Math.min(max, Math.max(min, n)) : porDefecto;
};
export const turnoS = (a: Partial<AjustesRotacion>): number => acotar(a.duracionTurno || TURNO_S, 10, 3600, TURNO_S);
export const cambioS = (a: Partial<AjustesRotacion>): number => acotar(a.cambio, 0, 120, CAMBIO_S);

/** La rotación como la leen los widgets (src/nucleo/turnos.ts). */
export const rotacionDe = (a: Partial<AjustesRotacion>): RotacionConfig => ({
  o: [...(a.orden ?? [])], i: a.turno ?? 0, t: a.relojSolo ?? {}, d: turnoS(a), p: cambioS(a), au: a.auto === false ? 0 : 1,
});

/** La rotación guardada, o null si Zukaa no se ha usado. */
export function rotacionGuardada(estado: EstadoPanel): RotacionConfig | null {
  const a = estado.widgets[ID_ZUKAA] as Partial<AjustesRotacion> | undefined;
  return a?.orden?.length ? rotacionDe(a) : null;
}

export const hayRotacion = (estado: EstadoPanel, ahora: number = Date.now()): boolean =>
  rotacionEnCurso(leerTurno(rotacionGuardada(estado) ?? undefined, ahora));
