// Pruebas de los modos de la bóveda (motor.ts): Mapa de aventura y Bingo de regalos.
import { describe, expect, it } from 'vitest';
import type { EventoRegalo } from '../../tipos/eventos';
import { normalizarCasillas } from './config';
import { camino, paradas } from './Mapa';
import { casillaDe, crearMotorBoveda, lineasCompletas } from './motor';

const regalo = (diamantes: number, cantidad = 1, usuario = 'Ana'): EventoRegalo => ({
  tipo: 'regalo', usuario, giftId: '1', nombre: 'Regalo', cantidad, diamantes, imagen: '',
});
const deBingo = (usuario: string, giftId: string, diamantes = 1, cantidad = 1): EventoRegalo => ({
  tipo: 'regalo', usuario, giftId, nombre: 'Regalo', cantidad, diamantes, imagen: '',
});

describe('Mapa de aventura', () => {
  it('casillas: limpias y hasta 12', () => {
    expect(normalizarCasillas([{ t: 'Reto 1', k: 'r' }, { t: '' }, { t: 'X', k: 'zz' }])).toEqual([
      { texto: 'Reto 1', tipo: 'r' }, { texto: 'X', tipo: 'p' },
    ]);
    expect(normalizarCasillas(Array.from({ length: 20 }, (_, i) => ({ t: `c${i}` })))).toHaveLength(12);
  });

  it('la ficha avanza una casilla cada pc monedas y el tesoro se abre al final', () => {
    const m = crearMotorBoveda();
    m.aplicarConfig({ md: 'mapa', pc: 100, cs: [{ t: 'Reto', k: 'r' }, { t: 'Premio', k: 'p' }], sec: 'Tesoro', ro: 3 });
    expect(m.obtener().meta).toBe(300);
    m.alEvento(regalo(150));
    expect(casillaDe(m.obtener())).toBe(1);
    expect(m.obtener().llegada?.casilla).toBe(1);
    m.alEvento(regalo(40));
    expect(casillaDe(m.obtener())).toBe(1);
    m.alEvento(regalo(200));
    expect(m.obtener().abierta).toBe(true);
    expect(casillaDe(m.obtener())).toBe(3);
  });

  it('paradas y camino', () => {
    const p = paradas(4);
    expect(p).toHaveLength(4);
    expect(p[0]?.[0]).toBe(5);
    expect(p[3]?.[0]).toBe(95);
    expect(camino(p).startsWith('M5 ')).toBe(true);
    expect(camino(p).match(/C/g)).toHaveLength(3);
  });
});

describe('Bingo de regalos', () => {
  const cfg = { md: 'bingo' as const, ro: 1, bn: 2, bp: 'Baile', sec: 'Premio mayor', bg: ['1', '2', '3', '4', '5', '6', '7', '8', ''].map((g) => (g ? { g, n: `R${g}` } : {})) };

  it('cada regalo marca su casilla; una línea y luego el cartón lleno', () => {
    const m = crearMotorBoveda();
    m.aplicarConfig(cfg);
    m.alEvento(deBingo('Ana', '1', 1, 2));
    m.alEvento(deBingo('Ana', '2', 1, 1));
    expect(lineasCompletas(m.obtener())).toEqual([]);
    m.alEvento(deBingo('Ana', '2', 1, 5));
    m.alEvento(deBingo('Ana', '3', 1, 2));
    expect(lineasCompletas(m.obtener())).toEqual([0]);
    expect(m.obtener().linea?.cuantas).toBe(1);
    for (const g of ['4', '5', '6', '7', '8']) m.alEvento(deBingo('Luis', g, 1, 2));
    expect(m.obtener().abierta).toBe(true);
  });

  it('un regalo que no está en el cartón no marca nada', () => {
    const m = crearMotorBoveda();
    m.aplicarConfig(cfg);
    m.alEvento(deBingo('Ana', '99', 1000));
    expect(m.obtener().marcas.every((x) => x === 0)).toBe(true);
    expect(m.obtener().abierta).toBe(false);
  });
});
