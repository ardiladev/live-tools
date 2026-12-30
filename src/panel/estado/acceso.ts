// =============================================================================
// panel/estado/acceso.ts — Con qué se conectan el panel y los widgets a Euler Stream
//
// Dos formas (Ajustes → Conexión → «Dónde se guarda la clave»):
//   - la de siempre: la clave está en este navegador y viaja en la URL de cada widget (`k`);
//   - permisos temporales (`conexion.permisos`): la clave es un secreto de Supabase. La URL lleva un
//     código propio del widget (`x`), que se puede anular, y cada conexión pide su permiso
//     (nucleo/permiso.ts, supabase/acceso.sql y supabase/functions/permiso).
// Los códigos se guardan en `nube.codigos`; sincronizar.ts los registra en Supabase.
// =============================================================================

import { servidorDe } from '../../nucleo/euler';
import { idAleatorio, nubeActiva } from '../../nucleo/nube';
import type { AjustesConexion, EstadoPanel } from '../../tipos/panel';
import { cambiar, obtener } from './almacen';

/** ¿El panel usa permisos temporales? (sin Supabase no hay quien los dé). */
export const usaPermisos = (c: AjustesConexion): boolean => Boolean(c.permisos) && nubeActiva();

/** Lo que falta para poder conectarse, o ''. */
export function faltaConexion(c: AjustesConexion): string {
  if (!c.usuario.trim()) return 'Falta el usuario de TikTok: complétalo en Ajustes → Conexión.';
  if (usaPermisos(c) || c.clave.trim()) return '';
  return 'Falta la clave de Euler Stream: complétala en Ajustes → Conexión.';
}

/** El código de acceso del widget `id`, o '' si todavía no tiene (solo lee). */
export const codigoDe = (estado: EstadoPanel, id: string): string => estado.nube.codigos?.[id] || '';

/** Pone un código nuevo: la URL anterior deja de servir en cuanto sincronizar lo registre. */
export function renovarCodigo(id: string): string {
  const nuevo = idAleatorio();
  cambiar((e) => { e.nube.codigos = { ...e.nube.codigos, [id]: nuevo }; });
  return nuevo;
}

/** El código del widget `id`; si no tiene, lo crea y lo guarda. */
export const asegurarCodigo = (id: string): string => codigoDe(obtener(), id) || renovarCodigo(id);

/** Lo que va en la URL de un widget para conectarse: usuario, clave o código, y el puente si se usa. */
export function credencialesUrl(estado: EstadoPanel, id: string): { u: string; k?: string; x?: string; pl?: string } {
  const c = estado.conexion;
  const pl = servidorDe(c);
  return {
    u: c.usuario.replace(/^@/, '').trim(),
    ...(usaPermisos(c) ? { x: codigoDe(estado, id) } : { k: c.clave.trim() }),
    ...(pl ? { pl } : {}),
  };
}
