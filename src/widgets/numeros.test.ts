// @vitest-environment jsdom
// Pruebas del modo número (2026-12-14): el sorteo, cómo se reconoce un número en el chat y cómo
// se unen las personas en la Barra, el Duelo, la Batalla, la Carrera, el Activador y el Registro.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  completarNumeros, equipoPorNumero, normalizarNumeros, numerosVisibles, rondaEnCurso, sortearNumeros,
} from '../nucleo/numeros';
import type { FilaRegistro } from '../nucleo/nube';
import type { EventoChat, EventoRegalo } from '../tipos/eventos';
import type { RelojRonda } from '../tipos/reloj';
import { crearMotorActivacion } from './activacion/motor';
import { crearMotorBatalla } from './batalla/motor';
import { crearMotorCarrera } from './carrera/motor';
import { crearMotorDuelo } from './duelo/motor';
import { crearMotorMarcador } from './marcador/motor';
import { crearMotorRegistro, ENVIO_MS } from './registro/motor';

const T = 1_793_898_000_000;
const corre = (): RelojRonda => ({ e: 'corre', d: 180, fin: T + 60_000, r: 0 });
const chat = (usuario: string, texto: string): EventoChat => ({ tipo: 'chat', usuario, uid: `u-${usuario}`, texto });
const regalo = (usuario: string, giftId: string, cantidad = 1, diamantes = 0): EventoRegalo =>
  ({ tipo: 'regalo', usuario, uid: `u-${usuario}`, giftId, nombre: '', cantidad, diamantes, imagen: '' });

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(T); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); });

describe('núcleo de los números', () => {
  it('el sorteo da 1..N revueltos, uno por bailarina', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const s = sortearNumeros(ids, () => 0.3);
    expect(Object.keys(s).sort()).toEqual(ids);
    expect(Object.values(s).sort()).toEqual([1, 2, 3, 4, 5]);
    // Distintos azares, distinto orden (y siempre completo).
    const vistos = new Set(Array.from({ length: 30 }, () => JSON.stringify(sortearNumeros(ids))));
    expect(vistos.size).toBeGreaterThan(1);
  });

  it('completar: conserva los válidos y da el siguiente libre a las que faltan', () => {
    expect(completarNumeros(undefined, ['a', 'b'])).toEqual({ a: 1, b: 2 });
    expect(completarNumeros({ a: 2, b: 2, x: 9 }, ['a', 'b', 'c'])).toEqual({ a: 2, b: 1, c: 3 });
  });

  it('normalizar: enteros 1–999, sin repetir (acepta los que llegan como texto)', () => {
    expect(normalizarNumeros([3, 3, 0, -1, 1000, 2.6, '7' as unknown as number, 12])).toEqual([3, 7, 12]);
    expect(normalizarNumeros('x')).toEqual([]);
  });

  it('en el chat cuenta la primera palabra si es un número de alguna', () => {
    const listas = [[3], [1, 5], []];
    expect(equipoPorNumero('3', listas)).toBe(0);
    expect(equipoPorNumero(' 5 vamos!! ', listas)).toBe(1);
    expect(equipoPorNumero('05', listas)).toBe(1);
    expect(equipoPorNumero('voy con la 3', listas)).toBe(-1);
    expect(equipoPorNumero('7', listas)).toBe(-1);
    expect(equipoPorNumero('3000', listas)).toBe(-1);
  });

  it('la ronda está en curso en marcha o en pausa; los números se ven solo entonces', () => {
    expect(rondaEnCurso(corre(), T)).toBe(true);
    expect(rondaEnCurso({ e: 'pausa', d: 180, r: 30 }, T)).toBe(true);
    expect(rondaEnCurso({ e: 'listo', d: 180 }, T)).toBe(false);
    expect(rondaEnCurso({ e: 'corre', d: 180, fin: T - 1, r: 0 }, T)).toBe(false);
    expect(numerosVisibles(true, 'corre', false)).toBe(true);
    expect(numerosVisibles(true, 'listo', false)).toBe(false);
    expect(numerosVisibles(true, 'listo', true)).toBe(true);
    expect(numerosVisibles(false, 'corre', true)).toBe(false);
  });
});

describe('Barra de activación y Duelo con números', () => {
  const config = (t: RelojRonda) => ({
    nm: 1, t, ro: 1,
    eq: [{ n: 'Ana', g: '1', v: 1, nu: [2] }, { n: 'Bea', g: '2', v: 5, nu: [1, 3] }],
  });

  it('se unen escribiendo el número; el activador ya no une; cualquier regalo suyo suma', () => {
    const motor = crearMotorActivacion('prueba-barra');
    motor.aplicarConfig(config(corre()));
    expect(motor.obtener().equipos.map((e) => e.numeros)).toEqual([[2], [1, 3]]);
    motor.alEvento(regalo('Leo', '1'));                // su activador: no une a nadie
    expect(motor.obtener().puntos).toEqual([0, 0]);
    motor.alEvento(chat('Leo', '3'));                  // se une a Bea
    motor.alEvento(regalo('Leo', '99', 2, 10));
    expect(motor.obtener().puntos).toEqual([0, 20]);
    motor.alEvento(chat('Leo', '2'));                  // se cambia a Ana
    motor.alEvento(regalo('Leo', '99', 1, 7));
    expect(motor.obtener().puntos).toEqual([7, 20]);
  });

  it('antes de iniciar nadie se puede unir', () => {
    const motor = crearMotorActivacion('prueba-barra-2');
    motor.aplicarConfig(config({ e: 'listo', d: 180 }));
    motor.alEvento(chat('Leo', '2'));
    motor.aplicarConfig(config(corre()));
    motor.alEvento(regalo('Leo', '99', 1, 10));
    expect(motor.obtener().puntos).toEqual([0, 0]);
  });

  it('el Duelo usa el mismo motor', () => {
    const motor = crearMotorDuelo();
    motor.aplicarConfig({ ...config(corre()), ef: 'hielo' });
    motor.alEvento(chat('Eva', '1'));
    motor.alEvento(regalo('Eva', '5655', 3, 1));
    expect(motor.obtener().puntos).toEqual([0, 3]);
  });
});

