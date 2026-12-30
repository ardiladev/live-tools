// =============================================================================
// nucleo/turnos.ts — Rotación en solitario: de quién es el turno ahora (2026-12-30, Zukaa)
//
// Igual que el reloj de las rondas (reloj.ts), la rotación no cuenta segundos: guarda en qué turno
// iba y la HORA en que termina. Con el avance automático, los turnos siguientes se calculan a
// partir de esa hora (turno + cambio + turno…): por eso el panel, el widget en OBS y el Registro de
// bailarinas coinciden siempre, aunque se cierre el panel o se recargue OBS.
//
//   corre → la bailarina `turno` está al frente
//   cambio → `turno` acaba de terminar y viene la siguiente (automático: cuenta atrás de `p`
//            segundos; a mano: espera a que el panel la pase al frente)
//   fin → terminó la última
//
// Entre turno y turno, lo que llega todavía es para quien acaba de bailar (los regalos de la
// ovación no se pierden). Al final de todo, solo durante la gracia de siempre (3 s).
// Secciones: 1. Leer · 2. A quién le suma · 3. Acciones
// =============================================================================

import type { RelojRonda } from '../tipos/reloj';
import { leerReloj } from './reloj';

/** La rotación tal como viaja en la configuración (claves cortas). */
export interface RotacionConfig {
  /** Ids de las bailarinas, en orden. */
  o?: string[];
  /** El turno al que se refiere el reloj (desde 0). */
  i?: number;
  /** El reloj de ese turno. */
  t?: RelojRonda;
  /** Segundos de cada turno y del cambio entre uno y otro. */
  d?: number;
  p?: number;
  /** 1 = pasa sola a la siguiente. */
  au?: number;
}

export type FaseTurno = 'listo' | 'corre' | 'pausa' | 'cambio' | 'fin';

export interface LecturaTurno {
  fase: FaseTurno;
  /** De quién es (o fue) el turno, desde 0. */
  turno: number;
  total: number;
  restanteMs: number;
  duracionMs: number;
  /** Hora en que termina (o terminó) ese turno; 0 si está detenido. */
  fin: number;
}

export const TURNO_S = 60;
export const CAMBIO_S = 8;
/** Los 3 s de gracia del final (los mismos de GRACIA_MS en juego.ts). */
const GRACIA_FINAL_MS = 3000;


// -----------------------------------------------------------------------------
// 1. Leer
// -----------------------------------------------------------------------------

export function leerTurno(r: RotacionConfig | undefined, ahora: number = Date.now()): LecturaTurno {
  const total = Array.isArray(r?.o) ? r.o.length : 0;
  const duracionMs = Math.max(1, Number(r?.d) || TURNO_S) * 1000;
  const turno = Math.min(Math.max(0, total - 1), Math.max(0, Math.round(Number(r?.i) || 0)));
  const reloj = { ...r?.t, d: duracionMs / 1000 };
  const base = { turno, total, duracionMs };
  const lectura = leerReloj(reloj, ahora);
  if (!total || lectura.estado === 'listo') return { ...base, fase: 'listo', restanteMs: duracionMs, fin: 0 };
  if (lectura.estado === 'pausa') return { ...base, fase: 'pausa', restanteMs: lectura.restanteMs, fin: 0 };
  const fin = Number(reloj.fin) || 0;
  if (lectura.estado === 'corre') return { ...base, fase: 'corre', restanteMs: lectura.restanteMs, fin };

  // El turno guardado ya terminó.
  const faltan = total - 1 - turno;
  if (faltan <= 0) return { ...base, fase: 'fin', restanteMs: 0, fin };
  if (r?.au !== 1) return { ...base, fase: 'cambio', restanteMs: 0, fin };
  const cambioMs = Math.max(0, Number(r.p ?? CAMBIO_S) || 0) * 1000;
  const ciclo = cambioMs + duracionMs;
  const k = Math.floor((ahora - fin) / ciclo);
  if (k >= faltan) return { ...base, turno: total - 1, fase: 'fin', restanteMs: 0, fin: fin + faltan * ciclo };
  const dentro = ahora - fin - k * ciclo;
  return dentro < cambioMs
    ? { ...base, turno: turno + k, fase: 'cambio', restanteMs: cambioMs - dentro, fin: fin + k * ciclo }
    : { ...base, turno: turno + k + 1, fase: 'corre', restanteMs: ciclo - dentro, fin: fin + (k + 1) * ciclo };
}

