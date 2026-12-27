// Pruebas del modo Subasta de canciones (Subasta.tsx).
import { describe, expect, it } from 'vitest';
import { ordenSubasta } from './Subasta';

describe('Subasta de canciones', () => {
  it('la que más lleva va arriba (empates en su orden)', () => {
    expect(ordenSubasta([10, 50, 50, 0])).toEqual([1, 2, 0, 3]);
  });
});
