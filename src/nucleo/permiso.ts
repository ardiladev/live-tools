// =============================================================================
// nucleo/permiso.ts — Permisos temporales de Euler Stream (sin la clave en el navegador)
//
// La clave de Euler es un secreto de Supabase. Antes de cada conexión se le pide a la función
// `permiso` (supabase/functions/permiso) un JWT de 60 s para una sola conexión y una sola cuenta:
//   - el widget se identifica con su `w` y su código de acceso (`x`), que van en su URL;
//   - el panel, con su secreto, que no sale de este navegador salvo hacia Supabase.
// Lo usa conectarTikTok (euler.ts) en lugar de la clave.
// =============================================================================

import { SUPABASE_CLAVE, SUPABASE_URL } from './nube';

export type QuienPide = { widget: string; codigo: string } | { panel: string; usuario: string };

export interface Permiso {
  jwt: string;
  /** La cuenta para la que vale: es la que hay que poner en la conexión. */
  usuario: string;
}

/** No se obtuvo el permiso. `final` = reintentar no sirve: la persona tiene que hacer algo. */
export class ErrorPermiso extends Error {
  constructor(mensaje: string, readonly final = false, readonly codigo = '') {
    super(mensaje);
  }
}

const ESPERA_MAXIMA_MS = 15000;

const MENSAJES: Readonly<Record<string, readonly [string, boolean]>> = {
  anulado: ['El código de esta URL se anuló: cópiala de nuevo desde el panel.', true],
  no_autorizado: ['Este panel no está autorizado en Supabase (revisa PANEL_AUTORIZADO en Ajustes → Conexión).', true],
  usuario: ['Falta el usuario de TikTok o no es válido: revísalo en Ajustes → Conexión.', true],
  sin_configurar: ['A la función «permiso» de Supabase le faltan secretos.', false],
  euler_clave: ['Euler Stream no aceptó la clave o el número de cuenta guardados en Supabase.', false],
  limite: ['Se alcanzó el límite de solicitudes de Euler Stream.', false],
};

export async function pedirPermiso(quien: QuienPide): Promise<Permiso> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${SUPABASE_URL}/functions/v1/permiso`, {
      method: 'POST',
      headers: { apikey: SUPABASE_CLAVE, 'Content-Type': 'application/json' },
      body: JSON.stringify(quien),
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
  } catch {
    throw new ErrorPermiso('No se pudo hablar con Supabase para pedir el permiso.');
  }
  const datos = (await respuesta.json().catch(() => ({}))) as Partial<Permiso> & { codigo?: string };
  if (respuesta.ok && datos.jwt && datos.usuario) return { jwt: datos.jwt, usuario: datos.usuario };
  const [mensaje, final] = MENSAJES[datos.codigo || ''] || [
    respuesta.status === 404 ? 'La función «permiso» no está instalada en Supabase.' : `Supabase no entregó el permiso (${respuesta.status}).`,
    false,
  ];
  throw new ErrorPermiso(mensaje, final, datos.codigo);
}

/** Huella (SHA-256) del secreto del panel: lo que se pone en PANEL_AUTORIZADO. No permite recuperar el secreto. */
export async function huellaDe(secreto: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secreto)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
