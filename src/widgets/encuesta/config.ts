// =============================================================================
// widgets/encuesta/config.ts — Configuración del widget "Encuesta, trivia y sorteo" (encuesta.html)
//
// Un mismo widget con tres modos (fase 5, 2026-11-24), todos con el chat:
//   - Encuesta: una pregunta con opciones A, B, C…; el chat vota escribiendo la letra (o el
//     número, o la opción) y las barras crecen en vivo. Opcional: los regalos suman votos.
//   - Trivia: igual, pero con una respuesta correcta; al terminar se revela y se ve quién acertó
//     primero.
//   - Sorteo: quien escribe la palabra clave (o envía un regalo) entra al sorteo; «Sortear» del
//     panel elige al ganador con una animación. Opcional: los regalos dan boletos extra.
// La genera el panel (src/panel/vistas/encuesta). Claves cortas:
//   mo = 'en' encuesta · 'tr' trivia · 'so' sorteo   ·   ro = ronda (al cambiar, todo a 0)
//   ti = título · s = sonido (1/0) · pr = precios del Buscador { giftId: monedas }
//   Encuesta y trivia: t = reloj { e, d, fin, r } (los votos cuentan con el reloj en marcha)
//        pq = pregunta · op = opciones (2 a 6) · ok = índice de la correcta (trivia)
//        cv = 1: se puede cambiar el voto (encuesta) · vr = monedas por voto extra (0 = no)
//   Sorteo: ab = 1: inscripciones abiertas · pc = palabra clave ('' = no por chat)
//        pg = regalo para entrar ('' = no · '*' = cualquiera · o su id) · tb = monedas por boleto
//        extra (0 = no) · sr = «Sortear» (cada valor nuevo es un sorteo)
// =============================================================================

import type { RelojRonda } from '../../tipos/reloj';
import type { ConfigBase } from '../../tipos/widgets';

export type ModoEncuesta = 'encuesta' | 'trivia' | 'sorteo';

export interface ConfigEncuesta extends ConfigBase {
  mo?: 'en' | 'tr' | 'so';
  ro?: number;
  ti?: string;
  s?: number;
  pr?: Record<string, number>;
  t?: RelojRonda;
  pq?: string;
  op?: string[];
  ok?: number;
  cv?: number;
  vr?: number;
  ab?: number;
  pc?: string;
  pg?: string;
  tb?: number;
  sr?: number;
}

export const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export const MAX_OPCIONES = LETRAS.length;

export interface AjustesEncuestaWidget {
  modo: ModoEncuesta;
  ronda: number;
  titulo: string;
  sonido: boolean;
  precios: Record<string, number>;
  reloj: RelojRonda;
  pregunta: string;
  opciones: string[];
  correcta: number;
  cambiarVoto: boolean;
  monedasPorVoto: number;
  abierto: boolean;
  palabra: string;
  regalo: string;
  monedasPorBoleto: number;
  sortear: number;
}

export function normalizarEncuesta(cfg: ConfigEncuesta): AjustesEncuestaWidget {
  const opciones = (Array.isArray(cfg.op) ? cfg.op : []).map((o) => String(o ?? '').trim().slice(0, 60)).filter(Boolean).slice(0, MAX_OPCIONES);
  const modo: ModoEncuesta = cfg.mo === 'tr' ? 'trivia' : cfg.mo === 'so' ? 'sorteo' : 'encuesta';
  const correcta = Math.round(Number(cfg.ok));
  return {
    modo,
    ronda: Number(cfg.ro) || 0,
    titulo: String(cfg.ti ?? '').trim().slice(0, 40),
    sonido: cfg.s !== 0,
    precios: cfg.pr && typeof cfg.pr === 'object' ? cfg.pr : {},
    reloj: cfg.t && typeof cfg.t === 'object' ? cfg.t : { e: 'listo', d: 60 },
    pregunta: String(cfg.pq ?? '').trim().slice(0, 120),
    opciones,
    correcta: Number.isFinite(correcta) && correcta >= 0 && correcta < opciones.length ? correcta : -1,
    cambiarVoto: cfg.cv !== 0,
    monedasPorVoto: Math.max(0, Number(cfg.vr) || 0),
    abierto: cfg.ab !== 0,
    palabra: String(cfg.pc ?? '').trim().slice(0, 30),
    regalo: String(cfg.pg ?? '').trim(),
    monedasPorBoleto: Math.max(0, Number(cfg.tb) || 0),
    sortear: Number(cfg.sr) || 0,
  };
}
