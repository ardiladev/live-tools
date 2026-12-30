// =============================================================================
// panel/datos/numeros.ts — El número de cada bailarina en las competencias (2026-12-14)
//
// Pedido del usuario: en las competencias la ÚNICA forma de unirse a una bailarina es escribir su
// número en el chat (las reglas del widget están en src/nucleo/numeros.ts). Aquí vive lo del panel:
//   - Los números son SEMANALES (pedido del usuario, 2026-12-22; antes se sorteaban al iniciar cada
//     competencia): el de cada una es su puesto en la última semana cerrada de la Liga. Las que no
//     estuvieron en esa tabla siguen después, en el orden del registro.
//   - Cambian con «Nueva semana» (vistas/liga). Si en ese momento hay una competencia en curso, se
//     conservan los que están en pantalla hasta que se inicie la siguiente.
//   - Se guardan con las bailarinas (ajustes del widget «registro»: `numeros` { id: número } y
//     `numerosSemana`): activar, desactivar o borrar a una no le cambia el número a las demás.
//   - `sorteo` es la hora en que empezó la última ronda: con ella el registro olvida quién escribió
//     qué número (en cada ronda hay que volver a escribirlo, aunque los números sean los mismos).
//   - Cada competencia manda `nm: 1` y, por equipo o integrante, `nu` = los números de sus
//     bailarinas. Al registro le llegan los números y los relojes de las competencias (`cp`).
//   - La Subasta de canciones no usa números (sigue con su regalo activador).
// Secciones: 1. Competencias · 2. Números vigentes · 3. Reparto · 4. Avisos
// =============================================================================

import { completarNumeros, numerosPorPuesto, rondaEnCurso } from '../../nucleo/numeros';
import type { EstadoPanel } from '../../tipos/panel';
import type { RelojRonda } from '../../tipos/reloj';
import { bailarinasActivas, ID_REGISTRO, POR_DEFECTO_REGISTRO, todasLasBailarinas } from './bailarinas';
import { ajustesDe, cambiarWidget, obtener, tieneIdNube } from '../estado/almacen';
import { subir } from '../estado/sincronizar';
import { hayRotacion } from './zukaa';
import { ID_LIGA, POR_DEFECTO_LIGA, semanaPasada } from './liga';


// -----------------------------------------------------------------------------
// 1. Competencias que usan números
// -----------------------------------------------------------------------------

export const COMPETENCIAS_CON_NUMERO = ['carrera', 'marcador', 'batalla', 'activacion', 'duelo', 'zukaa'] as const;
export type IdCompetencia = (typeof COMPETENCIAS_CON_NUMERO)[number];

export const NOMBRE_COMPETENCIA: Record<IdCompetencia, string> = {
  carrera: 'la Carrera de regalos',
  marcador: 'el Activador',
  batalla: 'la Batalla de regalos',
  activacion: 'la Barra de activación',
  duelo: 'el Duelo VS',
  zukaa: 'la batalla PK de Zukaa',
};

export const usaNumeros = (id: string): id is IdCompetencia => (COMPETENCIAS_CON_NUMERO as readonly string[]).includes(id);

/**
 * El «Show por rondas» (2026-12-18, vistas/show) también usa los números, pero no tiene reloj de
 * ronda: está en curso desde «Iniciar show» hasta «Terminar show» (como mucho 6 horas). Mientras
 * tanto no se reparten números nuevos.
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

/** ¿Hay una competencia (en marcha o en pausa), un show o una rotación de Zukaa en curso? Entonces los números no cambian. */
export const hayAlgoEnCurso = (estado: EstadoPanel, ahora: number = Date.now()): boolean =>
  competenciasEnCurso(estado, ahora).length > 0 || showEnCurso(estado, ahora) || hayRotacion(estado, ahora);

/** Hora en que empezó la última ronda con números (0 = ninguna). */
export const horaSorteo = (estado: EstadoPanel): number => Number(ajustesDe(estado, ID_REGISTRO, POR_DEFECTO_REGISTRO).sorteo) || 0;

/**
 * El reparto completo { id: número }: el guardado, si es de esta semana (o si `conservar`: hay algo
 * en curso); si no, el puesto de cada bailarina registrada en la última semana cerrada. Las activas
 * que falten reciben el siguiente número libre. Incluye a las inactivas: su número queda reservado.
 */
function repartoDe(estado: EstadoPanel, conservar: boolean): Record<string, number> {
  const registro = ajustesDe(estado, ID_REGISTRO, POR_DEFECTO_REGISTRO);
  const liga = ajustesDe(estado, ID_LIGA, POR_DEFECTO_LIGA);
  const registradas = new Set(todasLasBailarinas(estado).map((b) => b.id));
  const guardado = registro.numeros && (conservar || registro.numerosSemana === liga.semana) ? registro.numeros : null;
  const base = guardado
    ?? numerosPorPuesto((semanaPasada(liga)?.tabla ?? []).map((f) => f.b).filter((id) => registradas.has(id)));
  const ids = new Set([...Object.keys(base), ...bailarinasActivas(estado).map((b) => b.id)]);
  return completarNumeros(base, [...ids]);
}

/** El número de cada bailarina activa { id: número } (ver repartoDe). */
export function numerosVigentes(estado: EstadoPanel): Record<string, number> {
  const reparto = repartoDe(estado, hayAlgoEnCurso(estado));
  return Object.fromEntries(bailarinasActivas(estado).map((b) => [b.id, reparto[b.id] as number]));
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
// 3. Reparto
// -----------------------------------------------------------------------------

/** Guarda los números de esta semana y la hora de la ronda (no sube nada: ver subirNumeros). */
function fijarNumeros(): void {
  const estado = obtener();
  const numeros = repartoDe(estado, false);
  const { semana } = ajustesDe(estado, ID_LIGA, POR_DEFECTO_LIGA);
  cambiarWidget(ID_REGISTRO, POR_DEFECTO_REGISTRO, (a) => {
    a.numeros = numeros;
    a.numerosSemana = semana;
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
 * Al iniciar una competencia desde «Lista» o «Final»: deja fijos los números de la semana y marca la
 * ronda nueva, salvo que otra competencia esté en marcha o en pausa. Devuelve si lo hizo (hay que
 * subirlos). (Lo llaman useRelojDeRonda e iniciarShow.)
 */
export function fijarAlIniciar(id: string): boolean {
  if (!usaNumeros(id) && id !== ID_SHOW) return false;
  if (competenciasEnCurso(obtener(), Date.now(), id).length) return false;
  if (id !== ID_SHOW && showEnCurso(obtener())) return false;
  if (hayRotacion(obtener())) return false; // la rotación de Zukaa también se vota con los números
  fijarNumeros();
  return true;
}

/**
 * Con «Nueva semana»: reparte ya los números según la tabla que se acaba de cerrar. Con algo en
 * curso no hace nada (cambiarían en medio de la ronda): se reparten al iniciar la siguiente.
 */
export function fijarAlCerrarSemana(): boolean {
  if (hayAlgoEnCurso(obtener())) return false;
  fijarNumeros();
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
