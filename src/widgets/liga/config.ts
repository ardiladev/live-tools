// =============================================================================
// widgets/liga/config.ts — Configuración del widget "Liga de la semana" (liga.html)
//
// La genera el panel (src/panel/vistas/liga) y llega desde Supabase. Claves cortas:
//   ti = título · sn = número de la semana · lg = id de la liga (el mismo `w` de este widget; va
//   también en la config para que la vista previa lea la tabla) · sm = la semana (ms)
//   bl = las bailarinas [{ i: id, n: nombre, c: color, f: ids de sus fotos }]
//   mx = cuántas se muestran (3 a 12) · mo = 0: sin las monedas
//   ca = la campeona de la semana que se cerró { n, c, f, v: victorias, m: monedas, s: semana }
//   ch = hasta qué hora (ms) se muestra el cartel de la campeona (0 = no se muestra)
//   est = estilo visual (lo aplica useWidget)
// Las victorias NO vienen en la config: el widget lee la tabla de Supabase (leer_tabla_liga)
// cada pocos segundos. Las reglas de la liga están en src/nucleo/liga.ts.
// =============================================================================

import { normalizarFotos } from '../../nucleo/fotos';
import type { ConfigLiga } from '../../nucleo/liga';
import type { ConfigBase } from '../../tipos/widgets';

export interface BailarinaConfig {
  i?: string;
  n?: string;
  c?: string;
  f?: string[];
}

export interface CampeonaConfig {
  n?: string;
  c?: string;
  f?: string[];
  v?: number;
  m?: number;
  s?: number;
}

export interface ConfigWidgetLiga extends ConfigBase, ConfigLiga {
  ti?: string;
  sn?: number;
  bl?: BailarinaConfig[];
  mx?: number;
  mo?: number;
  ca?: CampeonaConfig | null;
  ch?: number;
}

export interface BailarinaLiga {
  id: string;
  nombre: string;
  color: string;
  fotos: string[];
}

export interface Campeona {
  nombre: string;
  color: string;
  fotos: string[];
  victorias: number;
  monedas: number;
  semana: number;
}

export interface AjustesLiga {
  titulo: string;
  semana: number;
  bailarinas: BailarinaLiga[];
  maximo: number;
  monedas: boolean;
  campeona: Campeona | null;
  cartelHasta: number;
}

export const MIN_FILAS = 3;
export const MAX_FILAS = 12;
const COLOR = /^#[0-9a-f]{6}$/i;

const color = (c: unknown): string => (COLOR.test(String(c)) ? String(c) : '#D4AF37');

export function normalizarAjustes(c: ConfigWidgetLiga): AjustesLiga {
  const bailarinas = (Array.isArray(c.bl) ? c.bl : []).slice(0, 60)
    .filter((b) => b && typeof b.i === 'string' && b.i)
    .map((b) => ({ id: String(b.i), nombre: String(b.n || 'Bailarina').slice(0, 24), color: color(b.c), fotos: normalizarFotos(b.f) }));
  const ca = c.ca && typeof c.ca === 'object' && c.ca.n ? c.ca : null;
  return {
    titulo: String(c.ti ?? '').slice(0, 40),
    semana: Math.max(0, Math.round(Number(c.sn) || 0)),
    bailarinas,
    maximo: Math.min(MAX_FILAS, Math.max(MIN_FILAS, Math.round(Number(c.mx) || 8))),
    monedas: c.mo !== 0,
    campeona: ca ? {
      nombre: String(ca.n).slice(0, 24),
      color: color(ca.c),
      fotos: normalizarFotos(ca.f),
      victorias: Math.max(0, Math.round(Number(ca.v) || 0)),
      monedas: Math.max(0, Number(ca.m) || 0),
      semana: Math.max(0, Math.round(Number(ca.s) || 0)),
    } : null,
    cartelHasta: Math.max(0, Number(c.ch) || 0),
  };
}
