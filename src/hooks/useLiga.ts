// =============================================================================
// hooks/useLiga.ts — La Liga de la semana dentro de un widget (2026-12-14)
//
//   const cerrada = useRondaCerrada(lectura, estado.reloj);        // pasados los 3 s de gracia
//   useAnotarLiga(cerrada, estado.liga, cfg.w, estado.ronda, () => datosDeRonda('carrera', lados));
//   const lider = useLiderLiga(estado.liga);                        // id de la líder ('' = nadie)
//   const { tabla } = useTablaLiga(liga, 8000);                     // la tabla de la semana
//
// Las reglas están en src/nucleo/liga.ts; las funciones de Supabase, en supabase/liga.sql.
// =============================================================================

import { useEffect, useState } from 'react';
import { liderDe, normalizarTabla, type Liga } from '../nucleo/liga';
import { GRACIA_MS } from '../nucleo/juego';
import { leerTablaLiga, nubeActiva, type DatosLiga, type FilaLiga } from '../nucleo/nube';
import { mandarALiga } from '../nucleo/liga';
import type { LecturaReloj, RelojRonda } from '../tipos/reloj';

/** ¿Terminó la ronda del todo (pasada la gracia)? Vuelve a pintar justo cuando se cumple. */
export function useRondaCerrada(lectura: LecturaReloj, reloj: RelojRonda): boolean {
  const fin = Number(reloj.fin) || 0;
  const [, repintar] = useState(0);
  const cerrada = lectura.estado === 'fin' && Date.now() - fin >= GRACIA_MS;
  useEffect(() => {
    if (lectura.estado !== 'fin' || cerrada) return undefined;
    const espera = setTimeout(() => repintar((n) => n + 1), Math.max(0, fin + GRACIA_MS - Date.now()) + 30);
    return () => clearTimeout(espera);
  }, [lectura.estado, fin, cerrada]);
  return cerrada;
}

/** Al cerrarse la ronda, la anota en la liga (una vez por ronda; nunca en la vista previa). */
export function useAnotarLiga(cerrada: boolean, liga: Liga, widget: string | undefined, ronda: number, armar: () => DatosLiga | null): void {
  useEffect(() => {
    if (cerrada) mandarALiga(liga, widget, ronda, armar());
  }, [cerrada, ronda, liga.id, liga.semana, widget]); // eslint-disable-line react-hooks/exhaustive-deps
}

export interface LecturaLiga {
  tabla: FilaLiga[];
  /** ¿Ya respondió Supabase al menos una vez? */
  leido: boolean;
  error: string;
}

const SIN_LECTURA: LecturaLiga = { tabla: [], leido: false, error: '' };

/** Lee la tabla de la semana al arrancar y cada `cadaMs` (sin liga o sin Supabase, vacía). */
export function useTablaLiga(liga: Liga, cadaMs: number): LecturaLiga {
  const [lectura, setLectura] = useState<LecturaLiga>(SIN_LECTURA);
  useEffect(() => {
    setLectura(SIN_LECTURA);
    if (!liga.id || !nubeActiva()) return undefined;
    let vigente = true;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const leer = (): void => {
      leerTablaLiga(liga.id, liga.semana)
        .then((r) => { if (vigente) setLectura({ tabla: normalizarTabla(r), leido: true, error: '' }); })
        .catch((e: Error) => {
          if (!vigente) return;
          const error = /leer_tabla_liga/i.test(e.message) ? 'Falta ejecutar supabase/liga.sql en Supabase.' : `No se pudo leer la liga: ${e.message}`;
          console.warn(`[widget] ${error}`);
          // Se queda con lo último que leyó (un corte de red no borra la tabla).
          setLectura((antes) => ({ ...antes, error }));
        })
        .finally(() => { if (vigente) espera = setTimeout(leer, cadaMs); });
    };
    leer();
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [liga.id, liga.semana, cadaMs]);
  return lectura;
}

/** Cada cuánto miran las competencias quién va primera (para su insignia). */
export const LEER_LIDER_MS = 30000;

/** La líder de la semana ('' = nadie todavía o sin liga). */
export function useLiderLiga(liga: Liga): string {
  return liderDe(useTablaLiga(liga, LEER_LIDER_MS).tabla);
}
