// =============================================================================
// panel/estado/copia.ts — Copia de seguridad: todo lo del panel en un archivo .json
//
// La copia lleva el estado completo (almacen.ts), con la clave de Euler Stream, el secreto de
// Supabase y el identificador de cada widget: sin esos tres, el panel restaurado en otro navegador
// no podría mandar cambios a las fuentes que ya están en OBS. Por eso el archivo es PRIVADO (la
// vista Ajustes → Copia de seguridad lo avisa).
//
// Al restaurar se REEMPLAZA todo. Lo que había queda en CLAVE_ANTES, para poder deshacerlo. Después
// hay que recargar la página: cargar() completa lo que falte y sincronizar vuelve a subir cada widget.
// Lo que NO va en la copia: el progreso de los juegos y las metas (vive en el navegador de OBS) y el
// registro de regalos de las bailarinas (vive en Supabase; se vuelve a ver con el secreto).
// =============================================================================

import type { EstadoPanel } from '../../tipos/panel';
import { CLAVE, estadoInicial } from './almacen';

export const CLAVE_ANTES = 'panel-live:antes-de-restaurar';
const TIPO_COPIA = 'live-tools/copia-del-panel';
const VERSION_COPIA = 1;

export interface Copia {
  tipo: typeof TIPO_COPIA;
  version: number;
  /** Cuándo se hizo (ISO). */
  creada: string;
  panel: EstadoPanel;
}

/** El texto del archivo. */
export function crearCopia(panel: EstadoPanel, ahora = new Date()): string {
  return JSON.stringify({ tipo: TIPO_COPIA, version: VERSION_COPIA, creada: ahora.toISOString(), panel } satisfies Copia, null, 2);
}

export const nombreCopia = (ahora = new Date()): string => {
  const dos = (n: number): string => String(n).padStart(2, '0');
  return `live-tools-copia-PRIVADA-${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}.json`;
};

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** ¿`v` tiene la misma forma (objeto, lista, texto…) que `modelo`? */
const mismaForma = (v: unknown, modelo: unknown): boolean =>
  (Array.isArray(modelo) ? Array.isArray(v) : esObjeto(modelo) ? esObjeto(v) : typeof v === typeof modelo);

/** Lee el texto de un archivo. Lanza un Error con el motivo (para mostrarlo) si no sirve. */
export function leerCopia(texto: string): Copia {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Error('El archivo está dañado o no es una copia de Live Tools.');
  }
  if (!esObjeto(datos) || datos.tipo !== TIPO_COPIA || !esObjeto(datos.panel)) {
    throw new Error('Ese archivo no es una copia de seguridad de Live Tools.');
  }
  if (Number(datos.version) > VERSION_COPIA) {
    throw new Error('La copia es de una versión más nueva del panel. Recarga esta página y vuelve a intentarlo.');
  }
  // Solo lo que el panel conoce y con su forma: lo que falte queda como en un panel nuevo.
  const inicial = estadoInicial();
  const leido = datos.panel;
  const panel = { ...inicial } as Record<string, unknown>;
  for (const [clave, modelo] of Object.entries(inicial)) {
    const valor = leido[clave];
    if (valor === undefined) continue;
    if (!mismaForma(valor, modelo)) throw new Error(`La copia está dañada (${clave}).`);
    panel[clave] = valor;
  }
  const { conexion, nube, widgets, temasPropios, regalos } = panel as unknown as EstadoPanel;
  panel.conexion = { ...inicial.conexion, ...conexion };
  panel.nube = { ...inicial.nube, ...nube };
  const c = panel.conexion as Record<string, unknown>;
  const n = panel.nube as Record<string, unknown>;
  if (typeof c.usuario !== 'string' || typeof c.clave !== 'string') throw new Error('La copia está dañada (conexion).');
  if (typeof n.secreto !== 'string' || !esObjeto(n.ids) || !Object.values(n.ids).every((id) => typeof id === 'string')) {
    throw new Error('La copia está dañada (nube).');
  }
  for (const [clave, grupo] of Object.entries({ widgets, temasPropios, regalos })) {
    if (!Object.values(grupo).every(esObjeto)) throw new Error(`La copia está dañada (${clave}).`);
  }
  return { tipo: TIPO_COPIA, version: Number(datos.version) || 1, creada: String(datos.creada || ''), panel: panel as unknown as EstadoPanel };
}

/**
 * Deja `panel` como lo guardado en este navegador y aparta lo que había. Lanza si el navegador no
 * lo puede guardar (y entonces no cambia nada). Después: location.reload().
 */
export function restaurarCopia(panel: EstadoPanel, actual: EstadoPanel): void {
  try {
    localStorage.setItem(CLAVE_ANTES, JSON.stringify(actual));
    localStorage.setItem(CLAVE, JSON.stringify(panel));
  } catch {
    try { localStorage.removeItem(CLAVE_ANTES); } catch { /* almacenamiento bloqueado */ }
    throw new Error('Este navegador no tiene espacio o permiso para guardar la copia. No se cambió nada.');
  }
}

/** ¿Hay una restauración que se pueda deshacer? */
export function sePuedeDeshacer(): boolean {
  try {
    return localStorage.getItem(CLAVE_ANTES) !== null;
  } catch {
    return false;
  }
}

/** Vuelve a lo que había antes de restaurar. Después: location.reload(). */
export function deshacerRestauracion(): void {
  const antes = localStorage.getItem(CLAVE_ANTES);
  if (antes === null) return;
  localStorage.setItem(CLAVE, antes);
  localStorage.removeItem(CLAVE_ANTES);
}
