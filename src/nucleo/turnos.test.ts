// Pruebas de la rotación en solitario (Zukaa).
import { describe, expect, it } from 'vitest';
import {
  alargarTurno, anclarTurno, bailarinaAlFrente, empezarTurno, leerTurno, pausarTurno, reanudarTurno, type RotacionConfig,
} from './turnos';

const T = 1_798_000_000_000;
const s = (n: number): number => T + n * 1000;
// Turnos de 60 s con 10 s de cambio: ana 0-60 · bea 70-130 · caro 140-200.
const base: RotacionConfig = { o: ['ana', 'bea', 'caro'], d: 60, p: 10, au: 1, ...empezarTurno(0, 60, T) };
const ver = (r: RotacionConfig, seg: number) => { const l = leerTurno(r, s(seg)); return [l.fase, l.turno, l.restanteMs / 1000]; };

describe('rotación en solitario', () => {
  it('pasa sola de una a otra, con su cambio en medio, y termina con la última', () => {
    expect(ver(base, 20)).toEqual(['corre', 0, 40]);
    expect(ver(base, 60)).toEqual(['cambio', 0, 10]);
    expect(ver(base, 69)).toEqual(['cambio', 0, 1]);
    expect(ver(base, 70)).toEqual(['corre', 1, 60]);
    expect(ver(base, 135)).toEqual(['cambio', 1, 5]);
    expect(ver(base, 199)).toEqual(['corre', 2, 1]);
    expect(ver(base, 200)).toEqual(['fin', 2, 0]);
    expect(leerTurno(base, s(9000)).fin).toBe(s(200));
  });

  it('a mano, espera a que la pasen al frente', () => {
    expect(ver({ ...base, au: 0 }, 600)).toEqual(['cambio', 0, 0]);
  });

  it('sin cambio entre turnos, pasa directo', () => {
    expect(ver({ ...base, p: 0 }, 60)).toEqual(['corre', 1, 60]);
  });

  it('los regalos del cambio son de quien acaba de bailar; en pausa y pasada la gracia, de nadie', () => {
    expect([10, 65, 71, 202, 204].map((x) => bailarinaAlFrente(base, s(x)))).toEqual(['ana', 'ana', 'bea', 'caro', '']);
    expect(bailarinaAlFrente({ ...base, ...pausarTurno(base, s(10)) }, s(11))).toBe('');
    expect(bailarinaAlFrente(undefined)).toBe('');
  });

  it('pausar y reanudar conserva el tiempo; pausar en un cambio deja lista a la siguiente', () => {
    const pausada = { ...base, ...pausarTurno(base, s(90)) };
    expect(ver(pausada, 500)).toEqual(['pausa', 1, 40]);
    expect(ver({ ...pausada, ...reanudarTurno(pausada, s(500)) }, 510)).toEqual(['corre', 1, 30]);
    expect(ver({ ...base, ...pausarTurno(base, s(65)) }, 70)).toEqual(['pausa', 1, 60]);
  });

  it('cambiar la duración a mitad de la rotación no mueve el turno actual', () => {
    const anclada = { ...base, ...anclarTurno(base, s(100)), d: 20 };
    expect(ver(anclada, 100)).toEqual(['corre', 1, 30]);
    expect(ver(anclada, 145)).toEqual(['corre', 2, 15]);
  });

  it('+30 s alarga el turno de ahora', () => {
    expect(ver({ ...base, ...alargarTurno(base, 30, s(100)) }, 100)).toEqual(['corre', 1, 60]);
  });
});
