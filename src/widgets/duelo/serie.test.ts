// Pruebas de las rondas del Duelo VS: ronda única, mejor de 3 y mejor de 5.
import { describe, expect, it } from 'vitest';
import { conGanador, marcadorDe, mejorDeDe, registroVigente, type MejorDe, type RegistroSerie } from './serie';

const base = { se: 100, eq: 'ana|eva' };
/** Juega rondas seguidas (100, 200…) con esos ganadores (null = empate). */
function jugar(mejorDe: MejorDe, ganadores: (0 | 1 | null)[]): { registro: RegistroSerie; ronda: number } {
  let registro: RegistroSerie = { ...base, g: {} };
  let ronda = 0;
  ganadores.forEach((g, i) => {
    ronda = (i + 1) * 100;
    registro = conGanador(registroVigente(registro, { ...base, mejorDe, ronda }), ronda, g);
  });
  return { registro, ronda };
}
const marcador = (mejorDe: MejorDe, ganadores: (0 | 1 | null)[]) => {
  const { registro, ronda } = jugar(mejorDe, ganadores);
  return marcadorDe(registro, mejorDe, ronda);
};

describe('serie del Duelo VS', () => {
  it('solo acepta 1, 3 o 5; lo demás es «sin serie» (URLs viejas)', () => {
    expect([1, 3, 5].map(mejorDeDe)).toEqual([1, 3, 5]);
    expect([undefined, 0, 2, '3', 7].map(mejorDeDe)).toEqual([null, null, null, null, null]);
  });

  it('se gana con 1, 2 o 3 rondas', () => {
    expect(marcador(1, [1]).ganador).toBe(1);
    expect(marcador(3, [0]).ganador).toBeNull();
    expect(marcador(3, [0, 0])).toMatchObject({ ganador: 0, victorias: [2, 0], numero: 2 });
    expect(marcador(5, [0, 1, 0]).ganador).toBeNull();
    expect(marcador(5, [0, 1, 0, 1, 1])).toMatchObject({ ganador: 1, victorias: [2, 3], numero: 5 });
  });

  it('dice qué ronda se juega y si es la decisiva', () => {
    const { registro } = jugar(3, [0, 1]);
    expect(marcadorDe(registro, 3, 300)).toMatchObject({ numero: 3, decisiva: true, victorias: [1, 1] });
    expect(marcadorDe(jugar(5, [0, 1]).registro, 5, 300).decisiva).toBe(false);
  });

  it('una ronda empatada no cuenta: se vuelve a jugar', () => {
    const { registro } = jugar(3, [0, null]);
    expect(marcadorDe(registro, 3, 300)).toMatchObject({ numero: 2, victorias: [1, 0] });
  });

  it('anotar dos veces la misma ronda no suma dos', () => {
    const { registro, ronda } = jugar(3, [0]);
    expect(conGanador(registro, ronda, 1)).toBe(registro);
  });

  it('ganada la serie, se queda a la vista y la ronda siguiente empieza otra', () => {
    const { registro, ronda } = jugar(3, [0, 0]);
    expect(registroVigente(registro, { ...base, mejorDe: 3, ronda }).g).toEqual(registro.g); // recarga de OBS
    expect(registroVigente(registro, { ...base, mejorDe: 3, ronda: 300 }).g).toEqual({});
  });

  it('empieza de cero con otra serie u otras bailarinas, y repetir una ronda quita su victoria', () => {
    const { registro } = jugar(3, [0, 1]);
    expect(registroVigente(registro, { ...base, se: 250, mejorDe: 3, ronda: 300 }).g).toEqual({});
    expect(registroVigente(registro, { ...base, eq: 'ana|sol', mejorDe: 3, ronda: 300 }).g).toEqual({});
    expect(registroVigente(registro, { ...base, mejorDe: 3, ronda: 300, anulada: 200 }).g).toEqual({ 100: 0 });
    // La primera ronda de un widget nuevo es la 0: también se puede repetir.
    expect(registroVigente({ ...base, se: 0, g: { 0: 1 } }, { ...base, se: 0, mejorDe: 3, ronda: 300, anulada: 0 }).g).toEqual({});
  });

  it('una ronda que terminó antes de empezar la serie no cuenta', () => {
    const r: RegistroSerie = { ...base, se: 250, g: {} };
    expect(conGanador(r, 200, 0)).toBe(r);
  });
});
