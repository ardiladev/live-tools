// Pruebas del modo «Mascota del LIVE» del Jefe (motorMascota.ts).
import { describe, expect, it } from 'vitest';
import type { EventoLike, EventoRegalo } from '../../../tipos/eventos';
import { animoDe, crearMotorMascota, nivelDe, NIVEL_MAX } from './motorMascota';

const regalo = (diamantes: number, cantidad = 1, usuario = 'Ana'): EventoRegalo => ({
  tipo: 'regalo', usuario, giftId: '1', nombre: 'Regalo', cantidad, diamantes, imagen: '',
});
const likes = (cantidad: number): EventoLike => ({ tipo: 'like', usuario: 'Ana', cantidad, total: 0, propios: cantidad });

describe('Mascota del LIVE', () => {
  it('niveles', () => {
    expect(nivelDe(0, 1000)).toMatchObject({ nivel: 1, nombre: 'Bebé', progreso: 0 });
    expect(nivelDe(1500, 1000)).toMatchObject({ nivel: 2, lleva: 500, progreso: 0.5 });
    expect(nivelDe(99999, 1000)).toMatchObject({ nivel: NIVEL_MAX, nombre: 'Leyenda', progreso: 1 });
  });

  it('crece con regalos y likes, sube de nivel y se duerme sin chat', () => {
    let t = 1_000_000;
    const m = crearMotorMascota({ ahora: () => t });
    m.aplicarConfig({ md: 'mascota', hp: 100, dl: 1, dr: 10, zz: 30, ro: 1 });
    m.alEvento(likes(20));
    expect(m.obtener().puntos).toBe(20);
    expect(animoDe(m.obtener(), t)).toBe('feliz');
    m.alEvento(regalo(10));
    expect(m.obtener()).toMatchObject({ puntos: 120, subidas: 1 });
    expect(animoDe(m.obtener(), t)).toBe('comiendo');
    t += 31_000;
    expect(animoDe(m.obtener(), t)).toBe('dormida');
    m.alEvento({ tipo: 'chat', usuario: 'Luis', texto: 'hola' });
    expect(animoDe(m.obtener(), t)).toBe('normal');
    // Ronda nueva: vuelve a ser bebé.
    m.aplicarConfig({ md: 'mascota', hp: 100, ro: 2 });
    expect(m.obtener().puntos).toBe(0);
  });
});
