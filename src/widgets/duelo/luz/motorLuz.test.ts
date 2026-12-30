// Pruebas de lo que decide el motor de luz: cuándo baja la calidad y cuánto se nota la ventaja.
import { describe, expect, it } from 'vitest';
import { siguienteCalidad, ventaja } from './motorLuz';

describe('siguienteCalidad', () => {
  it('a 30 o 60 cuadros por segundo se queda igual; más lento baja y, en la última, se rinde', () => {
    expect(siguienteCalidad(0, 16.7)).toBe(0);
    expect(siguienteCalidad(0, 33.4)).toBe(0);
    expect(siguienteCalidad(0, 70)).toBe(1);
    expect(siguienteCalidad(3, 70)).toBeNull();
    // Bajar no ayudó: no es la gráfica (una fuente de OBS a 15 cuadros por segundo).
    expect(siguienteCalidad(1, 66, 67)).toBe(1);
    expect(siguienteCalidad(1, 60, 90)).toBe(2);
  });
});

describe('ventaja', () => {
  it('va de 0 (iguales o sin puntos) a 1 (le gana por mucho)', () => {
    expect(ventaja([0, 0])).toBe(0);
    expect(ventaja([50, 50])).toBe(0);
    expect(ventaja([60, 40])).toBeCloseTo(0.25);
    expect(ventaja([0, 10])).toBe(1);
  });
});
