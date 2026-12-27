// =============================================================================
// vistas/boveda/config.ts — Ajustes de la "Bóveda dorada" y configuración de su widget
//
// Se registra en sincronizar AL CARGAR; config() es PURA. Nada bloquea el envío: si bloqueara,
// las órdenes tampoco llegarían a OBS. (Port de las secciones 1 y 2 de legado/js/panel/vistas/boveda.js.)
// Mapa de aventura (fase 4) y Bingo de regalos (fase 5): desde el 2026-11-29 son vistas propias
// (#/mapa y #/bingo) con el mismo boveda.html (`md: 'mapa' | 'bingo'`); sus ajustes van en `mapa`
// o `bingo`. La Bóveda de siempre (#/boveda) queda igual que siempre.
// =============================================================================

import type { EstadoPanel } from '../../../tipos/panel';
import { MAX_CASILLAS, type ConfigBoveda, type TipoCasilla } from '../../../widgets/boveda/config';
import { idColaDe } from '../cola/compartido';
import { claveHoraFeliz } from '../../datos/modulos';
import { ajustesDe } from '../../estado/almacen';
import { registrar } from '../../estado/sincronizar';
import { textoLimpio } from '../../utiles/piezas';

export const ID = 'boveda';
export type IdBoveda = 'boveda' | 'mapa' | 'bingo';

export type AjustesBoveda = {
  titulo: string;
  pista: string;
  secreto: string;
  /** Monedas. */
  meta: number;
  /** Monedas de un regalo si TikTok no manda el precio. */
  valorRegalo: number;
  sonido: boolean;
  /** "Abrir ahora" (se borra al cerrar y reiniciar). */
  abierta: boolean;
  /** Cambia al cerrar y reiniciar: el widget vuelve a 0. */
  ronda: number;
  /** Ajustes del Mapa de aventura (#/mapa) y del Bingo de regalos (#/bingo). */
  mapa?: Partial<AjustesMapa>;
  bingo?: Partial<AjustesBingo>;
};

/** El Bingo de regalos: el id del regalo de cada casilla (9; vacío = libre), cuántos hacen falta
 *  por casilla, el premio de cada línea y si va a la Cola de retos. */
export type AjustesBingo = {
  casillas: string[];
  porCasilla: number;
  premioLinea: string;
  aCola: boolean;
};

export const POR_DEFECTO_BINGO: AjustesBingo = {
  // Regalos comunes (rosa, TikTok, corazón con los dedos, helado, «libre» al centro, GG, perfume,
  // ramo y capibara); se cambian en el panel.
  casillas: ['5655', '5269', '5487', '5827', '', '6064', '5658', '5780', '17490'],
  porCasilla: 1,
  premioLinea: 'Un baile dedicado',
  aCola: false,
};

export const esBingo = (id: IdBoveda): boolean => id === 'bingo';

export function bingoDe(a: AjustesBoveda): AjustesBingo {
  const b = { ...POR_DEFECTO_BINGO, ...(a.bingo || {}) };
  const casillas = (Array.isArray(b.casillas) ? b.casillas : []).slice(0, 9).map((x) => String(x ?? ''));
  while (casillas.length < 9) casillas.push('');
  return {
    casillas,
    porCasilla: Math.min(100, Math.max(1, Math.round(Number(b.porCasilla) || 1))),
    premioLinea: String(b.premioLinea ?? ''),
    aCola: Boolean(b.aCola),
  };
}

export type CasillaAjustes = { texto: string; tipo: TipoCasilla };

/** El Mapa de aventura: monedas por casilla, el camino y si los retos van a la Cola. */
export type AjustesMapa = {
  porCasilla: number;
  casillas: CasillaAjustes[];
  aCola: boolean;
};

export const POR_DEFECTO_MAPA: AjustesMapa = {
  porCasilla: 100,
  casillas: [
    { tipo: 'r', texto: 'Bailar con un solo pie' },
    { tipo: 'p', texto: 'Saludo con tu nombre' },
    { tipo: 't', texto: 'Bailar en cámara lenta' },
    { tipo: 'r', texto: 'Canción que elija el chat' },
    { tipo: 'p', texto: 'Corazón con las manos' },
    { tipo: 't', texto: '10 sentadillas' },
    { tipo: 'r', texto: 'Bailar con los ojos cerrados' },
    { tipo: 'p', texto: 'Baile dedicado' },
  ],
  aCola: false,
};

