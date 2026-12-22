// =============================================================================
// widgets/activador/config.ts — Configuración del widget "Activador" (marcador.html; antes "Marcador")
//
// Claves cortas (NO renombrar):
//   ti = título junto al reloj
//   j  = integrantes [{ i: id, n: nombre, c: color (vacío = acento del estilo), g: id del regalo,
//                       gn: nombre del regalo, v: monedas por regalo, img: imagen,
//                       f: id de la foto de su bailarina (ver src/nucleo/fotos.ts) }]
//   t  = reloj { e, d, fin, r } · ro = ronda (al cambiar, puntos a 0)
//   sr = solo cuenta con el reloj en marcha (1 = sí; por defecto también suma antes de empezar y
//        en pausa; con el tiempo terminado nunca suma) · s = sonido (1/0)
//   ta = segundos que queda ACTIVA una integrante cuando llega su regalo (1 a 3600; sin `ta` =
//        el marcador de siempre, sin activación) · ps = 0 oculta el puntaje (por defecto se ve)
//   tm = segundos activa POR MONEDA (p. ej. 0.5: un regalo de 10 monedas = 5 s, un combo de 20
//        rosas = 10 s). Con `tm` el tiempo depende de lo que vale el regalo y se SUMA al que le
//        quedaba; sin `tm`, cada regalo la deja `ta` segundos (y `ta` sigue llegando por si acaso)
//   cq = 1: quien la activa con su regalo queda con ella, y CUALQUIER otro regalo suyo también le
//        suma (puntos y tiempo) hasta que active a otra · pr = precios del Buscador { giftId:
//        monedas }, para esos otros regalos cuando TikTok no manda el precio (si no está, vale 1)
//   ut = 1: UNA A LA VEZ (2026-11-29): solo una encendida; los regalos de las demás las ponen en
//        fila con su tiempo guardado y, cuando se apaga la encendida, sale la siguiente de la fila
//        (sin `ut`, todas a la vez, como siempre)
//   oi = opacidad de las inactivas (0.1 a 1; sin `oi` = 0.45) · gi = 0: las inactivas sin gris
//   lg, sm = LIGA DE LA SEMANA (2026-12-14, ver src/nucleo/liga.ts): al terminar cada ronda se anota
//        quién ganó · bi = ids de las bailarinas de cada integrante (para la liga y la coronita de la líder)
//   nm = 1: MODO NÚMERO (2026-12-14, ver src/nucleo/numeros.ts): cada integrante lleva el número de
//        su bailarina (`nu`); quien lo escribe en el chat con la ronda en curso queda con ella y
//        CUALQUIER regalo suyo la enciende y le suma (como `cq`, pero sin activador: el regalo de
//        la integrante ya no une a nadie). Se olvida con la ronda nueva.
// =============================================================================

import { normalizarFotos } from '../../nucleo/fotos';
import { normalizarIdsBailarinas, type ConfigLiga } from '../../nucleo/liga';
import { normalizarNumeros } from '../../nucleo/numeros';
import { normalizarTexto } from '../../nucleo/juego';
import type { RelojRonda } from '../../tipos/reloj';
import type { ConfigBase } from '../../tipos/widgets';

export const MAX_INTEGRANTES = 6;

export interface IntegranteConfigActivador {
  i?: string;
  n?: string;
  c?: string;
  g?: string | number;
  gn?: string;
  v?: number;
  img?: string;
  f?: string[];
  nu?: number[];
  /** Ids de sus bailarinas (Liga de la semana). */
  bi?: string[];
}

export interface ConfigActivador extends ConfigBase, ConfigLiga {
  ti?: string;
  j?: IntegranteConfigActivador[];
  t?: RelojRonda;
  ro?: number;
  sr?: number;
  s?: number;
  ta?: number;
  ps?: number;
  tm?: number;
  cq?: number;
  pr?: Record<string, number>;
  ut?: number;
  oi?: number;
  gi?: number;
  nm?: number;
}

export const OPACIDAD_INACTIVA = 0.45;

/** Opacidad de las inactivas (entre 0.1 y 1; sin `oi`, la de siempre). */
export function opacidadInactiva(cfg: Pick<ConfigActivador, 'oi'>): number {
  const n = Number(cfg.oi);
  return Number.isFinite(n) && n > 0 ? Math.min(1, Math.max(0.1, Math.round(n * 100) / 100)) : OPACIDAD_INACTIVA;
}

export const MAX_SEGUNDOS_ACTIVA = 3600;

/** Segundos de activación de la config (0 = sin activación: el marcador de siempre). */
export function segundosActiva(cfg: Pick<ConfigActivador, 'ta'>): number {
  const n = Math.round(Number(cfg.ta) || 0);
  return n > 0 ? Math.min(MAX_SEGUNDOS_ACTIVA, n) : 0;
}

export const MAX_SEGUNDOS_POR_MONEDA = 600;

/** Segundos de activación por moneda (0 = tiempo fijo `ta`). Hasta milésimas de segundo. */
export function segundosPorMoneda(cfg: Pick<ConfigActivador, 'tm'>): number {
  const n = Math.round((Number(cfg.tm) || 0) * 1000) / 1000;
  return n > 0 ? Math.min(MAX_SEGUNDOS_POR_MONEDA, n) : 0;
}

export interface IntegranteActivador {
  id: string;
  nombre: string;
  /** '' = sin color propio (la tarjeta usa el acento del estilo). */
  color: string;
  giftId: string;
  regalo: string;
  valor: number;
  imagen: string;
  /** Ids de las fotos de su bailarina ([] = sin foto: se ve la imagen del regalo). */
  fotos: string[];
  /** Modo número: el número de su bailarina ([] = nadie puede unirse a esta integrante). */
  numeros: number[];
  /** Ids de sus bailarinas (Liga de la semana; [] = ninguna). */
  bailarinas: string[];
}

export function normalizarIntegrante(j: IntegranteConfigActivador | undefined, i: number): IntegranteActivador {
  return {
    id: String(j?.i || `j${i}`),
    nombre: String(j?.n || `Integrante ${i + 1}`).slice(0, 24),
    color: /^#[0-9a-f]{6}$/i.test(String(j?.c)) ? String(j?.c) : '',
    giftId: String(j?.g ?? '').trim(),
    regalo: normalizarTexto(j?.gn),
    valor: Math.max(0, Number(j?.v) || 0),
    imagen: String(j?.img || ''),
    fotos: normalizarFotos(j?.f),
    numeros: normalizarNumeros(j?.nu),
    bailarinas: normalizarIdsBailarinas(j?.bi),
  };
}
