// =============================================================================
// panel/numeros.ts — El número de cada bailarina en las competencias (2026-12-14)
//
// Pedido del usuario: en las competencias la ÚNICA forma de unirse a una bailarina es escribir su
// número en el chat (las reglas del widget están en src/nucleo/numeros.ts). Aquí vive lo del panel:
//   - El sorteo es GLOBAL y se guarda con las bailarinas (ajustes del widget «registro»:
//     `numeros` { id: número } y `sorteo`, la hora en que se sorteó).
//   - Se sortea al INICIAR una competencia (desde «Lista» o «Final», no al reanudar una pausa),
//     salvo que otra competencia esté en marcha o en pausa: entonces se usan los números que ya
//     están en pantalla. Del 1 al N (N = bailarinas activas), revueltos.
//   - Cada competencia manda `nm: 1` y, por equipo o integrante, `nu` = los números de sus
//     bailarinas. Al registro le llegan los números y los relojes de las competencias (`cp`).
//   - La Subasta de canciones no usa números (sigue con su regalo activador).
// Secciones: 1. Competencias · 2. Números vigentes · 3. Sorteo
// =============================================================================

import { completarNumeros, rondaEnCurso, sortearNumeros } from '../nucleo/numeros';
import type { EstadoPanel } from '../tipos/panel';
import type { RelojRonda } from '../tipos/reloj';
import { bailarinasActivas, ID_REGISTRO, POR_DEFECTO_REGISTRO } from './bailarinas';
import { ajustesDe, cambiarWidget, obtener, tieneIdNube } from './estado/almacen';
import { subir } from './estado/sincronizar';


// -----------------------------------------------------------------------------
// 1. Competencias que usan números
// -----------------------------------------------------------------------------

export const COMPETENCIAS_CON_NUMERO = ['carrera', 'marcador', 'batalla', 'activacion', 'duelo'] as const;
export type IdCompetencia = (typeof COMPETENCIAS_CON_NUMERO)[number];

export const NOMBRE_COMPETENCIA: Record<IdCompetencia, string> = {
  carrera: 'la Carrera de regalos',
  marcador: 'el Activador',
  batalla: 'la Batalla de regalos',
  activacion: 'la Barra de activación',
  duelo: 'el Duelo VS',
};

export const usaNumeros = (id: string): id is IdCompetencia => (COMPETENCIAS_CON_NUMERO as readonly string[]).includes(id);

/**
 * El «Show por rondas» (2026-12-18, vistas/show) también usa los números, pero no tiene reloj de
 * ronda: está en curso desde «Iniciar show» hasta «Terminar show» (como mucho 6 horas). Mientras
 * tanto, las demás competencias no sortean números nuevos (y él tampoco, si otra está en curso).
 */
export const ID_SHOW = 'show' as const;
const SHOW_MAXIMO_MS = 6 * 3600 * 1000;

export function showEnCurso(estado: EstadoPanel, ahora: number = Date.now()): boolean {
  const inicio = Number((estado.widgets[ID_SHOW] as { inicio?: unknown } | undefined)?.inicio) || 0;
  return inicio > 0 && ahora - inicio < SHOW_MAXIMO_MS;
}

/** Lo que va en la configuración de cada competencia para el modo número. */
export const CLAVE_MODO_NUMERO = { nm: 1 } as const;

/** El reloj guardado de una competencia ({} si nunca se abrió). */
export function relojDe(estado: EstadoPanel, id: IdCompetencia): RelojRonda {
  const reloj = (estado.widgets[id] as { reloj?: RelojRonda } | undefined)?.reloj;
  return reloj && typeof reloj === 'object' ? { e: reloj.e, fin: reloj.fin, r: reloj.r } : {};
}

/** Las competencias en marcha o en pausa (menos `excepto`). */
export function competenciasEnCurso(estado: EstadoPanel, ahora: number = Date.now(), excepto = ''): IdCompetencia[] {
  return COMPETENCIAS_CON_NUMERO.filter((id) => id !== excepto && rondaEnCurso(relojDe(estado, id), ahora));
}