export const MAX_CASILLAS_MAPA = MAX_CASILLAS;
export const esMapa = (id: IdBoveda): boolean => id === 'mapa';

export function mapaDe(a: AjustesBoveda): AjustesMapa {
  const m = { ...POR_DEFECTO_MAPA, ...(a.mapa || {}) };
  return {
    porCasilla: Math.max(1, Math.round(Number(m.porCasilla) || POR_DEFECTO_MAPA.porCasilla)),
    casillas: Array.isArray(m.casillas) ? m.casillas : [],
    aCola: Boolean(m.aCola),
  };
}

export const POR_DEFECTO: AjustesBoveda = {
  titulo: 'Bóveda dorada',
  pista: 'Premio secreto',
  secreto: 'K-pop dance solo',
  meta: 1000,
  valorRegalo: 1,
  sonido: true,
  abierta: false,
  ronda: 0,
};

/** Los ajustes de fábrica de cada vista (cambian el título y la pista). */
export const POR_DEFECTO_DE: Record<IdBoveda, AjustesBoveda> = {
  boveda: POR_DEFECTO,
  mapa: { ...POR_DEFECTO, titulo: 'Mapa de aventura', pista: 'Cada regalo nos acerca al tesoro' },
  bingo: { ...POR_DEFECTO, titulo: 'Bingo de regalos', pista: 'Cada regalo sella su casilla' },
};

export function configBoveda(estado: EstadoPanel, id: IdBoveda = ID): ConfigBoveda {
  const cfg = ajustesDe(estado, id, POR_DEFECTO_DE[id]);
  if (esBingo(id)) {
    const b = bingoDe(cfg);
    const premio = textoLimpio(b.premioLinea).slice(0, 80);
    const cola = b.aCola && premio ? idColaDe(estado) : '';
    return {
      md: 'bingo',
      ti: textoLimpio(cfg.titulo).slice(0, 40),
      pi: textoLimpio(cfg.pista).slice(0, 60),
      sec: textoLimpio(cfg.secreto).slice(0, 80),
      // Nombre e imagen salen del Buscador de regalos.
      bg: b.casillas.map((g) => {
        const id = textoLimpio(g);
        const r = estado.regalos[id];
        return id ? { g: id, n: (r?.nombrePropio || r?.nombre || '').slice(0, 30), i: r?.imagen || '' } : {};
      }),
      bn: b.porCasilla,
      bp: premio,
      v: Math.max(0, Number(cfg.valorRegalo) || 0),
      ro: cfg.ronda,
      ab: cfg.abierta ? 1 : 0,
      s: cfg.sonido ? 1 : 0,
      ...(cola ? { rc: cola } : {}),
    };
  }
  if (esMapa(id)) {
    const m = mapaDe(cfg);
    const cs = m.casillas
      .map((c) => ({ t: textoLimpio(c.texto).slice(0, 60), k: ['p', 'r', 't'].includes(c.tipo) ? c.tipo : 'p' }))
      .filter((c) => c.t)
      .slice(0, MAX_CASILLAS);
    const cola = m.aCola && cs.some((c) => c.k !== 'p') ? idColaDe(estado) : '';
    return {
      md: 'mapa',
      ti: textoLimpio(cfg.titulo).slice(0, 40),
      pi: textoLimpio(cfg.pista).slice(0, 60),
      sec: textoLimpio(cfg.secreto).slice(0, 80),
      cs,
      pc: m.porCasilla,
      v: Math.max(0, Number(cfg.valorRegalo) || 0),
      ro: cfg.ronda,
      ab: cfg.abierta ? 1 : 0,
      s: cfg.sonido ? 1 : 0,
      ...(cola ? { rc: cola } : {}),
    };
  }
  return {
    ti: textoLimpio(cfg.titulo).slice(0, 40),
    pi: textoLimpio(cfg.pista).slice(0, 60),
    sec: textoLimpio(cfg.secreto).slice(0, 80),
    o: Math.max(1, Math.round(Number(cfg.meta) || POR_DEFECTO.meta)),
    v: Math.max(0, Number(cfg.valorRegalo) || 0),
    ro: cfg.ronda,
    ab: cfg.abierta ? 1 : 0,
    s: cfg.sonido ? 1 : 0,
  };
}

for (const id of ['boveda', 'mapa', 'bingo'] as const) {
  registrar(id, { config: (estado) => ({ ...configBoveda(estado, id), ...claveHoraFeliz(estado) }) }); // + Hora feliz (panel/datos/modulos.ts)
}
