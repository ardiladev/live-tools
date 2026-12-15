// =============================================================================
// widgets/carrera/config.ts — Configuración del widget "Carrera de regalos" (carrera.html)
//
// La genera el panel (src/panel/vistas/carrera/config.ts) y llega en #c=… o, con cambios en
// vivo, desde Supabase. Claves cortas (NO renombrar: hay URLs pegadas en OBS):
//   ti = título sobre el reloj
//   j  = integrantes [{ i: id, n: nombre, c: color, g: id del regalo, gn: nombre del regalo,
//                       v: monedas por regalo (si TikTok no manda el precio), m: meta, img: imagen,
//                       f: id de la foto de su bailarina (ver src/nucleo/fotos.ts) }]
//   t  = reloj { e, d, fin, r } (ver src/nucleo/reloj.ts) · ro = ronda (al cambiar, puntos a 0)
//   sr = solo cuenta con el reloj en marcha (1/0) · s = sonido (1/0)
//   est = estilo visual (lo aplica useWidget)
//   lg, sm = LIGA DE LA SEMANA (2026-12-14, ver src/nucleo/liga.ts): al terminar cada ronda se anota
//        quién ganó · bi = ids de las bailarinas de cada integrante (para la liga y la coronita de la líder)
//   nm = 1: MODO NÚMERO (2026-12-14, ver src/nucleo/numeros.ts): cada integrante lleva el número de
//        su bailarina (`nu`); quien lo escribe en el chat con la ronda en curso queda con ella y
//        CUALQUIER regalo suyo le suma (el regalo del integrante ya no cuenta por sí solo).
//        pr = precios del Buscador { giftId: monedas }, para los regalos que llegan sin precio.
// =============================================================================

import { normalizarFotos } from '../../nucleo/fotos';
import { normalizarIdsBailarinas, type ConfigLiga } from '../../nucleo/liga';
import { normalizarNumeros } from '../../nucleo/numeros';
import { normalizarTexto } from '../../nucleo/juego';
import type { RelojRonda } from '../../tipos/reloj';
import type { ConfigBase } from '../../tipos/widgets';

export const MAX_INTEGRANTES = 6;

/** Un integrante tal como viaja en la configuración. */
export interface IntegranteConfigCarrera {
  i?: string;
  n?: string;
  c?: string;
  g?: string | number;
  gn?: string;
  v?: number;
  m?: number;
  img?: string;
  f?: string[];
  nu?: number[];
  /** Ids de sus bailarinas (Liga de la semana). */
  bi?: string[];
}

export interface ConfigCarrera extends ConfigBase, ConfigLiga {
  ti?: string;
  j?: IntegranteConfigCarrera[];
  t?: RelojRonda;
  ro?: number;
  sr?: number;
  s?: number;
  nm?: number;
  pr?: Record<string, number>;
}

/** Un integrante ya normalizado (lo que usa el motor). */
export interface IntegranteCarrera {
  id: string;
  nombre: string;
  color: string;
  giftId: string;
  /** Nombre del regalo, normalizado (para buscar por nombre si el ID no coincide). */
  regalo: string;
  /** Monedas por regalo si TikTok no manda el precio. */
  valor: number;
  meta: number;
  imagen: string;
  /** Ids de las fotos de su bailarina ([] = sin foto: se ve la imagen del regalo). */
  fotos: string[];
  /** Modo número: el número de su bailarina ([] = nadie puede unirse a este integrante). */
  numeros: number[];
  /** Ids de sus bailarinas (Liga de la semana; [] = ninguna). */
  bailarinas: string[];
}

export function normalizarIntegrante(j: IntegranteConfigCarrera | undefined, i: number): IntegranteCarrera {
  return {
    id: String(j?.i || `j${i}`),
    nombre: String(j?.n || `Integrante ${i + 1}`).slice(0, 24),
    color: /^#[0-9a-f]{6}$/i.test(String(j?.c)) ? String(j?.c) : '#D4AF37',
    giftId: String(j?.g ?? '').trim(),
    regalo: normalizarTexto(j?.gn),
    valor: Math.max(0, Number(j?.v) || 0),
    meta: Math.max(1, Number(j?.m) || 1000),
    imagen: String(j?.img || ''),
    fotos: normalizarFotos(j?.f),
    numeros: normalizarNumeros(j?.nu),
    bailarinas: normalizarIdsBailarinas(j?.bi),
  };
}
