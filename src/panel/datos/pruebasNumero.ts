// =============================================================================
// panel/datos/pruebasNumero.ts — Eventos de prueba para las competencias con números (2026-12-14)
//
// Los botones de prueba de cada vista mandan estos eventos a la vista previa (que nunca guarda
// nada en OBS): escribir el número de una bailarina en el chat (la persona de prueba queda con
// ella) y regalos «sueltos» (cualquier regalo, que le suma a quien la persona eligió).
// En la vista previa se puede escribir el número aunque el reloj no esté en marcha.
// =============================================================================

import type { EventoChat, EventoRegalo } from '../../tipos/eventos';

/**
 * «Escribir el número de…»: `elegir` devuelve el id de la bailarina (cada clic, la siguiente);
 * `numeros` = { id: número }. Sin bailarinas, escribe «1».
 */
export const escribirNumero = (elegir: () => string | undefined, numeros: Readonly<Record<string, number>>, usuario?: () => string) =>
  (nombre: string): EventoChat => ({ tipo: 'chat', usuario: usuario?.() ?? nombre, texto: String(numeros[elegir() ?? ''] ?? 1) });

/** Un regalo cualquiera (no es de nadie): suma a la bailarina con quien está la persona. */
export const regaloSuelto = (cantidad: number, diamantes: number) => (nombre: string): EventoRegalo => ({
  tipo: 'regalo', usuario: nombre, giftId: '0', nombre: 'Regalo', cantidad, diamantes, imagen: '',
});
