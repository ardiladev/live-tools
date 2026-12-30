// =============================================================================
// widgets/mascotas/config.ts — Configuración y cuentas de "Mascotas de bailarinas" (mascotas.html)
//
// La genera el panel (src/panel/vistas/mascotas) y llega desde Supabase. Claves cortas (NO renombrar):
//   rg = id del widget "Registro de bailarinas" (de ahí salen los diamantes de siempre)
//   ud = diamantes para desbloquear la mascota · pe = diamantes de cada evolución
//   mo = 'to' todas a la vez · 'tu' por turnos (de a una) · sg = segundos de cada turno
//   ho = 1: no mostrar las que siguen en el huevo · nd = 0: sin las cifras de diamantes
//   s  = sonido al evolucionar (1/0)
//   b  = [{ i: id de la bailarina, n: su nombre, c: su color, nm: nombre de la mascota,
//          x: diamantes de antes del registro, a: aspecto (ver componentes/criatura/especies.ts) }]
//   est = estilo visual (lo aplica useWidget)
// =============================================================================

import { ESPECIES, nivelCriatura, normalizarAspecto, type Aspecto, type NivelCriatura } from '../../componentes/criatura/especies';
import type { TotalMascota } from '../../nucleo/nube';
import type { ConfigBase } from '../../tipos/widgets';

export const DESBLOQUEO = 100_000;
export const POR_EVOLUCION = 100_000;
export const MAX_MASCOTAS = 8;
export const SEGUNDOS_TURNO = 10;

export interface MascotaConfig {
  i?: string;
  n?: string;
  c?: string;
  nm?: string;
  x?: number;
  a?: Partial<Aspecto>;
}

export interface ConfigMascotas extends ConfigBase {
  rg?: string;
  ud?: number;
  pe?: number;
  mo?: 'to' | 'tu';
  sg?: number;
  ho?: number;
  nd?: number;
  s?: number;
  b?: MascotaConfig[];
}

export interface MascotaBailarina {
  id: string;
  bailarina: string;
  color: string;
  nombre: string;
  extra: number;
  aspecto: Aspecto;
}

export interface AjustesMascotas {
  registro: string;
  desbloqueo: number;
  porEvolucion: number;
  turnos: boolean;
  segundos: number;
  ocultarHuevos: boolean;
  cifras: boolean;
  sonido: boolean;
  mascotas: MascotaBailarina[];
}

const positivo = (v: unknown, si: number): number => (Number(v) >= 1 ? Math.round(Number(v)) : si);

export function normalizarMascotas(cfg: ConfigMascotas): AjustesMascotas {
  const vistas = new Set<string>();
  const mascotas: MascotaBailarina[] = [];
  for (const m of Array.isArray(cfg.b) ? cfg.b : []) {
    const id = String(m?.i ?? '').trim().slice(0, 40);
    if (!id || vistas.has(id) || mascotas.length >= MAX_MASCOTAS) continue;
    vistas.add(id);
    mascotas.push({
      id,
      bailarina: String(m.n || '').trim().slice(0, 24) || 'Bailarina',
      color: /^#[0-9a-f]{6}$/i.test(String(m.c)) ? String(m.c) : '#D4AF37',
      nombre: String(m.nm || '').trim().slice(0, 24),
      extra: Math.max(0, Number(m.x) || 0),
      aspecto: normalizarAspecto(m.a, ESPECIES[mascotas.length % ESPECIES.length]),
    });
  }
  return {
    registro: String(cfg.rg || '').trim(),
    desbloqueo: positivo(cfg.ud, DESBLOQUEO),
    porEvolucion: positivo(cfg.pe, POR_EVOLUCION),
    turnos: cfg.mo === 'tu',
    segundos: Math.min(120, Math.max(3, positivo(cfg.sg, SEGUNDOS_TURNO))),
    ocultarHuevos: cfg.ho === 1,
    cifras: cfg.nd !== 0,
    sonido: cfg.s !== 0,
    mascotas,
  };
}

/** Una mascota con lo que lleva su bailarina. */
export interface MascotaViva extends MascotaBailarina {
  diamantes: number;
  nivel: NivelCriatura;
}

/** Lo leído de Supabase (id → diamantes), a salvo de datos raros. */
export const totalesDe = (filas: TotalMascota[] | null | undefined): Record<string, number> =>
  Object.fromEntries((Array.isArray(filas) ? filas : []).map((f) => [String(f?.b ?? ''), Math.max(0, Number(f?.m) || 0)]));

export function armarMascotas(cfg: AjustesMascotas, totales: Record<string, number>): MascotaViva[] {
  return cfg.mascotas
    .map((m) => {
      const diamantes = (totales[m.id] || 0) + m.extra;
      return { ...m, diamantes, nivel: nivelCriatura(diamantes, cfg.desbloqueo, cfg.porEvolucion) };
    })
    .filter((m) => !cfg.ocultarHuevos || m.nivel.nivel > 0);
}

/** Vista previa sin datos de verdad: cada una en una forma distinta (la primera, por evolucionar). */
export function totalesDeEjemplo(cfg: AjustesMascotas): Record<string, number> {
  const pasos = [1.8, -0.35, 4.3, 0.4, 3.5, 2.2, 6.6, -0.7];
  return Object.fromEntries(cfg.mascotas.map((m, i) => {
    const k = pasos[i % pasos.length]!;
    return [m.id, Math.round(k < 0 ? cfg.desbloqueo * (1 + k) : cfg.desbloqueo + cfg.porEvolucion * k)];
  }));
}
