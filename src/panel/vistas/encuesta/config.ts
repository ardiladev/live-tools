// =============================================================================
// vistas/encuesta/config.ts — Ajustes de la Encuesta, la Trivia y el Sorteo y configuración de su widget
//
// Tres vistas (#/encuesta, #/trivia y #/sorteo; separadas el 2026-11-29) con el mismo widget
// encuesta.html: el modo sale del id de la vista. Se registran en sincronizar AL CARGAR; config() es PURA. La encuesta y la trivia comparten la
// pregunta y las opciones (la trivia, además, cuál es la correcta) y el reloj de la votación; el
// sorteo, sus inscripciones y la orden «Sortear». Claves en src/widgets/encuesta/config.ts.
// =============================================================================

import type { EstadoPanel } from '../../../tipos/panel';
import type { RelojRonda } from '../../../tipos/reloj';
import { MAX_OPCIONES, type ConfigEncuesta, type ModoEncuesta } from '../../../widgets/encuesta/config';
import { ajustesDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { acotarDuracion, textoLimpio } from '../../utiles/piezas';
import { preciosDelCatalogo } from '../bailarinas/config';

export const ID = 'encuesta';
/** Cada vista es un modo del widget. */
export type IdEncuesta = ModoEncuesta;
export const IDS_ENCUESTA: readonly IdEncuesta[] = ['encuesta', 'trivia', 'sorteo'];

export type AjustesEncuesta = {
  titulo: string;
  sonido: boolean;
  /** Cambia al empezar otra votación u otro sorteo: el widget pone todo en 0. */
  ronda: number;
  /** Segundos de la votación. */
  duracion: number;
  reloj: RelojRonda;
  pregunta: string;
  opciones: string[];
  /** Trivia: índice de la respuesta correcta. */
  correcta: number;
  cambiarVoto: boolean;
  /** Encuesta: monedas en regalos por cada voto extra (0 = los regalos no votan). */
  monedasPorVoto: number;
  /** Sorteo. */
  abierto: boolean;
  palabra: string;
  /** '' = no se entra con regalos · '*' = cualquier regalo · o el id de un regalo. */
  regalo: string;
  monedasPorBoleto: number;
  /** «Sortear» (hora en que se pulsó; 0 = nunca). */
  sortear: number;
};

export const POR_DEFECTO: AjustesEncuesta = {
  titulo: '',
  sonido: true,
  ronda: 0,
  duracion: 60,
  reloj: { e: 'listo', fin: 0, r: 0 },
  pregunta: '¿Qué bailamos ahora?',
  opciones: ['Salsa', 'Bachata', 'Reggaetón'],
  correcta: 0,
  cambiarVoto: true,
  monedasPorVoto: 0,
  abierto: true,
  palabra: '!sorteo',
  regalo: '',
  monedasPorBoleto: 0,
  sortear: 0,
};

/** Los ajustes de fábrica de cada vista (la trivia empieza con una pregunta de ejemplo). */
export const POR_DEFECTO_DE: Record<IdEncuesta, AjustesEncuesta> = {
  encuesta: POR_DEFECTO,
  trivia: { ...POR_DEFECTO, pregunta: '¿De qué país es la bachata?', opciones: ['República Dominicana', 'Cuba', 'Colombia'], correcta: 0 },
  sorteo: POR_DEFECTO,
};

export const duracionDe = (a: AjustesEncuesta): number => acotarDuracion(a.duracion, POR_DEFECTO.duracion);
export const opcionesValidas = (a: AjustesEncuesta): string[] => a.opciones.map((o) => textoLimpio(o).slice(0, 60)).filter(Boolean).slice(0, MAX_OPCIONES);

export function configEncuesta(estado: EstadoPanel, modo: IdEncuesta = ID): ConfigEncuesta {
  const cfg = ajustesDe(estado, modo, POR_DEFECTO_DE[modo]);
  const comun = { ro: cfg.ronda, ti: textoLimpio(cfg.titulo).slice(0, 40), s: cfg.sonido ? 1 : 0 };
  if (modo === 'sorteo') {
    const regalo = textoLimpio(cfg.regalo);
    const tb = Math.max(0, Math.round(Number(cfg.monedasPorBoleto) || 0));
    return {
      mo: 'so', ...comun,
      ab: cfg.abierto ? 1 : 0, pc: textoLimpio(cfg.palabra).slice(0, 30), pg: regalo, tb, sr: cfg.sortear,
      ...(tb > 0 || (regalo && regalo !== '*') ? { pr: preciosDelCatalogo(estado) } : {}),
    };
  }
  const opciones = opcionesValidas(cfg);
  const vr = modo === 'encuesta' ? Math.max(0, Math.round(Number(cfg.monedasPorVoto) || 0)) : 0;
  return {
    mo: modo === 'trivia' ? 'tr' : 'en', ...comun,
    t: { ...cfg.reloj, d: duracionDe(cfg) },
    pq: textoLimpio(cfg.pregunta).slice(0, 120),
    op: opciones,
    ...(modo === 'trivia' ? { ok: Math.min(opciones.length - 1, Math.max(0, Number(cfg.correcta) || 0)) } : { cv: cfg.cambiarVoto ? 1 : 0 }),
    ...(vr ? { vr, pr: preciosDelCatalogo(estado) } : {}),
  };
}

export function validarEncuesta(estado: EstadoPanel, modo: IdEncuesta = ID): string {
  const cfg = ajustesDe(estado, modo, POR_DEFECTO_DE[modo]);
  if (modo === 'sorteo') return textoLimpio(cfg.palabra) || textoLimpio(cfg.regalo) ? '' : 'El sorteo necesita una palabra clave o un regalo para entrar.';
  return opcionesValidas(cfg).length >= 2 ? '' : 'Escribe por lo menos dos opciones.';
}

for (const id of IDS_ENCUESTA) {
  registrar(id, { config: (estado) => configEncuesta(estado, id), validar: (estado) => validarEncuesta(estado, id) });
}
