// =============================================================================
// nucleo/numeros.ts — Unirse a una bailarina escribiendo su NÚMERO en el chat (2026-12-14)
//
// Pedido del usuario: en las competencias (Carrera, Activador, Batalla, Barra de activación y
// Duelo VS) la ÚNICA forma de unirse a una bailarina es escribir su número en el chat. Reglas
// elegidas por el usuario:
//   - Desde el 2026-12-22 el número es SEMANAL: su puesto en la Liga de la semana pasada (la primera
//     lleva el 1). Quien no estuvo en esa tabla recibe los siguientes. Son los mismos en todas las
//     competencias y toda la semana (antes se sorteaban al iniciar cada una).
//   - El número se ve encima de la foto de cada bailarina, en todas las competencias.
//   - Quien escribe el número queda con esa bailarina y desde ahí CUALQUIER regalo suyo le suma.
//     Si escribe otro, se cambia (lo que ya sumó se queda donde estaba). Regalar un «activador»
//     ya no une a nadie.
//   - Solo se puede unir con la ronda en curso (reloj en marcha o en pausa). Cuando termina el
//     tiempo, nadie sigue con nadie: en la ronda siguiente hay que volver a escribirlo.
//   - Los participantes que no son bailarinas registradas no tienen número: nadie puede unirse.
//   - La Subasta de canciones sigue con su regalo activador (no lleva números).
// Claves de configuración (las manda el panel; sin ellas, cada widget funciona como antes):
//   nm = 1: modo número · nu = [números] de cada equipo o integrante (uno por bailarina)
// Secciones: 1. Leer · 2. El mensaje del chat · 3. Cuándo se puede unir · 4. Reparto
// =============================================================================

import { palabraClave } from './conteo';
import { leerReloj } from './reloj';
import type { EstadoReloj, RelojRonda } from '../tipos/reloj';

/** El número más alto que se acepta (hay como mucho unas decenas de bailarinas). */
export const MAX_NUMERO = 999;
/** Números por equipo (un equipo de varias bailarinas lleva el de cada una). */
export const MAX_NUMEROS = 8;

/** Lo que se muestra en el widget cuando nadie se ha unido todavía. */
export const INVITACION_NUMERO = 'Escribe en el chat el número de tu bailarina para unirte';
/** Antes de iniciar: los números se muestran al empezar. */
export const ESPERA_NUMERO = 'Los números salen al iniciar';


// -----------------------------------------------------------------------------
// 1. Leer
// -----------------------------------------------------------------------------

/** ¿La configuración pide el modo número? */
export const modoNumero = (cfg: { nm?: unknown } | undefined): boolean => cfg?.nm === 1;

/** Los números de un equipo o integrante (`nu`): enteros de 1 a MAX_NUMERO, sin repetir. */
export function normalizarNumeros(nu: unknown): number[] {
  if (!Array.isArray(nu)) return [];
  const lista = nu.map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n) && n >= 1 && n <= MAX_NUMERO);
  return [...new Set(lista)].slice(0, MAX_NUMEROS);
}


// -----------------------------------------------------------------------------
// 2. El mensaje del chat
// -----------------------------------------------------------------------------

/**
 * El equipo (índice) cuyo número escribió la persona, o -1. Vale el mensaje que ES el número
 * («3», «#3», «3!!») o que empieza con él y un espacio («3 💖», «3 3 3»); «30» no es «3».
 */
export function equipoPorNumero(texto: string, numeros: readonly (readonly number[])[]): number {
  const mensaje = palabraClave(texto);
  if (!mensaje) return -1;
  const primero = mensaje.split(' ')[0] ?? '';
  if (!/^\d{1,3}$/.test(primero)) return -1;
  const n = Number(primero);
  return numeros.findIndex((lista) => lista.includes(n));
}


// -----------------------------------------------------------------------------
// 3. Cuándo se puede unir
// -----------------------------------------------------------------------------

/** ¿La ronda está en curso (reloj en marcha o en pausa)? Solo entonces alguien se puede unir. */
export function rondaEnCurso(reloj: RelojRonda | undefined, ahora: number = Date.now()): boolean {
  const { estado } = leerReloj(reloj ?? {}, ahora);
  return estado === 'corre' || estado === 'pausa';
}

/**
 * ¿Se muestran los números sobre las fotos? Con la ronda en curso (antes de iniciar todavía no se
 * han sorteado, y al terminar ya no sirven). En la vista previa del panel, siempre.
 */
export const numerosVisibles = (modo: boolean, estadoReloj: EstadoReloj, enPrueba: boolean): boolean =>
  modo && (enPrueba || estadoReloj === 'corre' || estadoReloj === 'pausa');


// -----------------------------------------------------------------------------
// 4. Reparto
// -----------------------------------------------------------------------------

/** El número de cada una según su puesto: la primera de la lista lleva el 1. */
export const numerosPorPuesto = (ids: readonly string[]): Record<string, number> =>
  Object.fromEntries(ids.map((id, i) => [id, i + 1]));

/**
 * Los números de un reparto para las bailarinas `ids` (en ese orden). A las que no estaban en el
 * reparto (no jugaron la semana pasada o se activaron después) se les da el siguiente número libre,
 * para que nadie se quede sin número hasta la semana siguiente. Un número repetido (no debería pasar) se le deja a la primera.
 */
export function completarNumeros(reparto: Readonly<Record<string, number>> | undefined, ids: readonly string[]): Record<string, number> {
  const resultado: Record<string, number> = {};
  const usados = new Set<number>();
  const faltan: string[] = [];
  for (const id of ids) {
    const n = Math.round(Number(reparto?.[id]));
    if (n >= 1 && n <= MAX_NUMERO && !usados.has(n)) {
      resultado[id] = n;
      usados.add(n);
    } else faltan.push(id);
  }
  let siguiente = 1;
  for (const id of faltan) {
    while (usados.has(siguiente)) siguiente++;
    resultado[id] = siguiente;
    usados.add(siguiente);
  }
  return resultado;
}
