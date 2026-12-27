// Pruebas del modo Dado del reto (Dado.tsx).
import { describe, expect, it } from 'vitest';
import { carasConTexto } from './Dado';

describe('Dado del reto', () => {
  it('solo caen las caras con texto', () => {
    expect(carasConTexto(['Salsa', '', 'K-pop', ' ', '', 'Tango'])).toEqual([0, 2, 5]);
  });
});
