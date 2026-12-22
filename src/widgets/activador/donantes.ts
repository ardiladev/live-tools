// =============================================================================
// widgets/activador/donantes.ts — Quienes encendieron a una bailarina (2026-12-22; funciones puras)
//
// Cada persona que dona se ve debajo de su bailarina EL MISMO TIEMPO que aportó: si su regalo la
// encendió 10 s, su foto se queda 10 s; otro regalo suyo se suma a lo que le quedaba. Con «una a la
// vez», si la bailarina está en la fila, ese tiempo espera con ella y corre cuando se enciende.
// Como mínimo se ve MINIMO_VISIBLE_MS desde su último regalo, aunque la bailarina ya se haya apagado.
// =============================================================================

import { urlSegura } from '../../nucleo/juego';

/** Donantes recordados por bailarina (los que más tiempo tienen). */
export const MAX_DONANTES = 60;

/** Lo mínimo que se ve a quien dona (una rosa puede aportar solo medio segundo). */
export const MINIMO_VISIBLE_MS = 3000;

export interface Donante {
  /** Su cuenta de TikTok (uid) o, en las pruebas del panel, su nombre. */
  clave: string;
  nombre: string;
  /** Foto de perfil ('' = TikTok no la mandó: se ve su inicial). */
  foto: string;
  /** Hora (ms) en que desaparece. */
  fin: number;
  /** Tiempo (ms) aportado que aún no corre: su bailarina espera turno. */
  espera: number;
}

export interface Aporte {
  clave: string;
  nombre: string;
  foto?: string;
  /** Lo que aportó, en ms. */
  ms: number;
  /** true = se suma a lo que le quedaba (tiempo por monedas); false = vuelve a empezar (fijo). */
  suma: boolean;
  /** true = su bailarina está en la fila. */
  enEspera: boolean;
  /** Hora en que se apaga la bailarina: nadie se queda más que ella (salvo por el mínimo). */
  tope: number;
}

const siguen = (lista: readonly Donante[], ahora: number): Donante[] => lista.filter((d) => d.fin > ahora || d.espera > 0);

/** La lista con el aporte de una persona. */
export function aportar(lista: readonly Donante[] = [], a: Aporte, ahora: number): Donante[] {
  const previo = lista.find((d) => d.clave === a.clave);
  const foto = urlSegura(a.foto) || previo?.foto || '';
  const nuevo: Donante = a.enEspera
    ? { clave: a.clave, nombre: a.nombre, foto, fin: previo?.fin ?? 0, espera: (a.suma ? previo?.espera ?? 0 : 0) + a.ms }
    : { clave: a.clave, nombre: a.nombre, foto, fin: Math.max(ahora + MINIMO_VISIBLE_MS, Math.min(a.tope, (a.suma ? Math.max(ahora, previo?.fin ?? 0) : ahora) + a.ms)), espera: 0 };
  const otros = siguen(lista, ahora).filter((d) => d.clave !== a.clave);
  return [...otros, nuevo].sort((x, y) => (y.fin + y.espera) - (x.fin + x.espera)).slice(0, MAX_DONANTES);
}

/** Su bailarina se encendió (a la hora `desde`): empieza a correr el tiempo que esperaba. */
export const encenderDonantes = (lista: readonly Donante[] = [], desde: number, tope: number): Donante[] =>
  lista.map((d) => (d.espera ? { ...d, fin: Math.max(desde + MINIMO_VISIBLE_MS, Math.min(tope, desde + d.espera)), espera: 0 } : d));

/** Sin «una a la vez» nadie espera: se olvida el tiempo que no llegó a correr. */
export const sinEspera = (todos: Readonly<Record<string, Donante[]>>): Record<string, Donante[]> =>
  Object.fromEntries(Object.entries(todos).map(([id, lista]) => [id, lista.map((d) => (d.espera ? { ...d, espera: 0 } : d))]));

/** Los que se ven ahora: primero, los que más tiempo tienen. */
export const donantesVisibles = (lista: readonly Donante[] = [], ahora: number): Donante[] =>
  lista.filter((d) => d.fin > ahora).sort((x, y) => y.fin - x.fin);

/** Lo que se guarda por si OBS recarga la fuente: { id: [[clave, nombre, foto, fin, espera]] }. */
export const empacarDonantes = (todos: Readonly<Record<string, Donante[]>>, ahora: number) =>
  Object.fromEntries(Object.entries(todos)
    .map(([id, lista]) => [id, siguen(lista, ahora).map((d) => [d.clave, d.nombre, d.foto, d.fin, d.espera])] as const)
    .filter(([, lista]) => lista.length));

export function desempacarDonantes(guardado: unknown, ahora: number): Record<string, Donante[]> {
  const todos: Record<string, Donante[]> = {};
  if (!guardado || typeof guardado !== 'object') return todos;
  for (const [id, lista] of Object.entries(guardado)) {
    if (!Array.isArray(lista)) continue;
    todos[id] = siguen(lista.filter(Array.isArray).map((d: unknown[]) => ({
      clave: String(d[0] ?? ''), nombre: String(d[1] ?? ''), foto: urlSegura(d[2]), fin: Number(d[3]) || 0, espera: Number(d[4]) || 0,
    })), ahora);
  }
  return todos;
}