// -----------------------------------------------------------------------------
// 2. Números vigentes
// -----------------------------------------------------------------------------

/** El último sorteo: hora (0 = nunca se ha sorteado). */
export const horaSorteo = (estado: EstadoPanel): number => Number(ajustesDe(estado, ID_REGISTRO, POR_DEFECTO_REGISTRO).sorteo) || 0;

/**
 * El número de cada bailarina activa { id: número }. Las que se activaron después del sorteo
 * reciben el siguiente número libre (ver completarNumeros). Antes del primer sorteo van en el
 * orden del registro (1, 2, 3…): así la vista previa ya los muestra; en OBS solo se ven con la
 * ronda en curso, y al iniciar la primera se sortean.
 */
export function numerosVigentes(estado: EstadoPanel): Record<string, number> {
  const registro = ajustesDe(estado, ID_REGISTRO, POR_DEFECTO_REGISTRO);
  return completarNumeros(Number(registro.sorteo) ? registro.numeros : undefined, bailarinasActivas(estado).map((b) => b.id));
}

/** Los números de estas bailarinas (en ese orden; las que no tienen, se saltan). */
export function numerosDe(estado: EstadoPanel, ids: readonly string[] | undefined): number[] {
  if (!ids?.length) return [];
  const vigentes = numerosVigentes(estado);
  return ids.map((id) => vigentes[id]).filter((n): n is number => Boolean(n));
}

/** `{ nu }` de un equipo o integrante (solo si tiene bailarinas: sin ellas, nadie se puede unir). */
export function claveNumeros(estado: EstadoPanel, ids: readonly string[] | undefined): { nu?: number[] } {
  const nu = numerosDe(estado, ids);
  return nu.length ? { nu } : {};
}


// -----------------------------------------------------------------------------
// 3. Sorteo
// -----------------------------------------------------------------------------

/** Sortea números nuevos para las bailarinas activas (no sube nada: ver subirNumeros). */
export function sortearAhora(azar: () => number = Math.random): void {
  const ids = bailarinasActivas(obtener()).map((b) => b.id);
  cambiarWidget(ID_REGISTRO, POR_DEFECTO_REGISTRO, (a) => {
    a.numeros = sortearNumeros(ids, azar);
    a.sorteo = Date.now();
  });
}

/** Sube ya los números a todas las competencias con URL copiada y al registro. */
export function subirNumeros(excepto = ''): void {
  const estado = obtener();
  for (const id of [...COMPETENCIAS_CON_NUMERO, ID_SHOW, ID_REGISTRO]) {
    if (id !== excepto && tieneIdNube(estado, id)) void subir(id);
  }
}

/**
 * Al iniciar una competencia desde «Lista» o «Final»: sortea números nuevos, salvo que otra
 * competencia esté en marcha o en pausa. Devuelve si sorteó. (Lo llama useRelojDeRonda.)
 */
export function sortearAlIniciar(id: string): boolean {
  if (!usaNumeros(id) && id !== ID_SHOW) return false;
  if (competenciasEnCurso(obtener(), Date.now(), id).length) return false;
  if (id !== ID_SHOW && showEnCurso(obtener())) return false;
  sortearAhora();
  return true;
}


// -----------------------------------------------------------------------------
// 4. Avisos para las vistas
// -----------------------------------------------------------------------------

/** Avisos de los equipos o integrantes que no tienen bailarina (nadie se puede unir a ellos). */
export function problemasNumeros(participantes: readonly { nombre: string; miembros: readonly unknown[] }[], que = 'El equipo'): string[] {
  return participantes
    .map((p, i) => (p.miembros.length ? '' : `${p.nombre?.trim() || `${que} ${i + 1}`} no tiene bailarina: no tiene número y nadie se podrá unir.`))
    .filter(Boolean);
}