describe('Batalla con números', () => {
  it('se unen escribiendo el número de una del equipo y sus regalos suman', () => {
    const motor = crearMotorBatalla();
    motor.aplicarConfig({
      nm: 1, cr: 1, un: 'activador', t: corre(), ro: 1,
      a: { n: 'A', g: '1', v: 1, nu: [4] }, b: { n: 'B', g: '2', v: 1, nu: [1] },
    });
    motor.alEvento(regalo('Leo', '2', 1, 50));         // el regalo del equipo B: no une
    motor.alEvento(chat('Leo', '4'));
    motor.alEvento(regalo('Leo', '99', 1, 30));
    expect(motor.obtener().puntos).toEqual([30, 0]);
  });
});

describe('Carrera con números', () => {
  it('suma a la integrante cuyo número escribió la persona', () => {
    const motor = crearMotorCarrera();
    motor.aplicarConfig({
      nm: 1, t: corre(), ro: 1, pr: { 5655: 1 },
      j: [{ i: 'x', n: 'Ana', c: '#f00', m: 100, nu: [2] }, { i: 'y', n: 'Bea', c: '#0f0', m: 100, nu: [1] }],
    });
    motor.alEvento(regalo('Leo', '5655', 10));         // sin número: no suma
    motor.alEvento(chat('Leo', '1'));
    motor.alEvento(regalo('Leo', '5655', 10));         // sin precio de TikTok: el del Buscador (1)
    motor.alEvento(regalo('Leo', '77', 2));            // sin precio en ningún lado: 1
    expect(motor.obtener().puntos).toEqual({ y: 12 });
  });
});

describe('Activador con números', () => {
  it('se une por número y cualquier regalo suyo la enciende y le suma', () => {
    const motor = crearMotorMarcador();
    motor.aplicarConfig({
      nm: 1, t: corre(), ro: 1, s: 0, sr: 0, ta: 10,
      j: [{ i: 'm1', n: 'Ana', g: '5655', v: 1, nu: [1] }, { i: 'm2', n: 'Bea', g: '1', v: 1, nu: [2] }],
    });
    motor.alEvento(regalo('Leo', '5655', 1, 1));       // el regalo de Ana ya no une
    expect(motor.obtener().puntos.m1 || 0).toBe(0);
    motor.alEvento(chat('Leo', '2'));
    motor.alEvento(regalo('Leo', '5655', 5, 1));
    expect(motor.obtener().puntos).toEqual({ m2: 5 });
    expect(motor.obtener().activas.m2).toBeTruthy();
  });
});

describe('Registro con números', () => {
  function preparar(cp: RelojRonda[]) {
    const mandar = vi.fn(async () => 1);
    let n = 0;
    const motor = crearMotorRegistro({ ahora: () => Date.now(), mandar, idNuevo: () => `id-${++n}`, prueba: false });
    motor.aplicarConfig({
      w: 'registro-prueba', nm: 1, cp, so: 1, ro: 0, pr: { 999: 99 },
      bl: [{ i: 'ana', n: 'Ana', g: '100', v: 10, nu: 2 }, { i: 'bea', n: 'Bea', g: '200', v: 20, nu: 1 }],
    });
    const enviadas = (): FilaRegistro[] => mandar.mock.calls.flatMap((c) => (c as unknown as [string, FilaRegistro[]])[1]);
    return { motor, enviadas };
  }

  it('con una competencia en curso, el número une y sus regalos se anotan', async () => {
    const { motor, enviadas } = preparar([{ e: 'listo', d: 60 }, corre()]);
    motor.alEvento(regalo('Leo', '100'));              // el activador de Ana ya no une
    motor.alEvento(chat('Leo', '1'));
    motor.alEvento(regalo('Leo', '999', 2));
    motor.alEvento(regalo('Leo', '999', 1));
    await vi.advanceTimersByTimeAsync(ENVIO_MS + 10);
    expect(enviadas().map((f) => [f.b, f.m, f.o])).toEqual([['bea', 198, 'activador'], ['bea', 99, 'apoyo']]);
  });

  it('sin competencia en curso el número no une a nadie', async () => {
    const { motor, enviadas } = preparar([{ e: 'listo', d: 60 }]);
    motor.alEvento(chat('Leo', '1'));
    motor.alEvento(regalo('Leo', '999'));
    await vi.advanceTimersByTimeAsync(ENVIO_MS + 10);
    expect(enviadas()).toEqual([]);
  });
});
