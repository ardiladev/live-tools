// =============================================================================
// nucleo/liga.ts — Liga de la semana (2026-12-14): victorias que se suman toda la semana
//
// Pedido del usuario: las competencias (Carrera, Activador, Batalla, Barra de activación y Duelo
// VS) ya no son enfrentamientos sueltos. Cada ronda que termina le da 1 victoria a la ganadora (la
// que más monedas juntó; empate o ronda sin regalos: nadie) y las victorias se suman durante la
// semana, que se cierra a mano desde el panel («Nueva semana»). Desempate: monedas de la semana.
// Con varias bailarinas en un lado, todas suman la victoria y las monedas del lado se reparten en
// partes iguales (como en el Registro de bailarinas).
// Desde el 2026-12-18 el «Show por rondas» (widgets/show) también anota, con wins por ronda
// configurables: `p` (peso de la victoria, 0 a 10; sin `p` vale 1), `x: 1` (premio de la
// campeona del show: no cuenta como ronda jugada) y `n` (el nombre de la ronda, para el panel).
//
// Claves de configuración de las competencias (sin ellas, no se anota nada):
//   lg = id de la liga (el widget liga.html) · sm = la semana (hora en que empezó, ms)
//   bi = ids de las bailarinas de cada integrante / equipo (en `j[]`, `a`/`b` o `eq[]`)
// Supabase: supabase/liga.sql (anotar_liga, leer_tabla_liga, leer_liga, borrar_ronda_liga).
// Secciones: 1. Configuración · 2. Quién ganó · 3. Anotar la ronda · 4. La tabla
// =============================================================================

import { prueba } from './juego';
import { anotarLiga, nubeActiva, type DatosLiga, type FilaLiga } from './nube';
import { unaVezPorRonda } from './final';


// -----------------------------------------------------------------------------
// 1. Configuración
// -----------------------------------------------------------------------------

export interface ConfigLiga {
  lg?: string;
  sm?: number;
}

export interface Liga {
  /** Id de la liga ('' = sin liga). */
  id: string;
  /** La semana (ms; 0 = sin liga). */
  semana: number;
}

export const SIN_LIGA: Liga = { id: '', semana: 0 };

export function normalizarLiga(cfg: ConfigLiga | undefined): Liga {
  const id = typeof cfg?.lg === 'string' && /^[\w-]{8,64}$/.test(cfg.lg) ? cfg.lg : '';
  const semana = Math.max(0, Math.round(Number(cfg?.sm) || 0));
  return id && semana ? { id, semana } : SIN_LIGA;
}

/** Los ids de las bailarinas de un integrante o equipo (`bi`): textos cortos, sin repetir, hasta 8. */
export function normalizarIdsBailarinas(bi: unknown): string[] {
  if (!Array.isArray(bi)) return [];
  const ids = bi.map((x) => String(x ?? '').trim()).filter((x) => /^[\w-]{1,40}$/.test(x));
  return [...new Set(ids)].slice(0, 8);
}

/** Las competencias que suman a la liga (el `c` de cada ronda). */
export type Competencia = 'carrera' | 'marcador' | 'batalla' | 'activacion' | 'duelo' | 'zukaa' | 'show';

/** Cuántas victorias vale una ronda: `p` (el Show por rondas, de 0 a 10) o 1. */
export const pesoDe = (d: Pick<DatosLiga, 'p'>): number =>
  (d.p === undefined ? 1 : Math.min(10, Math.max(0, Math.round(Number(d.p) || 0))));


// -----------------------------------------------------------------------------
// 2. Quién ganó la ronda
// -----------------------------------------------------------------------------

/** El lado con más monedas, o -1 si nadie juntó nada o hay empate arriba. */
export function ganadorDe(monedas: readonly number[]): number {
  const maximo = Math.max(0, ...monedas);
  if (maximo <= 0) return -1;
  return monedas.filter((m) => m === maximo).length === 1 ? monedas.indexOf(maximo) : -1;
}

export interface LadoLiga {
  /** Ids de sus bailarinas (sin bailarinas, el lado no cuenta). */
  bailarinas: readonly string[];
  monedas: number;
}

