// Pruebas del dibujo de la ruleta premium: colores de los sectores y luces del aro.
import { describe, expect, it } from 'vitest';
import { encendida, esClaro, tipoSector } from './ruedaPremium';

describe('ruleta premium', () => {
  it('nunca quedan dos sectores iguales juntos, tampoco el último con el primero', () => {
    for (let n = 2; n <= 24; n++) {
      const tipos = Array.from({ length: n }, (_, i) => tipoSector(i, n));
      tipos.forEach((t, i) => expect(t, `${n} premios, sector ${i}`).not.toBe(tipos[(i + 1) % n]));
    }
  });
  it('las luces corren de a tres y parpadean alternadas con el premio', () => {
    const lista = (l: 'quietas' | 'corren' | 'premio', f: number) => [0, 1, 2, 3, 4, 5].map((k) => encendida(k, l, f));
    expect(lista('corren', 1)).toEqual([false, true, false, false, true, false]);
    expect(lista('premio', 0)).not.toEqual(lista('premio', 1));
    expect(lista('quietas', 0)).toEqual(lista('quietas', 1));
  });
  it('sabe si un color es claro', () => {
    expect([esClaro('#D4AF37'), esClaro('#17052A')]).toEqual([true, false]);
  });
});
