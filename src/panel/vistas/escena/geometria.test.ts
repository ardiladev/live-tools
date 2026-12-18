// Pruebas del editor de la escena: tamaño inicial, mover, redimensionar e imanes (todo en %).
import { describe, expect, it } from 'vitest';
import { MINIMO_CAPA } from '../../../nucleo/escena';
import {
  acotarCaja, cajaInicial, guiasDe, imantarAlMover, imantarAlRedimensionar, mover, PROPORCION_FORMA, PROPORCION_LIENZO, redimensionar, seTocan,
  type Caja,
} from './geometria';

const dentro = (c: { x: number; y: number; an: number; al: number }) => {
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.y).toBeGreaterThanOrEqual(0);
  expect(c.x + c.an).toBeLessThanOrEqual(100.0001);
  expect(c.y + c.al).toBeLessThanOrEqual(100.0001);
  expect(c.an).toBeGreaterThanOrEqual(MINIMO_CAPA);
  expect(c.al).toBeGreaterThanOrEqual(MINIMO_CAPA);
};

describe('cajaInicial', () => {
  for (const lienzo of ['vertical', 'horizontal'] as const) {
    for (const forma of ['vertical', 'horizontal', 'cuadrado'] as const) {
      it(`${forma} en lienzo ${lienzo}: cabe, arriba al centro y con la proporción de su vista previa`, () => {
        const c = cajaInicial(forma, lienzo);
        dentro(c);
        expect(c.x + c.an / 2).toBeCloseTo(50, 0);
        expect(c.y).toBe(2);
        // ancho px ÷ alto px = (an · W) / (al · H) = (an / al) · (W / H)
        expect((c.an / c.al) * PROPORCION_LIENZO[lienzo]).toBeCloseTo(PROPORCION_FORMA[forma], 1);
      });
    }
  }

  it('las siguientes buscan un lugar libre: no tapan a las que ya están', () => {
    const otras: Caja[] = [];
    for (const forma of ['horizontal', 'horizontal', 'cuadrado', 'horizontal'] as const) {
      const c = cajaInicial(forma, 'vertical', otras);
      dentro(c);
      expect(otras.some((o) => seTocan(c, o))).toBe(false);
      otras.push(c);
    }
    expect(otras[1]?.y).toBeGreaterThan(otras[0]!.y);
  });

  it('las angostas se acomodan también a los lados', () => {
    const a = cajaInicial('vertical', 'horizontal');
    const b = cajaInicial('vertical', 'horizontal', [a]);
    expect(seTocan(a, b)).toBe(false);
    expect(b.y).toBe(a.y);
  });

  it('sin lugar libre, se corre un poco para no quedar exactamente encima', () => {
    const lleno = [{ x: 0, y: 0, an: 100, al: 100 }];
    const a = cajaInicial('vertical', 'vertical', lleno);
    const b = cajaInicial('vertical', 'vertical', [...lleno, a]);
    dentro(b);
    expect(b.x).toBeGreaterThan(a.x);
    expect(b.y).toBeGreaterThan(a.y);
  });

  it('las invisibles van chicas en la esquina de abajo a la derecha', () => {
    const c = cajaInicial('cuadrado', 'vertical', [], true);
    dentro(c);
    expect(c.x).toBeGreaterThan(80);
    expect(c.y).toBeGreaterThan(80);
  });
});

describe('mover y redimensionar', () => {
  const caja = { x: 10, y: 10, an: 40, al: 20 };

  it('mover no se sale del lienzo', () => {
    expect(mover(caja, 100, -100)).toEqual({ x: 60, y: 0, an: 40, al: 20 });
  });

  it('estirar a la derecha y hacia abajo hasta el borde', () => {
    expect(redimensionar(caja, 'se', 80, 5)).toEqual({ x: 10, y: 10, an: 90, al: 25 });
  });

  it('estirar por la izquierda deja fijo el lado derecho', () => {
    const c = redimensionar(caja, 'o', -5, 0);
    expect(c).toEqual({ x: 5, y: 10, an: 45, al: 20 });
    const minima = redimensionar(caja, 'o', 60, 0);
    expect(minima.x + minima.an).toBeCloseTo(50);
    expect(minima.an).toBe(MINIMO_CAPA);
  });

  it('estirar por arriba no pasa del borde superior', () => {
    expect(redimensionar(caja, 'n', 0, -50)).toEqual({ x: 10, y: 0, an: 40, al: 30 });
  });

  it('acotarCaja arregla datos dañados', () => {
    dentro(acotarCaja({ x: Number.NaN, y: 200, an: 500, al: -3 }));
  });
});

describe('imanes', () => {
  it('al mover, el centro se pega al centro del lienzo', () => {
    const { caja, lineas } = imantarAlMover({ x: 29.2, y: 5, an: 40, al: 20 }, guiasDe([]));
    expect(caja.x).toBe(30);
    expect(lineas.x).toEqual([50]);
  });

  it('al mover, el borde se pega al de otra dinámica', () => {
    const otra = { x: 0, y: 0, an: 100, al: 30 };
    const { caja, lineas } = imantarAlMover({ x: 10, y: 31, an: 40, al: 20 }, guiasDe([otra]));
    expect(caja.y).toBe(30);
    expect(lineas.y).toEqual([30]);
  });

  it('lejos de toda guía, no se mueve', () => {
    const c = { x: 13, y: 17, an: 21, al: 19 };
    expect(imantarAlMover(c, guiasDe([])).caja).toEqual(c);
  });

  it('al redimensionar, solo se pega el lado que se mueve', () => {
    const { caja, lineas } = imantarAlRedimensionar({ x: 10, y: 10, an: 89, al: 20 }, 'e', guiasDe([]));
    expect(caja.an).toBe(90);
    expect(lineas).toEqual({ x: [100], y: [] });
  });
});
