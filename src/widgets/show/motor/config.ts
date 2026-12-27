// =============================================================================
// widgets/show/motor/config.ts — Configuración del widget «Show por rondas» (show.html)
//
// La genera el panel (src/panel/vistas/show/config.ts) y llega en #c=… o, con cambios en vivo,
// desde Supabase. Claves (cortas: van en la URL):
//   b  = las bailarinas del show, en orden: [{ i: id, n: nombre, c: color, nu: número, f?: foto }]
//   cf = las reglas (la Config del motor sin las bailarinas: formato, rondas, dur, lx, pp, fd, wv,
//        burbujas, mvp, ocultos, ordenarBarra, vx, asientos, tapsRonda, comodines, pronostico,
//        repechaje, factorEntrega; ver tipos.ts)
//   sh = hora (ms) en que empezó el show, la que puso el panel al «Iniciar» (0 = sin show). El
//        programa sale de esa hora: OBS, la vista previa y la pantalla de retorno van iguales.
//   o  = las últimas órdenes del panel: [[hora, orden, id?], …] (hora en ms, creciente). El widget
//        aplica UNA vez cada orden nueva (recuerda la última que aplicó). Órdenes: pausar,
//        reanudar, saltar, terminarRonda, asientos, eliminar (id), deshacer (id), repechaje (id),
//        borrarUniones.
//   pr = precios del Buscador de regalos { giftId: monedas } (TikTok no siempre manda el precio)
//   si = simulador de público (0 = apagado, 1 a 4 = calmado… locura). SOLO en la vista previa.
//   lg, sm = Liga de la semana (src/nucleo/liga.ts)
// Secciones: 1. Claves · 2. Leer
// =============================================================================

import type { ConfigLiga } from '../../../nucleo/liga';
import type { ConfigBase } from '../../../tipos/widgets';
import type { Bailarina, Config } from './tipos';


// -----------------------------------------------------------------------------
// 1. Claves
// -----------------------------------------------------------------------------

export interface BailarinaConfig {
  i: string;
  n: string;
  c: string;
  nu: number;
  f?: string;
}

/** Las reglas que viajan en `cf` (todo menos las bailarinas). */
export type ReglasShow = Omit<Config, 'bailarinas'>;

export const ORDENES = [
  'pausar', 'reanudar', 'saltar', 'terminarRonda', 'asientos', 'eliminar', 'deshacer', 'repechaje', 'borrarUniones',
] as const;
export type NombreOrden = (typeof ORDENES)[number];
/** [hora (ms), orden, id de la bailarina (eliminar, deshacer y repechaje)] */
export type OrdenShow = [number, NombreOrden, string?];
/** Cuántas órdenes guarda la configuración (las más viejas se descartan). */
export const MAX_ORDENES = 12;

export interface ConfigShow extends ConfigBase, ConfigLiga {
  b?: BailarinaConfig[];
  cf?: Partial<ReglasShow>;
  sh?: number;
  o?: OrdenShow[];
  pr?: Record<string, number>;
  si?: number;
}


// -----------------------------------------------------------------------------
// 2. Leer
// -----------------------------------------------------------------------------

/** Las bailarinas de `b`, como las quiere el motor (él termina de limpiarlas). */
export function bailarinasDe(b: unknown): Bailarina[] {
  if (!Array.isArray(b)) return [];
  return b
    .filter((x): x is BailarinaConfig => Boolean(x) && typeof x === 'object')
    .map((x) => {
      const bailarina: Bailarina = { id: String(x.i ?? ''), nombre: String(x.n ?? ''), color: String(x.c ?? ''), numero: Number(x.nu) };
      if (typeof x.f === 'string' && x.f) bailarina.fotoId = x.f;
      return bailarina;
    });
}

/** La Config del motor a partir de la del widget (sin bailarinas: las del motor de fábrica). */
export function configDelMotor(cfg: ConfigShow): Partial<Config> {
  const reglas = cfg.cf && typeof cfg.cf === 'object' ? cfg.cf : {};
  const bailarinas = bailarinasDe(cfg.b);
  return bailarinas.length >= 2 ? { ...reglas, bailarinas } : { ...reglas };
}

/** Las órdenes válidas, de la más vieja a la más nueva. */
export function ordenesDe(o: unknown): OrdenShow[] {
  if (!Array.isArray(o)) return [];
  return o
    .filter((x): x is unknown[] => Array.isArray(x))
    .map((x) => [Math.round(Number(x[0])), String(x[1] ?? ''), x[2] === undefined ? undefined : String(x[2])] as const)
    .filter(([t, c]) => t > 0 && (ORDENES as readonly string[]).includes(c))
    .map(([t, c, id]) => (id ? [t, c as NombreOrden, id] : [t, c as NombreOrden]) as OrdenShow)
    .sort((a, b) => a[0] - b[0]);
}

/** La hora de inicio del show (0 = sin show). */
export const inicioDe = (sh: unknown): number => Math.max(0, Math.round(Number(sh) || 0));

/** El nivel del simulador (0 = apagado; 1 a 4). */
export const nivelSimulador = (si: unknown): number => Math.min(4, Math.max(0, Math.round(Number(si) || 0)));