/**
 * Lo que se anota de una ronda: solo los lados con bailarinas. El ganador se decide entre TODOS
 * los lados (si gana uno sin bailarinas, nadie de la liga suma la victoria). null = no hay nada
 * que anotar (ningún lado con bailarinas).
 */
export function datosDeRonda(competencia: Competencia, lados: readonly LadoLiga[]): DatosLiga | null {
  const ganador = ganadorDe(lados.map((l) => Math.max(0, Number(l.monedas) || 0)));
  const e: [string[], number][] = [];
  let g = -1;
  lados.forEach((l, i) => {
    if (!l.bailarinas.length) return;
    if (i === ganador) g = e.length;
    e.push([[...l.bailarinas], Math.round(Math.max(0, Number(l.monedas) || 0) * 100) / 100]);
  });
  return e.length ? { c: competencia, g, e } : null;
}


// -----------------------------------------------------------------------------
// 3. Anotar la ronda (una vez por ronda, con reintentos; nunca en la vista previa)
// -----------------------------------------------------------------------------

const REINTENTOS_MS = [2000, 5000, 15000, 30000, 60000];

export function mandarALiga(liga: Liga, widget: string | undefined, ronda: number, datos: DatosLiga | null): void {
  // La ronda 0 es la primera de un widget recién creado (el panel pone la hora al empezar otra).
  if (prueba || !liga.id || !widget || !(ronda >= 0) || !datos || !nubeActiva()) return;
  unaVezPorRonda(`liga-${liga.semana}`, widget, ronda, () => {
    void (async () => {
      for (let intento = 0; ; intento++) {
        try {
          await anotarLiga(liga.id, widget, ronda, liga.semana, datos);
          return;
        } catch (error) {
          const mensaje = (error as Error).message;
          if (/no existe|inválida|demasiadas/.test(mensaje) || intento >= REINTENTOS_MS.length) {
            console.warn(`[widget] No se pudo anotar la ronda en la liga: ${mensaje}`);
            return;
          }
          await new Promise((r) => { setTimeout(r, REINTENTOS_MS[intento]); });
        }
      }
    })();
  });
}


// -----------------------------------------------------------------------------
// 4. La tabla
// -----------------------------------------------------------------------------

/** Limpia lo que llega de Supabase y lo ordena: victorias, luego monedas. */
export function normalizarTabla(filas: unknown): FilaLiga[] {
  if (!Array.isArray(filas)) return [];
  return filas
    .map((f: Partial<FilaLiga>) => ({
      b: String(f?.b ?? ''),
      v: Math.max(0, Math.round(Number(f?.v) || 0)),
      m: Math.max(0, Number(f?.m) || 0),
      j: Math.max(0, Math.round(Number(f?.j) || 0)),
    }))
    .filter((f) => f.b)
    .sort(compararFilas);
}

export const compararFilas = (a: FilaLiga, b: FilaLiga): number => b.v - a.v || b.m - a.m || a.b.localeCompare(b.b);

/**
 * La líder de la semana: la primera, si tiene al menos una victoria y no está empatada con la
 * segunda en victorias Y monedas. '' = nadie.
 */
export function liderDe(tabla: readonly FilaLiga[]): string {
  const [primera, segunda] = tabla;
  if (!primera || primera.v <= 0) return '';
  if (segunda && segunda.v === primera.v && segunda.m === primera.m) return '';
  return primera.b;
}

/** Suma las rondas como lo hace leer_tabla_liga (para la vista previa y las pruebas). */
export function tablaDeRondas(rondas: readonly DatosLiga[]): FilaLiga[] {
  const filas = new Map<string, FilaLiga>();
  for (const r of rondas) {
    r.e.forEach(([ids, monedas], lado) => {
      const parte = (Number(monedas) || 0) / Math.max(1, ids.length);
      for (const b of ids) {
        const f = filas.get(b) ?? { b, v: 0, m: 0, j: 0 };
        if (r.x !== 1) f.j += 1; // un premio (la campeona del show) no es una ronda jugada
        f.m = Math.round((f.m + parte) * 100) / 100;
        if (r.g === lado) f.v += pesoDe(r);
        filas.set(b, f);
      }
    });
  }
  return [...filas.values()].sort(compararFilas);
}
