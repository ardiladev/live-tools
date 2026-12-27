// Pruebas del subathon (motor.ts): el de siempre y el modo Bomba de tiempo.
import { describe, expect, it } from 'vitest';
import type { EventoLike, EventoRegalo } from '../../tipos/eventos';
import { crearMotorSubathon, faseDe, restanteDe, retoDe } from './motor';

const regalo = (diamantes: number, cantidad = 1, usuario = 'Ana'): EventoRegalo => ({
  tipo: 'regalo', usuario, giftId: '1', nombre: 'Regalo', cantidad, diamantes, imagen: '',
});
const likes = (cantidad: number): EventoLike => ({ tipo: 'like', usuario: 'Ana', cantidad, total: 0, propios: cantidad });

describe('Bomba de tiempo', () => {
  const encender = () => {
    const m = crearMotorSubathon();
    m.aplicarConfig({ md: 'bomba', t: { e: 'corre', fin: Date.now() + 60000, r: 0 }, cap: 60, sd: 1, sl: 5, ro: 7, rt: ['A', 'B', 'C'] });
    return m;
  };

  it('los regalos le quitan tiempo y los likes la enfrían, sin pasar de la mecha', () => {
    const m = encender();
    m.alEvento(regalo(10));
    expect(restanteDe(m.obtener())).toBeLessThan(50500);
    expect(restanteDe(m.obtener())).toBeGreaterThan(49000);
    expect(m.obtener().flotante?.resta).toBe(true);
    m.alEvento(likes(100));
    expect(restanteDe(m.obtener())).toBeGreaterThan(54000);
    m.alEvento(likes(100000));
    expect(restanteDe(m.obtener())).toBeLessThanOrEqual(60000);
  });

  it('en 0 explota y ya no cuenta nada; el reto es siempre el mismo para la ronda', () => {
    const m = encender();
    m.alEvento(regalo(1000));
    expect(faseDe(m.obtener())).toBe('fin');
    m.alEvento(likes(1000));
    expect(faseDe(m.obtener())).toBe('fin');
    expect(retoDe(m.obtener())).toBe(retoDe({ retos: ['A', 'B', 'C'], ronda: 7 }));
    expect(['A', 'B', 'C']).toContain(retoDe(m.obtener()));
    expect(retoDe({ retos: [], ronda: 7 })).toBe('');
  });

  it('el subathon de siempre sigue sumando con los regalos', () => {
    const m = crearMotorSubathon();
    m.aplicarConfig({ t: { e: 'corre', fin: Date.now() + 60000, r: 0 }, cap: 3600, sd: 1, ro: 1 });
    m.alEvento(regalo(10));
    expect(restanteDe(m.obtener())).toBeGreaterThan(69000);
  });
});
