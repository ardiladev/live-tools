// =============================================================================
// widgets/acciones/reglas.ts — Qué reglas dispara cada evento (puro: sin React ni DOM)
//
//   - Regalo: por id; si NINGUNA regla tiene ese id, por el nombre que manda TikTok (buscar también
//     por nombre siempre dispararía dos regalos distintos que se llaman igual).
//   - Comando: el mensaje del chat empieza por él, como palabra completa y sin importar mayúsculas
//     ni tildes («!baile ya» dispara !baile; «!bailen» no).
// Secciones: 1. Normalizar · 2. Buscar · 3. Texto
// =============================================================================

import { normalizarTexto, urlSegura } from '../../nucleo/juego';
import type { EventoLive } from '../../tipos/eventos';
import type { ConfigAcciones } from './config';

export const MAX_REGLAS = 30;
export const DURACION_MIN_S = 2;
export const DURACION_MAX_S = 20;
export const DESCANSO_MAX_S = 3600;

/** Los sonidos que se pueden elegir (sintetizados, ver motor.ts). */
export const SONIDOS = { campana: 'Campana', fanfarria: 'Fanfarria', moneda: 'Moneda', tambor: 'Tambor' } as const;
export type Sonido = keyof typeof SONIDOS;
export const esSonido = (s: unknown): s is Sonido => typeof s === 'string' && Object.hasOwn(SONIDOS, s);

export interface Regla {
  id: string;
  tipo: 'regalo' | 'comando';
  giftId: string;
  /** Nombre del regalo, normalizado. */
  regalo: string;
  imagenRegalo: string;
  minimo: number;
  /** Comando, normalizado. */
  comando: string;
  texto: string;
  imagen: string;
  confeti: boolean;
  sonido: Sonido | '';
  reto: string;
  duracionMs: number;
  descansoMs: number;
}


// -----------------------------------------------------------------------------
// 1. Normalizar
// -----------------------------------------------------------------------------

/** Minúsculas, sin tildes y con un solo espacio entre palabras. */
export const normalizarComando = (texto: unknown): string =>
  normalizarTexto(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');

const entre = (n: unknown, min: number, max: number, siFalta: number): number => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : siFalta;
};

/** ¿La regla hace algo? (sin ninguna acción no sirve). */
const haceAlgo = (r: Regla): boolean => Boolean(r.texto || r.imagen || r.confeti || r.sonido || r.reto);

/** Las reglas válidas de una configuración. */
export function normalizarReglas(rg: ConfigAcciones['rg']): Regla[] {
  return (Array.isArray(rg) ? rg : []).slice(0, MAX_REGLAS).map((r, i): Regla => ({
    id: String(r?.i || i),
    tipo: r?.t === 'c' ? 'comando' : 'regalo',
    giftId: String(r?.g ?? '').trim(),
    regalo: normalizarTexto(r?.gn),
    imagenRegalo: urlSegura(r?.gi),
    minimo: Math.round(entre(r?.n, 1, 99999, 1)),
    comando: normalizarComando(r?.c),
    texto: String(r?.x ?? '').trim().slice(0, 140),
    imagen: urlSegura(r?.im),
    confeti: r?.cf === 1,
    sonido: esSonido(r?.s) ? r.s : '',
    reto: String(r?.rt ?? '').trim().slice(0, 120),
    duracionMs: entre(r?.d, DURACION_MIN_S, DURACION_MAX_S, 5) * 1000,
    descansoMs: entre(r?.e, 0, DESCANSO_MAX_S, 0) * 1000,
  })).filter((r) => haceAlgo(r) && (r.tipo === 'comando' ? r.comando : r.giftId || r.regalo));
}


// -----------------------------------------------------------------------------
// 2. Buscar
// -----------------------------------------------------------------------------

/** Las reglas que dispara un evento, en su orden (sin mirar el descanso). */
export function reglasPara(reglas: readonly Regla[], evento: EventoLive): Regla[] {
  if (evento.tipo === 'chat') {
    const texto = normalizarComando(evento.texto);
    return reglas.filter((r) => r.tipo === 'comando' && (texto === r.comando || texto.startsWith(`${r.comando} `)));
  }
  if (evento.tipo !== 'regalo') return [];
  const deRegalo = reglas.filter((r) => r.tipo === 'regalo');
  const id = String(evento.giftId ?? '');
  const nombre = normalizarTexto(evento.nombre);
  const porId = deRegalo.filter((r) => r.giftId && r.giftId === id);
  const candidatas = porId.length ? porId : deRegalo.filter((r) => nombre && r.regalo === nombre);
  return candidatas.filter((r) => Math.max(1, Number(evento.cantidad) || 1) >= r.minimo);
}


// -----------------------------------------------------------------------------
// 3. Texto
// -----------------------------------------------------------------------------

/** El mensaje con {usuario}, {regalo} y {cantidad} ya puestos. */
export function completarTexto(texto: string, evento: EventoLive): string {
  const datos: Record<string, string> = {
    usuario: 'usuario' in evento ? evento.usuario || 'Alguien' : 'Alguien',
    regalo: evento.tipo === 'regalo' ? evento.nombre || 'un regalo' : '',
    cantidad: evento.tipo === 'regalo' ? String(Math.max(1, Number(evento.cantidad) || 1)) : '',
  };
  return texto.replace(/\{(usuario|regalo|cantidad)\}/gi, (_, clave: string) => datos[clave.toLowerCase()] ?? '').replace(/\s+/g, ' ').trim();
}