/** ¿Hay una rotación empezada y sin terminar? */
export const rotacionEnCurso = (l: LecturaTurno): boolean => l.fase === 'corre' || l.fase === 'pausa' || l.fase === 'cambio';


// -----------------------------------------------------------------------------
// 2. A quién le suma lo que llega ahora
// -----------------------------------------------------------------------------

/** El id de la bailarina que recibe regalos y votos en este momento, o '' (nadie: en pausa, sin empezar…). */
export function bailarinaAlFrente(r: RotacionConfig | undefined, ahora: number = Date.now()): string {
  const l = leerTurno(r, ahora);
  const recibe = l.fase === 'corre' || l.fase === 'cambio' || (l.fase === 'fin' && ahora - l.fin < GRACIA_FINAL_MS);
  return recibe ? String(r?.o?.[l.turno] ?? '') : '';
}


// -----------------------------------------------------------------------------
// 3. Acciones (devuelven { i, t } nuevos; no modifican lo que reciben)
// -----------------------------------------------------------------------------

export interface PuntoRotacion {
  i: number;
  t: RelojRonda;
}

/** Pone al frente el turno `i` con el tiempo completo. */
export const empezarTurno = (i: number, duracionS: number, ahora: number = Date.now()): PuntoRotacion =>
  ({ i, t: { e: 'corre', fin: ahora + duracionS * 1000, r: 0 } });

/** Congela la rotación. En un cambio, queda lista la siguiente con su tiempo completo. */
export function pausarTurno(r: RotacionConfig, ahora: number = Date.now()): PuntoRotacion {
  const l = leerTurno(r, ahora);
  if (l.fase === 'corre') return { i: l.turno, t: { e: 'pausa', fin: 0, r: l.restanteMs } };
  if (l.fase === 'cambio') return { i: l.turno + 1, t: { e: 'pausa', fin: 0, r: l.duracionMs } };
  return { i: l.turno, t: { ...r.t } };
}

/** Sigue desde donde se pausó. */
export function reanudarTurno(r: RotacionConfig, ahora: number = Date.now()): PuntoRotacion {
  const l = leerTurno(r, ahora);
  return l.fase === 'pausa' ? { i: l.turno, t: { e: 'corre', fin: ahora + l.restanteMs, r: 0 } } : { i: l.turno, t: { ...r.t } };
}

/** Suma segundos al turno que está al frente (en marcha o en pausa). */
export function alargarTurno(r: RotacionConfig, segundos: number, ahora: number = Date.now()): PuntoRotacion {
  const l = leerTurno(r, ahora);
  if (l.fase === 'corre') return { i: l.turno, t: { e: 'corre', fin: l.fin + segundos * 1000, r: 0 } };
  if (l.fase === 'pausa') return { i: l.turno, t: { e: 'pausa', fin: 0, r: l.restanteMs + segundos * 1000 } };
  return { i: l.turno, t: { ...r.t } };
}

/**
 * La misma situación, anotada desde el turno actual. Se usa ANTES de cambiar la duración, el cambio
 * o el avance automático: si no, los turnos ya pasados se volverían a calcular con los valores nuevos.
 */
export function anclarTurno(r: RotacionConfig, ahora: number = Date.now()): PuntoRotacion {
  const l = leerTurno(r, ahora);
  return l.fin ? { i: l.turno, t: { e: 'corre', fin: l.fin, r: 0 } } : { i: l.turno, t: { ...r.t } };
}
