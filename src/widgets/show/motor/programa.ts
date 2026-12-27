// =============================================================================
// widgets/show/motor/programa.ts — El programa del «Show por rondas»: fases con horas, no cuentas
//
// Port 1:1 de aurea-tools (packages/core/src/programa.ts). Una recarga de OBS vuelve a la misma
// fase porque todo sale de la hora de inicio (`ini`) y de la pausa (`pausadoEn`).
// =============================================================================

import type { Config, Fase, FaseActual, Ms, Programa, TipoFase } from './tipos';

type ConfigPrograma = Pick<Config, 'rondas' | 'dur' | 'mvp' | 'formato' | 'tapsRonda' | 'repechaje'>;

/** Duraciones fijas de los cierres con suspenso. */
export const CIERRE = { valida: 5, confirma: 3, resultado: 8, resultadoRepechaje: 6, validaTaps: 3 };

/** Una ronda: pausa, prepárate, competencia, validación y (si está activa) la fase MVP. */
export function bloqueRonda(c: ConfigPrograma, bloque: number, n: number, final: boolean): Fase[] {
  const f = (tipo: TipoFase, s: number): Fase => ({ tipo, s, ronda: bloque, n, final, juego: 'ronda' });
  const fases = [f('pausa', c.dur.pausa), f('prep', c.dur.prep), f('ronda', c.dur.ronda), f('valida', c.dur.valida)];
  if (c.mvp) fases.push(f('mvp', c.dur.mvp));
  return fases;
}

/** Ronda relámpago de taps: solo cuentan los taps. */
export function bloqueTaps(c: ConfigPrograma, bloque: number): Fase[] {
  const f = (tipo: TipoFase, s: number): Fase => ({ tipo, s, ronda: bloque, n: 1, final: false, juego: 'taps' });
  const fases = [f('prep', c.dur.prep), f('taps', c.tapsRonda.s), f('valida', CIERRE.validaTaps)];
  if (c.mvp) fases.push(f('mvp', c.dur.mvp));
  return fases;
}

/** Final de la eliminación: la segunda baila sola para descontar la brecha. */
export function bloqueRemontada(c: ConfigPrograma, bloque: number): Fase[] {
  const f = (tipo: TipoFase, s: number): Fase => ({ tipo, s, ronda: bloque, n: 1, final: true, juego: 'remontada' });
  const fases = [
    f('pausa', c.dur.pausa),
    f('prep', c.dur.prep),
    f('remontada', c.dur.remontada),
    f('valida', CIERRE.valida),
    f('confirma', CIERRE.confirma),
    f('resultado', CIERRE.resultado),
  ];
  if (c.mvp) fases.push(f('mvp', c.dur.mvp));
  return fases;
}

/** La eliminada intenta volver. */
export function bloqueRepechaje(c: ConfigPrograma, bloque: number, b: string): Fase[] {
  const f = (tipo: TipoFase, s: number): Fase => ({ tipo, s, ronda: bloque, n: 1, final: false, juego: 'repechaje', b });
  return [f('repechaje', c.repechaje.s), f('valida', CIERRE.valida), f('confirma', CIERRE.confirma), f('resultado', CIERRE.resultadoRepechaje)];
}

export function fasePodio(c: ConfigPrograma, bloque: number): Fase {
  return { tipo: 'podio', s: c.dur.podio, ronda: bloque, n: 0, final: true, juego: 'ronda' };
}

/**
 * Programa inicial del show.
 * - rondas: N rondas (la última es la FINAL) y, si está activa, la ronda de taps antes de la FINAL.
 * - elim: rondas hasta que quedan dos (sale una por ronda desde la segunda) y la remontada.
 *   El motor lo rehace al cerrar cada ronda (eliminaciones a mano, repechaje).
 */
