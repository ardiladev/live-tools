// =============================================================================
// widgets/alertas/reglasLluvia.ts — «Lluvia de regalos» de las Alertas (fase 5, sin React)
//
// Cuando llega un regalo grande (desde `m` monedas), caen confeti y monedas a pantalla completa
// del color de la bailarina a la que va, con el nombre de quien lo envió. A quién va: a la última
// bailarina cuyo NÚMERO escribió esa persona en el chat (desde el 2026-12-14, como en las
// competencias; contado aquí mientras la fuente está abierta); si no, a nadie (oro). Las URLs
// viejas pueden traer además el activador `g` de cada una: ese regalo la elige. Independiente de
// qué eventos alertan las placas. Configuración (clave `ll`, solo si está encendida): { m: monedas
// mínimas, d: segundos, b: [{ nu: número, c: color, n: nombre, g?: activador viejo }] } y `pr`.
// Secciones: 1. Configuración · 2. Detector · 3. Piezas (lo que cae)
// =============================================================================

import { equipoPorNumero, normalizarNumeros } from '../../nucleo/numeros';
import type { EventoChat, EventoRegalo } from '../../tipos/eventos';

export const COLOR_LLUVIA = '#D4AF37';
export const MAX_PERSONAS_LLUVIA = 3000;


// -----------------------------------------------------------------------------
// 1. Configuración
// -----------------------------------------------------------------------------

export interface ConfigLluvia {
  m?: number;
  d?: number;
  b?: { g?: string; nu?: number; c?: string; n?: string }[];
}

export interface AjustesLluvia {
  minimo: number;
  duracionMs: number;
  bailarinas: { giftId: string; numeros: number[]; color: string; nombre: string }[];
}

export function normalizarLluvia(ll: ConfigLluvia | undefined): AjustesLluvia | null {
  if (!ll || typeof ll !== 'object') return null;
  return {
    minimo: Math.max(1, Number(ll.m) || 500),
    duracionMs: Math.min(15, Math.max(3, Number(ll.d) || 6)) * 1000,
    bailarinas: (Array.isArray(ll.b) ? ll.b : []).map((b) => ({
      giftId: String(b?.g ?? '').trim(),
      numeros: normalizarNumeros([b?.nu]),
      color: /^#[0-9a-f]{6}$/i.test(String(b?.c)) ? String(b?.c) : COLOR_LLUVIA,
      nombre: String(b?.n ?? '').trim().slice(0, 24),
    })).filter((b) => b.nombre).slice(0, 20),
  };
}


// -----------------------------------------------------------------------------
// 2. Detector: ¿este regalo trae lluvia? ¿para quién?
// -----------------------------------------------------------------------------

export interface Lluvia {
  /** Cambia con cada lluvia (reinicia las animaciones). */
  clave: number;
  usuario: string;
  monedas: number;
  color: string;
  /** La bailarina a la que va ('' = a nadie). */
  bailarina: string;
}

export function crearDetectorLluvia() {
  const activaciones = new Map<string, number>(); // persona → índice de su bailarina
  let siguiente = 1;
  const persona = (ev: { uid?: string; usuario: string }): string => (ev.uid ? `u:${ev.uid}` : `n:${ev.usuario.trim().toLowerCase()}`);
  const activar = (quien: string, indice: number): void => {
    activaciones.delete(quien);
    activaciones.set(quien, indice);
    while (activaciones.size > MAX_PERSONAS_LLUVIA) activaciones.delete(activaciones.keys().next().value as string);
  };
  return {
    /** Quien escribe el número de una bailarina queda con ella (para las próximas lluvias). */
    alChat(ev: EventoChat, ajustes: AjustesLluvia | null): void {
      if (!ajustes) return;
      const indice = equipoPorNumero(ev.texto, ajustes.bailarinas.map((b) => b.numeros));
      if (indice >= 0) activar(persona(ev), indice);
    },
    /** La lluvia de este regalo, o null si no alcanza el mínimo. */
    alRegalo(ev: EventoRegalo, ajustes: AjustesLluvia | null, precios: Record<string, number>): Lluvia | null {
      if (!ajustes) return null;
      const quien = persona(ev);
      const giftId = String(ev.giftId);
      const activa = ajustes.bailarinas.findIndex((b) => b.giftId && b.giftId === giftId);
      if (activa >= 0) activar(quien, activa);
      const precio = Number(ev.diamantes) > 0 ? Number(ev.diamantes) : Number(precios[giftId]) || 0;
      const monedas = precio * Math.max(1, Number(ev.cantidad) || 1);
      if (monedas < ajustes.minimo) return null;
      const b = ajustes.bailarinas[activaciones.get(quien) ?? -1];
      return { clave: siguiente++, usuario: ev.usuario || 'Alguien', monedas, color: b?.color ?? COLOR_LLUVIA, bailarina: b?.nombre ?? '' };
    },
  };
}


// -----------------------------------------------------------------------------
// 3. Piezas: confeti y monedas (al azar pero repetibles: dependen de la clave)
// -----------------------------------------------------------------------------

export interface Pieza {
  /** % desde la izquierda, retraso y duración (s), tamaño (vmin), giro (grados), bamboleo (%). */
  x: number;
  retraso: number;
  duracion: number;
  tamano: number;
  giro: number;
  vaiven: number;
  tipo: 'moneda' | 'confeti';
  /** 0 = color de la bailarina · 1 = oro · 2 = blanco. */
  tono: 0 | 1 | 2;
}

export function piezasLluvia(clave: number, cantidad = 72): Pieza[] {
  let a = (clave * 2654435761) >>> 0;
  const azar = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: cantidad }, (_, i) => {
    const moneda = i % 3 === 0;
    return {
      x: azar() * 100,
      retraso: azar() * 2.2,
      duracion: 2.4 + azar() * 2.2,
      tamano: moneda ? 3.4 + azar() * 2 : 1.4 + azar() * 1.6,
      giro: Math.round(azar() * 720 - 360),
      vaiven: Math.round(azar() * 16 - 8),
      tipo: moneda ? 'moneda' : 'confeti',
      // El confeti: la mitad del color de la bailarina y el resto oro o blanco.
      tono: moneda ? 1 : ([0, 0, 1, 2] as const)[Math.floor(azar() * 4)] ?? 0,
    };
  });
}
