// =============================================================================
// widgets/zukaa/config.ts — Configuración del widget «Zukaa» (zukaa.html, 1080 × 1920)
//
// La genera el panel (src/panel/vistas/zukaa/config.ts). Claves cortas (NO renombrar):
//   ti = título · vi = lo que se ve: 'pk' (batalla) | 'solo' (rotación) | 'tabla' (clasificación)
//   at = 1: al terminar la batalla o la rotación, pasa sola a la clasificación
//   b  = bailarinas [{ i: id, n: nombre, c: color, nu: número de la semana, f: foto }] (2 a 8)
//   t, ro = reloj y ronda de la batalla PK (al cambiar `ro`, sus puntos vuelven a 0)
//   so = rotación en solitario { o, i, t, d, p, au } (ver src/nucleo/turnos.ts) más
//        ro: al cambiar, los puntos y votos de la rotación vuelven a 0
//   pv = puntos que vale un voto · no = la noche (al cambiar, la clasificación vuelve a 0)
//   tf = 1: la clasificación muestra también a quienes más apoyan
//   fu, lx, hf = qué suma y Hora feliz (nucleo/conteo.ts) · pr = precios del Buscador · s = sonido
//   co, cs, rc = al terminar la batalla (nucleo/final.ts) · lg, sm = liga (nucleo/liga.ts)
// =============================================================================

import type { ConfigConteo } from '../../nucleo/conteo';
import type { ConfigFinal } from '../../nucleo/final';
import { normalizarFotos } from '../../nucleo/fotos';
import type { ConfigLiga } from '../../nucleo/liga';
import { normalizarNumeros } from '../../nucleo/numeros';
import type { RotacionConfig } from '../../nucleo/turnos';
import type { RelojRonda } from '../../tipos/reloj';
import type { ConfigBase } from '../../tipos/widgets';

export const VISTAS_ZUKAA = ['pk', 'solo', 'tabla'] as const;
export type VistaZukaa = (typeof VISTAS_ZUKAA)[number];

export const MAX_ZUKAA = 8;
export const PUNTOS_VOTO = 5;
const COLORES = ['#E8508A', '#3FA9E8', '#D4AF37', '#8FB9A8', '#B388FF', '#FF8A65', '#4FC3F7', '#81C784'];

export interface BailarinaConfigZukaa {
  i?: string;
  n?: string;
  c?: string;
  nu?: number;
  f?: string;
}

export interface ConfigZukaa extends ConfigBase, ConfigConteo, ConfigFinal, ConfigLiga {
  ti?: string;
  vi?: string;
  at?: number;
  b?: BailarinaConfigZukaa[];
  t?: RelojRonda;
  ro?: number;
  so?: RotacionConfig & { ro?: number };
  pv?: number;
  no?: number;
  tf?: number;
  pr?: Record<string, number>;
  s?: number;
}

export interface BailarinaZukaa {
  id: string;
  nombre: string;
  color: string;
  numeros: number[];
  fotos: string[];
}

export function normalizarBailarinas(b: unknown): BailarinaZukaa[] {
  if (!Array.isArray(b)) return [];
  const vistas = new Set<string>();
  const lista: BailarinaZukaa[] = [];
  for (const x of b as (BailarinaConfigZukaa | null)[]) {
    const id = String(x?.i ?? '').trim().slice(0, 40);
    if (!id || vistas.has(id) || lista.length >= MAX_ZUKAA) continue;
    vistas.add(id);
    lista.push({
      id,
      nombre: String(x?.n || 'Bailarina').slice(0, 24),
      color: /^#[0-9a-f]{6}$/i.test(String(x?.c)) ? String(x?.c) : (COLORES[lista.length] ?? '#D4AF37'),
      numeros: normalizarNumeros([x?.nu]),
      fotos: normalizarFotos(x?.f ? [x.f] : []),
    });
  }
  return lista;
}

export const vistaDe = (vi: unknown): VistaZukaa =>
  ((VISTAS_ZUKAA as readonly unknown[]).includes(vi) ? (vi as VistaZukaa) : 'pk');
