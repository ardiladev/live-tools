// Pruebas de las Mascotas de bailarinas: cuándo nacen, cuándo evolucionan y con qué diamantes.
import { describe, expect, it } from 'vitest';
import { ESPECIES, nivelCriatura, nombreForma, normalizarAspecto } from '../../componentes/criatura/especies';
import { armarMascotas, normalizarMascotas, totalesDe } from './config';

const nivel = (d: number) => nivelCriatura(d, 100_000, 100_000);

describe('niveles por diamantes', () => {
  it('es un huevo hasta los 100.000 y ahí nace', () => {
    expect(nivel(0)).toMatchObject({ nivel: 0, etapa: 0, progreso: 0, siguiente: 100_000 });
    expect(nivel(99_999).nivel).toBe(0);
    expect(nivel(100_000)).toMatchObject({ nivel: 1, etapa: 1, progreso: 0, siguiente: 200_000 });
  });
  it('evoluciona cada 100.000 y después de la quinta forma suma estrellas', () => {
    expect([200_000, 300_000, 400_000, 500_000].map((d) => nivel(d).etapa)).toEqual([2, 3, 4, 5]);
    expect(nivel(500_000).estrellas).toBe(0);
    expect(nivel(750_000)).toMatchObject({ nivel: 7, etapa: 5, estrellas: 2, progreso: 0.5, siguiente: 800_000 });
  });
  it('el desbloqueo y la evolución pueden ser distintos', () => {
    expect(nivelCriatura(80_000, 50_000, 20_000)).toMatchObject({ nivel: 2, progreso: 0.5, siguiente: 90_000 });
  });
});

describe('configuración', () => {
  it('sin aspecto, cada bailarina empieza con una especie distinta; lo inválido cae en lo de su especie', () => {
    const cfg = normalizarMascotas({ b: [{ i: 'a' }, { i: 'b' }, { i: 'a' }, { i: 'c', a: { es: 'gato', c1: 'rojo' } }] });
    expect(cfg.mascotas.map((m) => m.aspecto.es)).toEqual([ESPECIES[0], ESPECIES[1], 'gato']);
    expect(cfg.mascotas[2]!.aspecto).toEqual(normalizarAspecto({ es: 'gato' }));
    expect(cfg).toMatchObject({ desbloqueo: 100_000, porEvolucion: 100_000 });
  });
  it('suma los diamantes de antes y puede ocultar los huevos', () => {
    const cfg = normalizarMascotas({ ho: 1, b: [{ i: 'a', x: 60_000 }, { i: 'b' }] });
    const vivas = armarMascotas(cfg, totalesDe([{ b: 'a', m: 50_000 }, { b: 'b', m: 10 }]));
    expect(vivas.map((m) => [m.id, m.diamantes, m.nivel.nivel])).toEqual([['a', 110_000, 1]]);
  });
  it('los nombres de las formas siguen a la especie', () => {
    expect(nombreForma('dragon', 0)).toBe('Huevo de dragón');
    expect(nombreForma('kitsune', 5, 2)).toBe('Zorro de nueve colas ★2');
  });
});