export function crearFases(c: ConfigPrograma, bailarinas: number): Fase[] {
  const fases: Fase[] = [];
  let bloque = 0;
  if (c.formato === 'elim') {
    const rondas = Math.max(1, bailarinas - 1);
    for (let n = 1; n <= rondas; n++) fases.push(...bloqueRonda(c, ++bloque, n, false));
    fases.push(...bloqueRemontada(c, ++bloque));
  } else {
    for (let n = 1; n <= c.rondas; n++) {
      if (n === c.rondas && n >= 2 && c.tapsRonda.activa) fases.push(...bloqueTaps(c, ++bloque));
      fases.push(...bloqueRonda(c, ++bloque, n, n === c.rondas));
    }
  }
  fases.push(fasePodio(c, ++bloque));
  return fases;
}

export function crearPrograma(c: ConfigPrograma, bailarinas: number, ini: Ms): Programa {
  return { ini, pausadoEn: null, fases: crearFases(c, bailarinas) };
}

/** Las fases que suman puntos. */
export function esPuntuable(tipo: TipoFase): boolean {
  return tipo === 'ronda' || tipo === 'taps' || tipo === 'remontada' || tipo === 'repechaje';
}

/** La hora que cuenta para el programa: si está en pausa, se detiene. */
export function relojDe(p: Programa, ahora: Ms): Ms {
  return p.pausadoEn ?? ahora;
}

export function faseActual(p: Programa, ahora: Ms): FaseActual {
  const t = relojDe(p, ahora);
  let inicio = p.ini;
  for (let i = 0; i < p.fases.length; i++) {
    const fase = p.fases[i]!;
    const fin = inicio + fase.s * 1000;
    if (t < fin) {
      return { indice: i, fase, inicio, fin, restante: fin - t, transcurrido: Math.max(0, t - inicio), terminado: false };
    }
    inicio = fin;
  }
  const ultima = p.fases[p.fases.length - 1]!;
  return {
    indice: p.fases.length - 1,
    fase: ultima,
    inicio: inicio - ultima.s * 1000,
    fin: inicio,
    restante: 0,
    transcurrido: ultima.s * 1000,
    terminado: true,
  };
}

export function pausar(p: Programa, ahora: Ms): Programa {
  return p.pausadoEn === null ? { ...p, pausadoEn: ahora } : p;
}

/** Al reanudar, el inicio se corre lo que duró la pausa. */
export function reanudar(p: Programa, ahora: Ms): Programa {
  if (p.pausadoEn === null) return p;
  return { ...p, ini: p.ini + (ahora - p.pausadoEn), pausadoEn: null };
}

/** La fase actual termina ya. */
export function saltarFase(p: Programa, ahora: Ms): Programa {
  const fa = faseActual(p, ahora);
  if (fa.terminado) return p;
  return { ...p, ini: p.ini - fa.restante };
}

/** Lleva el programa al inicio de la fase indicada. */
export function irAFase(p: Programa, ahora: Ms, indice: number): Programa {
  let desplazamiento = 0;
  for (let i = 0; i < indice && i < p.fases.length; i++) desplazamiento += p.fases[i]!.s * 1000;
  return { ...p, ini: relojDe(p, ahora) - desplazamiento };
}

/** Índice de la próxima fase de ese tipo desde la actual (incluida). */
export function proximaFase(p: Programa, desde: number, tipo: TipoFase): number {
  for (let i = desde; i < p.fases.length; i++) if (p.fases[i]!.tipo === tipo) return i;
  return -1;
}

/** Cambia las fases desde `indice` (que todavía no empiezan) por otras. */
export function reemplazarDesde(p: Programa, indice: number, fases: Fase[]): Programa {
  return { ...p, fases: [...p.fases.slice(0, indice), ...fases] };
}

/** La hora (del programa) en que empieza la fase `indice`. */
export function inicioDeFase(p: Programa, indice: number): Ms {
  let t = p.ini;
  for (let i = 0; i < indice && i < p.fases.length; i++) t += p.fases[i]!.s * 1000;
  return t;
}

/** Primer índice desde `desde` que ya es de otro bloque. */
export function inicioDelSiguienteBloque(p: Programa, desde: number, bloque: number): number {
  let i = desde;
  while (i < p.fases.length && p.fases[i]!.ronda === bloque) i++;
  return i;
}
